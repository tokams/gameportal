import {admin,adminConfig} from './admin.ts';
import { createServer, type ServerResponse } from 'node:http';
import { open } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import { Bridge, mediaIdentity } from './voice.ts';
import { action, locale, Room, type Peer } from './room.ts';
import {raceGame} from '../games/race/server.ts';
import {islands} from '../public/fjord-run/islands.js';
import { catalogs } from './catalog.ts';
import { privacyPages } from './privacy.ts';
import { installer } from './installer.ts';
import { serveMusic } from './music.ts';
import {invitationGifs} from './invitation-gif.ts';
import type { Game } from './module.ts';

const id = z.string().regex(/^[\w-]{16}$/);
const key = z.string().regex(/^[\w-]{32}$/);
type Budget = { at:number; count:number; misses:number[];tv:number[];active:number };
const hello = z.discriminatedUnion('type', [
  z.strictObject({ type:z.literal('create'), locale }),
  z.strictObject({ type:z.literal('resume'), room:id, key }),
  z.strictObject({ type:z.literal('resolve'), room:id, key }),
  z.strictObject({ type:z.literal('code'), code:z.string().regex(/^\d{6}$/),device:key }),
  z.strictObject({ type:z.literal('probe') }),
]);
const mime: Record<string,string> = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.png':'image/png', '.gz':'application/gzip',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.js':'text/javascript', '.webmanifest':'application/manifest+json',
  '.wav':'audio/wav', '.ttf':'font/ttf', '.txt':'text/plain; charset=utf-8'
};
const root = new URL('../public/', import.meta.url);
// Retain small modules, but leave large artwork, engine bundles and world data
// on disk. Each transfer reuses its own buffer until the socket finishes writing.
const chunkSize=32768;
function asset(file:URL) {
  const size=statSync(file).size;
  return {file,size,bytes:size<=chunkSize?readFileSync(file):undefined};
}
async function transfer(file:URL,size:number,res:ServerResponse){
  const handle=await open(file,'r');
  try{
    const buffer=Buffer.allocUnsafe(chunkSize);
    let offset=0;
    while(offset<size&&!res.destroyed){
      const {bytesRead}=await handle.read(buffer,0,Math.min(buffer.length,size-offset),offset);
      if(!bytesRead)throw Error('Truncated static asset');
      if(res.destroyed)return;
      await new Promise<void>((resolve,reject)=>{
        res.write(buffer.subarray(0,bytesRead),error=>error?reject(error):resolve());
      });
      offset+=bytesRead;
    }
    if(!res.destroyed)res.end();
  }finally{await handle.close();}
}
function serveAsset(entry:ReturnType<typeof asset>,path:string,res:ServerResponse){
  res.writeHead(200,{'Content-Type':mime[extname(path)],'Content-Length':entry.size});
  if(res.req.method==='HEAD'||entry.bytes)return res.end(entry.bytes);
  void transfer(entry.file,entry.size,res).catch(error=>{
    if(!res.destroyed||!['ECONNRESET','EPIPE','ERR_STREAM_DESTROYED'].includes(error.code))
      console.error('Asset transfer failed',path,error);
    res.destroy(error);
  });
}
function readAssets(directory: URL, prefix: string) {
  return new Map(readdirSync(directory, {withFileTypes:true})
    .filter(entry => entry.isFile() && mime[extname(entry.name)])
    .map(({name}) => [prefix + name, asset(new URL(name, directory))]));
}
const files = readAssets(root, '/');
const decoder = new URL(import.meta.resolve('jsqr'));
files.set('/jsqr.js',asset(decoder));
files.set('/jsqr-license.txt',asset(new URL('../LICENSE',decoder)));
const snoutAssets=readAssets(new URL('snout/',root),'/snout/');
const three=new URL(import.meta.resolve('three'));
for(const name of ['three.core.min.js','three.module.min.js'])
  snoutAssets.set('/snout/'+name,asset(new URL(name,three)));
snoutAssets.set('/snout/LICENSE.txt',asset(new URL('../LICENSE',three)));
const towerAssets = readAssets(new URL('tower/',root),'/tower/');
// The shared game renders server frames. Only the standalone tools run Rapier in the browser.
const raceAssets = new Set([
  'portal.js','portal.css','garage.js','portrait.js','television.js','miniature.js',
  'scene.js','art.js','chunks.js','island-art.js','paving.js','equipment.js',
  'navigation.js','track.js','road.js','world.js','materials.js','simulation.js',
  'race.js','vehicle.js','tune.js','islands.js',...islands.map(world=>'island-'+world.id+'.gz'),
].map(name=>'/fjord-run/'+name));

export function createPortal(origin: string, revision: string, modules:Game[],options?:Parameters<typeof admin>[2]) {
  const allowTools = origin === 'https://dev-gameportal.hereme.no' ||
    ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname);
  const allowRace = allowTools || origin === 'https://gameportal.hereme.no';
  let fjord: typeof files | undefined;
  if(allowRace) modules=[...modules,raceGame];
  const portal=admin(origin,modules,options);
  modules=portal.games;
  const messages = catalogs(modules);
  const policies = privacyPages(messages);
  const apk = installer(origin);
  const race = messages.race;
  let engine:ReturnType<typeof asset> | undefined;
  const bundle = JSON.stringify(messages);
  const bridge=new Bridge();
  const mediaKey=mediaIdentity(origin);
  const devices = new Map<string,number[]>();
  const rooms = new Map<string, Room>();
  const gif = invitationGifs(ticket=>{
    for (const room of rooms.values()) {
      const matrix = room.invitationMatrix(ticket);
      if (matrix) return matrix;
    }
  });
  const pairs:NonNullable<ConstructorParameters<typeof Room>[6]>=new Map();
  function byCode(code: string) {
    for (const room of rooms.values()) if (room.hasCode(code)) return room;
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
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' " + origin.replace(/^http/, 'ws') + "; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    const path = req.url!.split('?')[0];
    if(path==='/admin'||path.startsWith('/admin/')) return portal.route(req,res);
    if (req.method !== 'HEAD' && req.method !== 'GET') return res.writeHead(405).end();
    if (apk && path === '/gameportal.apk') return apk.serve(res);
    const policy = policies.get(path);
    if (policy) return res.writeHead(200, {'Content-Type':mime['.html']}).end(policy);
    if (req.method==='GET' && (path==='/invitation-intro.gif' || path==='/invitation.gif'))
      return gif(req,res,path==='/invitation.gif' ? 'loop' : 'intro');
    if(path==='/music.json' || path.startsWith('/music/')) return serveMusic(path,req,res);
    if (path === '/catalog.json') return res.writeHead(200, {'Content-Type':'application/json'}).end(bundle);
    if (path === '/ready') return res.writeHead(200, {'Content-Type':'application/json'})
      .end(JSON.stringify({ service:'gameportal', revision }));
    let file = path === '/' || path === '/join' ? '/index.html' : path;
    let assets = path.startsWith('/snout/')?snoutAssets:path.startsWith('/tower/')?towerAssets:files;
    if (allowRace && path.startsWith('/fjord-run/')) {
      if (!allowTools && !raceAssets.has(path)) return res.writeHead(404).end();
      if (path==='/fjord-run/catalog.json')
        return res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify({race}));
      if (path==='/fjord-run/rapier.js' || path==='/fjord-run/rapier-license.txt') {
        const module=new URL(import.meta.resolve('@dimforge/rapier3d-compat'));
        if (path.endsWith('.txt')) return res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8'})
          .end(readFileSync(new URL('../LICENSE',module)));
        engine ??= asset(module);
        return serveAsset(engine,path,res);
      }
      fjord ??= readAssets(new URL('fjord-run/', root), '/fjord-run/');
      assets = fjord;
      if (path === '/fjord-run/') file += 'index.html';
      if (path==='/fjord-run/playground' || path==='/fjord-run/physics') {
        file='/fjord-run/index.html';
        res.setHeader('Content-Security-Policy',
          res.getHeader('Content-Security-Policy')+"; script-src 'self' 'wasm-unsafe-eval'");
      }
    }
    const entry=assets.get(file);
    if (!entry) return res.writeHead(404).end();
    return serveAsset(entry,file,res);
  });
  const sockets = new WebSocketServer({ noServer:true, maxPayload:16384, perMessageDeflate:false });
  const budgets = new Map<string, Budget>();
  server.on('upgrade', (request, socket, head) => {
    if(request.url==='/media' && mediaKey && request.headers.origin===origin &&
       !bridge.online && bridge.sockets.clients.size<4) {
      return bridge.sockets.handleUpgrade(request,socket,head,ws=>bridge.connect(ws,mediaKey));
    }
    if (request.url !== '/socket' || request.headers.origin !== origin || sockets.clients.size >= 240) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    const address = String(request.headers['x-forwarded-for'] ?? request.socket.remoteAddress).split(',').at(-1)!.trim();
    const now = performance.now();
    const budget = budgets.get(address) ?? {at:now, count:0, misses:[],tv:[],active:0};
    if (now - budget.at >= 10000) { budget.at = now; budget.count = 0; }
    if (++budget.count > 48 || budgets.size > 4096) {
      socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
      return;
    }
    budgets.set(address, budget);
    sockets.handleUpgrade(request, socket, head, ws => connected(ws, budget));
  });

  function connected(ws: WebSocket, budget: Budget) {
    budget.active++;
    let room: Room | undefined;
    let windowStart = 0, messages = 0, delivery = 0;
    const samples:number[]=[];
    const peer: Peer = {
      get latency(){return samples.length?Math.min(120,Math.min(...samples)/2):0;},
      attach(session) { room=session; },
      attempt(now) {
        budget.tv=budget.tv.filter(at=>now-at<60000);
        if(budget.tv.length>=10) return false;
        budget.tv.push(now);
        return true;
      },
      send(data) {
        if (ws.bufferedAmount > 512000) return ws.terminate();
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify('version' in data?{...data,delivery:++delivery}:data));
      },
      end(reason) { ws.close(4001, reason); },
    };
    const unauthenticated = setTimeout(() => ws.terminate(), 8000);
    let lastPong = performance.now();
    let pingAt=lastPong;
    ws.ping(String(pingAt));
    const heartbeat = setInterval(() => {
      if (performance.now() - lastPong > 15000) return ws.terminate();
      pingAt=performance.now();
      ws.ping(String(pingAt));
      peer.send({ type:'pulse' });
    }, 5000);
    ws.on('pong', payload=>{
      if(payload.toString()!==String(pingAt))return;
      lastPong=performance.now();
      samples.push(lastPong-pingAt);
      if(samples.length>5)samples.shift();
    });
    ws.on('close', () => {
      budget.active--;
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
        if (!input.success) return peer.send({type:'notice',key:'error'});
        room.dispatch(peer, input.data, now);
        return;
      }
      clearTimeout(unauthenticated);
      const parsed = hello.safeParse(data);
      if (!parsed.success) return peer.end('badCode');
      const input = parsed.data;
      if (input.type === 'probe') {
        peer.send({type:'ready', revision});
        return ws.close(1000);
      }
      if (input.type === 'create') {
        if (rooms.size >= 24) return peer.end('busy');
        room = new Room(origin, peer, now, nextCode, input.locale, modules,pairs,bridge);
        rooms.set(room.id, room);
        return;
      }
      let target: Room | undefined;
      if (input.type === 'code') {
        const misses = (devices.get(input.device) ?? []).filter(at=>now-at<60000);
        budget.misses = budget.misses.filter(at => now - at < 60000);
        if (misses.length>=5 || budget.misses.length>=15 || devices.size>=8192) return peer.end('throttle');
        target = byCode(input.code);
        if (!target) {
          budget.misses.push(now);
          devices.set(input.device,[...misses,now]);
          return peer.end('badCode');
        }
      } else target = rooms.get(input.room);
      if (!target) return peer.end(input.type==='resume'?'lost':'badCode');
      const error = input.type === 'resume' ? target.resume(input.key, peer, now)
        : target.resolve(input, peer, now);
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
    for (const [id, misses] of devices) if (now-misses.at(-1)!>=60000) devices.delete(id);
    for (const [address, budget] of budgets) {
      // Keep the address through the connection window plus the 8s handshake deadline.
      if (!budget.active && now-(budget.tv.at(-1)??-Infinity)>=60000 && now - budget.at > 18000 && now - (budget.misses.at(-1) ?? -Infinity) >= 60000) budgets.delete(address);
    }
  }, 200);
  const cleanup=apk && setInterval(apk.expire,60000);
  const frames=setInterval(()=>{
    const now=performance.now();
    for(const room of rooms.values())room.stream(now);
  },50);
  server.on('close', () => {
    clearInterval(sweep);
    portal.close();
    if(cleanup)clearInterval(cleanup);
    clearInterval(frames);
    for(const room of rooms.values())room.shutdown();
  });
  return server;
}

if (import.meta.main) {
  const origin = process.env.PORTAL_ORIGIN ?? 'https://gameportal.hereme.no';
  const { games } = await import('./registry.ts');
  createPortal(origin, process.env.REVISION ?? 'development',games,adminConfig(origin)).listen(8080);
}
