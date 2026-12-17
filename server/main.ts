import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import { action, gameId, Room, type Peer } from './room.ts';

const id = z.string().regex(/^[\w-]{16}$/);
const key = z.string().regex(/^[\w-]{32}$/);
const name = z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]*$/u);
const game = z.literal(gameId);
type Budget = { at:number; count:number; misses:number[] };
const hello = z.discriminatedUnion('type', [
  z.object({ type:z.literal('create'), game }),
  z.object({ type:z.literal('resume'), room:id, key }),
  z.object({ type:z.literal('join'), room:id, key, name }),
  z.object({ type:z.literal('joinCode'), code:z.string().regex(/^\d{6}$/), name, game:game.optional() }),
  z.object({ type:z.literal('probe') }),
]);
const mime: Record<string,string> = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.png':'image/png',
  '.svg':'image/svg+xml', '.js':'text/javascript', '.webmanifest':'application/manifest+json'
};
const root = new URL('../public/', import.meta.url);
const files = new Map(readdirSync(root).filter(name => mime[extname(name)]).map(name =>
  ['/' + name, readFileSync(new URL(name, root))]));

export function createPortal(origin: string, revision: string) {
  const rooms = new Map<string, Room>();
  // At most 24 rooms. Use their live state directly so no secondary index can go stale.
  function byCode(code: string) {
    for (const room of rooms.values()) if (room.code === code) return room;
  }
  function nextCode(previous?: string) {
    let code: string;
    do { code = String(randomInt(1000000)).padStart(6, '0'); }
    while (code === previous || byCode(code));
    return code;
  }
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' " + origin.replace(/^http/, 'ws') + "; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    if (req.method !== 'HEAD' && req.method !== 'GET') return res.writeHead(405).end();
    const path = req.url!.split('?')[0];
    if (path === '/ready') return res.writeHead(200, {'Content-Type':'application/json'})
      .end(JSON.stringify({ service:'gameportal', revision }));
    const file = path === '/' || path === '/join' ? '/index.html' : path;
    if (!files.has(file)) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':mime[extname(file)]}).end(files.get(file));
  });
  const sockets = new WebSocketServer({ noServer:true, maxPayload:4096, perMessageDeflate:false });
  const budgets = new Map<string, Budget>();
  server.on('upgrade', (request, socket, head) => {
    if (request.url !== '/socket' || request.headers.origin !== origin || sockets.clients.size >= 240) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    const address = String(request.headers['x-forwarded-for'] ?? request.socket.remoteAddress).split(',').at(-1)!.trim();
    const now = performance.now();
    const budget = budgets.get(address) ?? {at:now, count:0, misses:[]};
    if (now - budget.at >= 10000) { budget.at = now; budget.count = 0; }
    if (++budget.count > 48 || budgets.size > 4096) {
      socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
      return;
    }
    budgets.set(address, budget);
    sockets.handleUpgrade(request, socket, head, ws => connected(ws, budget));
  });

  function connected(ws: WebSocket, budget: Budget) {
    let room: Room | undefined;
    let windowStart = 0, messages = 0;
    const peer: Peer = {
      send(data) {
        if (ws.bufferedAmount > 512000) return ws.terminate();
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
      },
      end(reason) { ws.close(4001, reason); },
    };
    const unauthenticated = setTimeout(() => ws.terminate(), 8000);
    let lastPong = performance.now();
    const heartbeat = setInterval(() => {
      if (performance.now() - lastPong > 15000) return ws.terminate();
      ws.ping();
      peer.send({ type:'pulse' });
    }, 5000);
    ws.on('pong', () => lastPong = performance.now());
    ws.on('close', () => {
      clearTimeout(unauthenticated);
      clearInterval(heartbeat);
      room?.disconnect(peer, performance.now());
    });
    ws.on('error', error => {
      console.error('Socket error', error.name);
      ws.terminate();
    });
    ws.on('message', (raw, binary) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const now = performance.now();
      if (now - windowStart >= 1000) { windowStart = now; messages = 0; }
      if (binary || ++messages > 100) return ws.close(1008, 'Invalid frame or rate');
      let data: unknown;
      try { data = JSON.parse(raw.toString()); }
      catch { return ws.close(1007, 'Invalid JSON'); }
      if (room) {
        const input = action.safeParse(data);
        if (!input.success) return ws.close(1008, 'Invalid action');
        room.dispatch(peer, input.data, now);
        return;
      }
      clearTimeout(unauthenticated);
      const parsed = hello.safeParse(data);
      if (!parsed.success) return peer.end('Check your name or invitation');
      const input = parsed.data;
      if (input.type === 'probe') {
        peer.send({type:'ready', revision});
        return ws.close(1000);
      }
      if (input.type === 'create') {
        if (rooms.size >= 24) return peer.end('All rooms busy. Try again.');
        room = new Room(origin, peer, now, nextCode);
        rooms.set(room.id, room);
        return;
      }
      let target: Room | undefined;
      if (input.type === 'joinCode') {
        budget.misses = budget.misses.filter(at => now - at < 60000);
        if (budget.misses.length >= 5) return peer.end('Too many tries. Wait a minute or scan the QR code.');
        target = byCode(input.code);
        if (!target || (input.game && input.game !== target.game)) {
          budget.misses.push(now);
          return peer.end('Code not found. Check the TV and try again.');
        }
      } else target = rooms.get(input.room);
      if (!target) return peer.end('Session ended');
      const error = input.type === 'resume' ? target.resume(input.key, peer, now)
        : target.join(input, peer, now);
      if (error) return peer.end(error);
      room = target;
    });
  }

  const sweep = setInterval(() => {
    const now = performance.now();
    for (const [id, room] of rooms) {
      room.tick(now);
      if (room.closed) rooms.delete(id);
    }
    for (const [address, budget] of budgets) {
      // Keep the address through the connection window plus the 8s handshake deadline.
      if (now - budget.at > 18000 && now - (budget.misses.at(-1) ?? -Infinity) >= 60000) budgets.delete(address);
    }
  }, 200);
  server.on('close', () => clearInterval(sweep));
  return server;
}

if (import.meta.main) {
  const origin = process.env.PORTAL_ORIGIN ?? 'https://gameportal.hereme.no';
  createPortal(origin, process.env.REVISION ?? 'development').listen(8080);
}
