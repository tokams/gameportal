import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import QRCode from 'qrcode';
import { limits, Match, type Player } from '../games/draw-and-guess/server/match.ts';
import { Deck } from '../games/draw-and-guess/server/words.ts';
import { ink } from '../games/draw-and-guess/server/board.ts';

const serial = z.number().int().positive();
export const gameId = 'draw-and-guess';
export const action = z.discriminatedUnion('type', [
  z.object({ type:z.literal('start') }),
  z.object({ type:z.literal('lobby') }),
  z.object({ type:z.literal('exit') }),
  z.object({ type:z.literal('guess'), round:serial, attempt:serial, text:z.string().max(64) }),
  z.object({ type:z.literal('ink'), round:serial, seq:serial, delta:ink }),
]);
export type Action = z.infer<typeof action>;
export type Peer = { send: (packet: object) => void; end: (reason: string) => void };
type Seat = { key: string; peer?: Peer; player: Player; left: number };
type Admission = { name:string } & ({ key:string } | { code:string });
type NextCode = (previous?: string) => string;
const token = () => randomBytes(24).toString('base64url');

function invite(origin: string, id: string, now: number) {
  const key = token();
  const url = origin + '/join#' + id + '.' + key;
  const grid = QRCode.create(url, {errorCorrectionLevel:'M'}).modules;
  let path = '';
  for (let y = 0; y < grid.size; y++) for (let x = 0; x < grid.size; x++) {
    if (grid.get(y, x)) path += 'M' + x + ' ' + y + 'h1v1h-1z';
  }
  const size = grid.size + 8;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+size+' '+size+
    '" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>';
  return {key, url, qr: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'), expires:now + 120000};
}

export class Room {
  readonly game = gameId;
  readonly id = randomBytes(12).toString('base64url');
  private origin: string;
  private deck = new Deck();
  private invitation: ReturnType<typeof invite> | undefined;
  private nextCode: NextCode;
  private lobbyCode: string;
  private display: Seat;
  private seats: Seat[] = [];
  private match?: Match;
  private lastRound = 0;
  private idle: number;
  closed = false;

  constructor(origin: string, host: Peer, now: number, nextCode: NextCode) {
    this.origin = origin;
    this.nextCode = nextCode;
    this.lobbyCode = nextCode();
    this.display = this.makeSeat('display', '', host);
    this.idle = now + 900000;
    this.invitation = invite(origin, this.id, now);
    this.broadcast(now);
  }

  private makeSeat(id: string, name: string, peer: Peer): Seat {
    const key = token();
    peer.send({ type:'session', room:this.id, key });
    return { key, peer, left:0, player:{id, name, online:true, score:0} };
  }

  private get connected() { return this.seats.filter(s => s.peer); }
  private get canStart() { return !!this.display.peer && this.connected.length >= limits.min; }

  get code() { return !this.closed && this.invitation ? this.lobbyCode : undefined; }

  join(input: Admission, peer: Peer, now: number) {
    this.tick(now);
    if (this.closed || !this.display.peer || !this.invitation ||
        ('code' in input ? input.code !== this.code : input.key !== this.invitation.key))
      return 'Invitation closed. Check the TV for a new code.';
    const {name} = input;
    if (this.seats.length >= limits.max) return 'Room full';
    if (this.seats.some(s => s.player.name.toLowerCase() === name.toLowerCase())) return 'Name taken';
    this.seats.push(this.makeSeat(token().slice(0, 12), name, peer));
    this.idle = now + 900000;
    this.broadcast(now);
  }

  resume(key: string, peer: Peer, now: number) {
    this.tick(now);
    const seat = [this.display, ...this.seats].find(s => s.key === key);
    if (this.closed || !seat) return 'Session ended';
    const old = seat.peer;
    seat.peer = peer;
    seat.player.online = true;
    old?.end('Opened elsewhere');
    this.match?.advance(now, !!this.display.peer);
    this.broadcast(now);
  }

  disconnect(peer: Peer, now: number) {
    this.tick(now);
    const seat = [this.display, ...this.seats].find(s => s.peer === peer);
    if (this.closed || !seat) return;
    seat.peer = undefined;
    seat.left = now;
    seat.player.online = false;
    this.match?.advance(now, !!this.display.peer);
    this.broadcast(now);
  }

  private lobby(now: number) {
    if (this.match) this.lastRound = this.match.round;
    this.match = undefined;
    this.seats = this.seats.filter(s => s.peer || now - s.left < 60000);
    for (const s of this.seats) s.player.score = 0;
    this.lobbyCode = this.nextCode(this.lobbyCode);
    this.invitation = invite(this.origin, this.id, now);
    this.idle = now + 900000;
  }

  private close() {
    this.closed = true;
    for (const s of [this.display, ...this.seats]) s.peer?.end('Room closed');
  }

  tick(now: number) {
    if (this.closed) return;
    if ((!this.display.peer && now - this.display.left >= 60000) ||
        ((!this.match || this.match.phase === 'scores') && now >= this.idle)) return this.close();
    if (!this.match) {
      const size = this.seats.length;
      this.seats = this.seats.filter(s => s.peer || now - s.left < 60000);
      if (this.invitation && now >= this.invitation.expires) {
        this.invitation = invite(this.origin, this.id, now);
      } else if (this.seats.length === size) return;
    } else {
      const change = this.match.advance(now, !!this.display.peer);
      if (!change) return;
      if (change === 'expired') {
        if (!this.display.peer) return this.close();
        this.lobby(now);
      } else if (this.match.phase === 'scores') this.idle = now + 900000;
    }
    this.broadcast(now);
  }

  private snapshot(seat: Seat, now: number) {
    if (!seat.peer) return;
    const display = seat === this.display;
    const playing = this.match && this.match.phase !== 'scores';
    seat.peer.send({
      type:'view', name:seat.player.name, role:display ? 'display' : 'player',
      phase:'lobby', players:this.seats.map(s => s.player), count:this.connected.length,
      canStart:display && !playing && this.canStart, capacity:limits.max,
      ...(display && this.invitation && this.seats.length < limits.max ?
        { qr:this.invitation.qr, link:this.invitation.url, code:this.code } : {}),
      ...this.match?.view(seat.player.id, now),
    });
  }

  private broadcast(now: number) {
    for (const seat of [this.display, ...this.seats]) this.snapshot(seat, now);
  }

  dispatch(peer: Peer, input: Action, now: number) {
    this.tick(now);
    if (this.closed) return;
    const match = this.match;
    if (this.display.peer === peer) {
      if (input.type === 'exit') return this.close();
      if (input.type === 'lobby' && match) this.lobby(now);
      else if (input.type === 'start' && (!match || match.phase === 'scores') && this.canStart) {
        if (match) this.lastRound = match.round;
        this.seats = this.connected;
        this.invitation = undefined;
        this.match = new Match(this.seats.map(s => s.player), this.deck, this.lastRound + 1, now);
      } else return;
      this.broadcast(now);
      return;
    }

    const seat = this.seats.find(s => s.peer === peer);
    if (!seat || !match || !match.playing) return;
    if (input.type === 'guess') {
      const result = match.guess(seat.player, input.round, input.attempt, input.text, now);
      if (result === 'won') this.broadcast(now);
      else if (result) peer.send({ type:'feedback', result, round:input.round, attempt:input.attempt });
    } else if (input.type === 'ink' && seat.player === match.artist && input.round === match.round) {
      if (!match.board.apply(input.seq, input.delta, now)) {
        this.snapshot(seat, now);
        peer.send({type:'notice', message:'Board resynced. Slow down or undo a stroke.'});
        return;
      }
      if (input.delta.op === 'undo' || input.delta.op === 'clear') {
        this.snapshot(this.display, now);
        this.snapshot(seat, now);
      } else if (input.seq % 100 === 0) this.snapshot(this.display, now);
      else this.display.peer?.send(input);
    }
  }
}
