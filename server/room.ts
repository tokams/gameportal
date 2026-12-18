import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import QRCode from 'qrcode';
import type { Game, Match, Locale, Player } from './module.ts';

export const locale = z.enum(['en','pl']);
const avatar = z.int().min(0).max(23);
const name = z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]*$/u);
const rev = z.int().positive();
export const action = z.discriminatedUnion('type', [
  z.strictObject({type:z.literal('join'),name,avatar,rev}),
  z.strictObject({type:z.literal('avatar'),avatar,rev}),
  z.strictObject({type:z.literal('language'),locale,rev}),
  z.strictObject({type:z.literal('select'),game:z.string(),rev}),
  z.strictObject({type:z.literal('apply'),settings:z.record(z.string(),z.unknown()),rev}),
  z.strictObject({type:z.literal('consent'),accept:z.boolean(),rev}),
  z.strictObject({type:z.literal('game'),match:z.string(),input:z.unknown()}),
  ...(['reset','games','lobby','start','end','leave','identify','requestExit','cancelExit','confirmExit'] as const).map(type=>z.strictObject({type:z.literal(type),rev})),
]);
export type Action = z.infer<typeof action>;
export type Peer = { send:(packet:object)=>void; end:(reason:string)=>void };
type Seat = { key:string; peer?:Peer; left:number; player:Player };
type NextCode = (previous?:string)=>string;
const token = () => randomBytes(24).toString('base64url');

function invite(origin: string, id: string) {
  const key = token();
  const url = origin + '/join#' + id + '.' + key;
  const grid = QRCode.create(url, {errorCorrectionLevel:'M'}).modules;
  const qr = Array.from({length:grid.size}, (_, row) =>
    Array.from({length:grid.size}, (_, col) => grid.get(row, col)));
  return {key, url, qr};
}

export class Room {
  readonly id = randomBytes(12).toString('base64url');
  private origin:string;
  private host:{key:string;peer?:Peer;left:number;player?:never};
  private invitation:ReturnType<typeof invite>;
  private nextCode:NextCode;
  private digits:string;
  private guests = new Set<Peer>();
  private seats:Seat[]=[];
  private games:Game[];
  private selected?:Game;
  private prefs = new Map<string,Record<string,unknown>>();
  private agreed = new Set<string>();
  private match?:Match;
  private matchId?:string;
  private exitRequestedAt?:number;
  private pausedMs=0;
  private rev=1;
  private activate=true;
  private version=0;
  private attempts:number[]=[];
  private language:Locale;
  closed=false;

  constructor(origin:string, host:Peer, now:number, nextCode:NextCode, language:Locale, games:Game[]) {
    this.origin=origin;
    this.games=games;
    this.language=language;
    this.nextCode=nextCode;
    this.digits=nextCode();
    this.invitation=invite(origin,this.id);
    this.host={key:token(),peer:host,left:0};
    this.credential(host,this.host.key);
    this.broadcast(now);
  }

  get code() { return this.closed ? undefined : this.digits; }
  private get capacity() { return this.selected?.max ?? 8; }
  private get settings() { return this.selected && (this.prefs.get(this.selected.id) ?? this.selected.defaults); }
  private get adult() { return this.settings?.adult === true; }
  private get available() { return !!this.selected?.available(this.settings!); }
  private get hasSpace() { return !this.closed && !!this.host.peer && this.seats.length < this.capacity; }
  private get canJoin() { return this.hasSpace && !this.match; }
  private get ready() {
    return !!this.host.peer && !!this.selected && this.available && (!this.match || this.match.finished) &&
      this.seats.length>=this.selected.min && this.seats.every(s=>s.peer && (!this.adult || this.agreed.has(s.player.id)));
  }
  private credential(peer:Peer, key:string) { peer.send({type:'session',room:this.id,key,locale:this.language}); }
  private notify(peer:Peer, key:string) { peer.send({type:'notice',key,version:++this.version}); }
  private revoke(reason:string) {
    for(const guest of this.guests) guest.end(reason);
    this.guests.clear();
  }

  resolve(input:{code:string}|{key:string},peer:Peer,now:number) {
    this.tick(now);
    if(this.closed || ('code' in input ? input.code!==this.code : input.key!==this.invitation.key)) return 'badCode';
    this.attempts=this.attempts.filter(at=>now-at<60000);
    if(this.attempts.length>=64 || this.guests.size>=16) return 'throttle';
    this.attempts.push(now);
    if(this.seats.length>=this.capacity) {
      peer.send({type:'unavailable',locale:this.language});
      return 'fullCode';
    }
    this.guests.add(peer);
    this.preview(peer);
  }

  private preview(peer:Peer) {
    const state={type:'view',rev:this.rev,version:++this.version,locale:this.language};
    if(!this.host.peer || this.match) return peer.send({...state,phase:'waiting',displayOnline:!!this.host.peer});
    peer.send({...state,phase:'join',owners:this.seats.map(({player:{name,avatar}})=>({name,avatar})),adult:this.adult,open:this.canJoin});
  }

  resume(key:string,peer:Peer,now:number) {
    this.tick(now);
    const seat=this.host.key===key ? this.host : this.seats.find(s=>s.key===key);
    if(this.closed || !seat) return 'lost';
    if(seat===this.host && seat.peer) return 'occupied';
    seat.peer?.end('occupied');
    seat.peer=peer;
    if(seat.player) seat.player.online=true;
    this.advance(now);
    this.broadcast(now);
  }

  disconnect(peer:Peer, now:number) {
    if(this.guests.delete(peer) || this.closed) return;
    this.tick(now);
    const seat=this.host.peer===peer ? this.host : this.seats.find(s=>s.peer===peer);
    if(!seat || this.closed) return;
    seat.peer=undefined;
    seat.left=now;
    if(seat.player) seat.player.online=false;
    this.advance(now);
    this.broadcast(now);
  }

  private rosterChanged() {
    this.agreed.clear();
    if(this.adult) this.rev++;
  }
  private retire() {
    this.match?.dispose();
    this.match=undefined;
    this.matchId=undefined;
    this.exitRequestedAt=undefined;
    this.pausedMs=0;
  }
  // Every module sees the same clock, excluding time spent confirming an exit.
  private advance(now:number) {
    if(this.exitRequestedAt===undefined) return this.match?.advance(now-this.pausedMs,!!this.host.peer);
  }
  private matchView(now:number, player?:Player) {
    if(this.exitRequestedAt!==undefined) return {phase:'confirmExit'};
    const time=now-this.pausedMs;
    return player ? this.match!.playerView(player.id,time) : this.match!.publicView(time);
  }
  private select(game?:Game) {
    this.retire();
    if(this.selected && this.adult)
      this.prefs.set(this.selected.id,{...this.settings,adult:false});
    this.selected=game;
    this.agreed.clear();
    this.rev++;
  }
  private close() {
    this.retire();
    this.closed=true;
    this.revoke('ended');
    this.host.peer?.end('ended');
    for(const s of this.seats) s.peer?.end('ended');
  }

  tick(now:number) {
    if(this.closed) return;
    if(!this.host.peer && now-this.host.left>=60000) return this.close();
    const change=this.advance(now);
    if(change==='expired') this.select(this.selected);
    const before=this.seats.length;
    if(!this.match || this.match.finished) this.seats=this.seats.filter(s=>s.peer || now-s.left<60000);
    if(before!==this.seats.length) this.rosterChanged();
    else if(!change) return;
    this.broadcast(now);
  }

  private snapshot(peer:Peer, now:number, player?:Player) {
    const display=!player;
    const catalog=display && !this.selected ? this.games.map(({id,namespace,min,max})=>
      ({id,namespace,min,max,available:this.seats.length<=max})) : undefined;
    peer.send({
      type:'view',version:++this.version,rev:this.rev,locale:this.language,displayOnline:!!this.host.peer,
      phase:this.selected?'lobby':'browse',role:display?'display':'player',self:player?.id,
      players:this.seats.map(s=>s.player),capacity:this.capacity,catalog,
      game:this.selected?.id, namespace:this.selected?.namespace, settings:this.settings, available:this.available,
      canStart:display && this.ready, consent:player && this.agreed.has(player.id),
      pending:this.adult && this.seats.some(s=>!this.agreed.has(s.player.id)),
      ...(display && this.canJoin ? {qr:this.invitation.qr,link:this.invitation.url,code:this.digits,activate:this.activate}:{}),
      ...(this.match && {match:this.matchId,...this.matchView(now,player)}),
    });
  }
  private broadcast(now:number) {
    if(this.host.peer) {
      this.snapshot(this.host.peer,now);
      this.activate=false;
    }
    for(const s of this.seats) if(s.peer) this.snapshot(s.peer,now,s.player);
    for(const peer of this.guests) this.preview(peer);
  }

  dispatch(peer:Peer, input:Action, now:number) {
    this.tick(now);
    if(this.closed) return;
    const host=this.host.peer===peer;
    const seat=this.seats.find(s=>s.peer===peer);
    if(input.type==='game') {
      if(!seat || !this.match || input.match!==this.matchId || this.exitRequestedAt!==undefined) return;
      const effect=this.match.handleAction(seat.player.id,input.input,now-this.pausedMs);
      if(effect==='changed') this.broadcast(now);
      else if(effect) {
        const packet={...effect.packet,match:this.matchId,version:++this.version};
        if(effect.audience==='display') this.host.peer?.send(packet);
        else { peer.send(packet); if('resync' in effect.packet) this.snapshot(peer,now,seat.player); }
      }
      return;
    }
    if(input.rev!==this.rev) return this.notify(peer,'stale');
    if(input.type==='join' && this.guests.has(peer)) {
      if(!this.canJoin) return this.notify(peer,'closed');
      if(this.seats.some(s=>s.player.name.toLowerCase()===input.name.toLowerCase())) return this.notify(peer,'nameTaken');
      if(this.seats.some(s=>s.player.avatar===input.avatar)) return this.notify(peer,'taken');
      const slot=Array.from({length:8},(_,i)=>i).find(i=>!this.seats.some(s=>s.player.slot===i))!;
      const player={id:token().slice(0,12),name:input.name,avatar:input.avatar,online:true,slot};
      const key=token();
      this.guests.delete(peer);
      this.seats.push({peer,key,player,left:0});
      this.credential(peer,key);
      this.rosterChanged();
    } else if(host) {
      if(input.type==='end') return this.close();
      if(this.exitRequestedAt!==undefined) {
        if(input.type==='confirmExit') this.select(this.selected);
        else if(input.type==='cancelExit') {
          this.pausedMs+=now-this.exitRequestedAt;
          this.exitRequestedAt=undefined;
          this.rev++;
          this.advance(now);
        } else return;
      } else if(input.type==='requestExit' && this.match) {
        this.exitRequestedAt=now;
        this.rev++;
      } else if(input.type==='games' && (!this.match || this.match.finished)) this.select();
      else if(input.type==='lobby' && this.match?.finished) this.select(this.selected);
      else if(input.type==='start' && this.ready) {
        let match:Match;
        try {
          match=this.selected!.createMatch(this.seats.map(s=>s.player),{...this.settings},this.language,now);
        } catch (error) {
          console.error('Match initialization failed',this.selected!.id,error instanceof Error?error.name:'unknown');
          this.select(this.selected);
          this.broadcast(now);
          return this.notify(peer,'failed');
        }
        this.retire();
        this.match=match;
        this.matchId=token();
        this.rev++;
      } else if(this.match) return;
      else if(input.type==='language') {
        this.language=input.locale;
        this.agreed.clear();
        this.rev++;
      } else if(input.type==='reset') {
        this.digits=this.nextCode(this.digits);
        this.invitation=invite(this.origin,this.id);
        this.activate=true;
        this.revoke('invalid');
        this.rev++;
      } else if(input.type==='select') {
        const game=this.games.find(g=>g.id===input.game);
        if(!game || this.seats.length>game.max) return this.notify(peer,'unavailable');
        this.select(game);
      } else if(input.type==='apply' && this.selected) {
        const result=this.selected.settings.safeParse(input.settings);
        if(!result.success) return this.notify(peer,'error');
        this.prefs.set(this.selected.id,result.data);
        this.agreed.clear();
        this.rev++;
      } else return;
    } else if(seat && !this.match) {
      if(input.type==='identify') {
        return this.host.peer?.send({type:'identify',id:seat.player.id,version:++this.version});
      }
      if(input.type==='leave') {
        this.seats=this.seats.filter(s=>s!==seat);
        peer.end('ended');
        this.rosterChanged();
      } else if(input.type==='avatar') {
        if(this.seats.some(s=>s!==seat && s.player.avatar===input.avatar)) return this.notify(peer,'taken');
        seat.player.avatar=input.avatar;
        this.notify(peer,'save');
      } else if(input.type==='consent' && this.adult) {
        if(input.accept) this.agreed.add(seat.player.id);
        else {
          this.prefs.set(this.selected!.id,{...this.settings,adult:false});
          this.agreed.clear();
          this.rev++;
        }
      } else return;
    } else return;
    this.broadcast(now);
  }
}
