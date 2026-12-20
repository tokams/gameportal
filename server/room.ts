import { randomBytes, randomInt } from 'node:crypto';
import { z } from 'zod';
import {Voice,voiceAction,type Media} from './voice.ts';
import {introMs} from './orbit-format.ts';
import {encodeInvitation,plainInvitation} from './invitation-qr.ts';
import type { Game, GameLobby, Match, Locale, Player } from './module.ts';

export const locale = z.enum(['en','pl']);
const avatar = z.int().min(0).max(23);
const name = z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]*$/u);
const rev = z.int().positive();
export const action = z.discriminatedUnion('type', [
  voiceAction,
  z.strictObject({type:z.literal('pair'),code:z.string().regex(/^\d{8}$/),rosterRev:rev,rev}),
  z.strictObject({type:z.enum(['inviteTV','cancelTV']),request:z.uuid(),rev}),
  z.strictObject({type:z.literal('removeTV'),room:z.int(),count:z.int(),rev}),
  z.strictObject({type:z.literal('removePlayer'),match:z.string().optional(),player:z.string(),rosterRev:rev,rev}),
  z.strictObject({type:z.literal('requestSeat'),match:z.string(),name,rev}),
  z.strictObject({type:z.literal('decideSeat'),match:z.string(),request:z.uuid(),accept:z.boolean(),rev}),
  z.strictObject({type:z.literal('highlight'),game:z.string(),rev}),
  z.strictObject({type:z.literal('join'),name,avatar,rev}),
  z.strictObject({type:z.literal('avatar'),avatar,rev}),
  z.strictObject({type:z.literal('language'),locale,rev}),
  z.strictObject({type:z.literal('select'),game:z.string(),rev}),
  z.strictObject({type:z.literal('apply'),settings:z.record(z.string(),z.unknown()),rev}),
  z.strictObject({type:z.literal('consent'),accept:z.boolean(),rev}),
  z.strictObject({type:z.literal('configure'),rev,input:z.unknown()}),
  z.strictObject({type:z.literal('displayGame'),match:z.string(),input:z.unknown()}),
  z.strictObject({type:z.literal('game'),match:z.string(),input:z.unknown()}),
  ...(['sync','reset','games','lobby','nextTrack','start','end','leave','identify','requestExit','cancelExit','confirmExit'] as const).map(type=>z.strictObject({type:z.literal(type),rev})),
]);
export type Action = z.infer<typeof action>;
export type Peer = { readonly latency?:number; attach:(session:Room)=>void; attempt:(now:number)=>boolean; send:(packet:object)=>void; end:(reason:string)=>void };
type Display = {number:number;key:string;peer?:Peer;left:number;player?:never;
  invitation:ReturnType<typeof invite>;digits:string;activate:boolean};
type Pairing = {source:Room;code:string;expires:number;request:string};
type Seat = { room:Display; key:string; peer?:Peer; left:number; player:Player };
type SeatRequest = {seat:Seat;id:string;number:string;expires:number};
type NextCode = (previous?:string)=>string;
const token = () => randomBytes(24).toString('base64url');

function invite(origin: string, id: string) {
  const key = token();
  const url = origin + '/join#' + id + '.' + key;
  const matrix = encodeInvitation(url);
  const gif = [37,41].includes(matrix.length) ? token() : undefined;
  return {key, url, matrix, qr:{plain:plainInvitation(matrix),gif,introMs}};
}

export class Room {
  readonly id = randomBytes(12).toString('base64url');
  private origin:string;
  private voice?:Voice;
  private host:Display;
  private displays=new Map<number,Display>();
  private serial=0;
  private pairs:Map<string,Pairing>;
  private pairing?:Pairing;
  private highlight?:string;
  private nextCode:NextCode;
  private guests = new Map<Peer,Display>();
  private requests=new Map<Peer,SeatRequest>();
  private seats:Seat[]=[];
  private games:Game[];
  private selected?:Game;
  private prefs = new Map<string,Record<string,unknown>>();
  private agreed = new Set<string>();
  private lobby?:GameLobby;
  private match?:Match;
  private matchId?:string;
  private exitRequestedAt?:number;
  private pausedMs=0;
  private rev=1;
  private rosterRev=1;
  private version=0;
  private attempts:number[]=[];
  private language:Locale;
  closed=false;

  constructor(origin:string, host:Peer, now:number, nextCode:NextCode, language:Locale, games:Game[], pairs=new Map<string,Pairing>(), media?:Media) {
    this.origin=origin;
    this.games=games;
    this.language=language;
    this.nextCode=nextCode;
    if(media) this.voice=new Voice(media,this.id);
    this.pairs=pairs;
    this.host=this.addDisplay(host);
    this.credential(host,this.host.key);
    this.broadcast(now);
  }

  private addDisplay(peer:Peer):Display {
    const display={number:++this.serial,key:token(),peer,left:0,invitation:invite(this.origin,this.id),
      digits:this.nextCode(),activate:true};
    this.displays.set(display.number,display);
    return display;
  }
  get code() { return this.closed ? undefined : this.host.digits; }
  invitationMatrix(ticket:string) {
    if (this.closed || !this.canJoin) return;
    for (const d of this.displays.values()) {
      if (d.peer && d.invitation.qr.gif===ticket) return d.invitation.matrix;
    }
  }
  hasCode(code:string) { return !this.closed && [...this.displays.values()].some(d=>d.digits===code); }

  private cancelPair() {
    if(!this.pairing) return;
    this.pairs.delete(this.pairing.code);
    this.pairing=undefined;
  }

  private pair(peer:Peer,input:Extract<Action,{type:'pair'}>,now:number) {
    if(!peer.attempt(now)) return this.notify(peer,'tvThrottle');
    if(input.rosterRev!==this.rosterRev) return this.notify(peer,'rosterChanged');
    const invitation=this.pairs.get(input.code);
    const session=invitation?.source;
    if(!session || session===this || session.origin!==this.origin || this.displays.size!==1 ||
       this.match || input.rev!==this.rev) return this.notify(peer,'badTVCode');
    session.tick(now);
    if(session.closed || !session.host.peer || session.match || session.pairing!==invitation)
      return this.notify(peer,'badTVCode');

    // No await between checking the invitation, consuming it and transferring the peer.
    const display=session.addDisplay(peer);
    session.cancelPair();
    this.host.peer=undefined;
    this.close(now);
    peer.attach(session);
    session.credential(peer,display.key);
    session.broadcast(now);
  }

  private remove(display:Display) {
    this.displays.delete(display.number);
    display.peer?.end('ended');
    for(const [peer,room] of this.guests) if(room===display) {
      this.guests.delete(peer);
      peer.end('invalid');
    }
    this.removeSeats(this.seats.filter(s=>s.room===display),'ended');
  }
  private endsMatch(ids:ReadonlySet<string>){
    return !!this.match && !this.match.canContinue?.(ids);
  }
  private removeSeats(departing:Seat[],reason:string) {
    if(!departing.length) return;
    for(const seat of departing) seat.peer?.end(reason);
    this.seats=this.seats.filter(s=>!departing.includes(s));
    const ids=new Set(departing.map(s=>s.player.id));
    if(this.endsMatch(ids))this.select(this.selected);
    else this.match?.depart?.(ids);
    this.rosterChanged();
  }
  private get capacity() { return this.selected?.max ?? 8; }
  private get settings() { return this.selected && (this.lobby?.matchSettings ?? this.prefs.get(this.selected.id) ?? this.selected.defaults); }
  private get adult() { return this.settings?.adult === true; }
  private get available() { return !!this.selected?.available(this.settings!,this.language); }
  private get hasSpace() { return !this.closed && !!this.host.peer && this.seats.length < this.capacity; }
  private get canJoin() { return this.hasSpace && !this.match; }
  private get seatRecovery() {return !!(this.match && this.selected?.seatRecovery);}
  private canRecover(display:Display) {
    return this.seatRecovery && this.seats.some(s=>s.room===display && !s.peer);
  }
  private allowAttempt(now:number) {
    this.attempts=this.attempts.filter(at=>now-at<60000);
    if(this.attempts.length>=64) return false;
    this.attempts.push(now);
    return true;
  }
  private requestSeat(peer:Peer,name:string,now:number) {
    const local=this.guests.get(peer);
    if(!local || !this.host.peer || this.requests.has(peer)) return;
    if(!this.allowAttempt(now)) return this.notify(peer,'throttle');
    const seat=this.seats.find(s=>s.room===local && !s.peer && s.player.name.toLowerCase()===name.toLowerCase());
    if(!seat) return this.notify(peer,'seatUnavailable');
    // The number is a visual cross-check. Only the host can authorize the specific request.
    let number:string;
    do {number=String(randomInt(1000,10000));} while([...this.requests.values()].some(r=>r.number===number));
    this.requests.set(peer,{seat,id:crypto.randomUUID(),number,expires:now+45000});
    this.preview(peer);
    this.snapshot(this.host.peer,now);
  }
  private decideSeat(id:string,accept:boolean,now:number) {
    const entry=[...this.requests].find(([,r])=>r.id===id);
    if(!entry) return this.notify(this.host.peer!,'stale');
    const [peer,{seat}]=entry;
    this.requests.delete(peer);
    if(!accept) {
      this.notify(peer,'seatDeclined');
      this.preview(peer);
      return this.snapshot(this.host.peer!,now);
    }
    // Transfer the existing player object. Revoke the lost tab's key before publishing the seat.
    this.guests.delete(peer);
    seat.key=token();
    this.credential(peer,seat.key);
    this.attachSeat(seat,peer,now);
  }
  private get ready() {
    return !!this.host.peer && !!this.selected && this.available && (!this.match || this.match.finished) &&
      (!this.lobby || this.lobby.ready) && this.seats.length>=this.selected.min && this.seats.every(s=>s.peer && (!this.adult || this.agreed.has(s.player.id)));
  }
  private credential(peer:Peer, key:string) { peer.send({type:'session',room:this.id,key,locale:this.language}); }
  private notify(peer:Peer, key:string) { peer.send({type:'notice',key,version:++this.version}); }
  private revoke(reason:string) {
    for(const guest of this.guests.keys()) guest.end(reason);
    this.guests.clear();
  }

  resolve(input:{code:string}|{key:string},peer:Peer,now:number) {
    this.tick(now);
    const display=[...this.displays.values()].find(d=>'code' in input ? input.code===d.digits : input.key===d.invitation.key);
    if(this.closed || !display) return 'badCode';
    if(this.guests.size>=16 || !this.allowAttempt(now)) return 'throttle';
    if(this.seats.length>=this.capacity && !this.canRecover(display)) {
      peer.send({type:'unavailable',locale:this.language});
      return 'fullCode';
    }
    this.guests.set(peer,display);
    this.preview(peer);
  }

  private preview(peer:Peer) {
    const state={type:'view',localRoom:this.displays.size>1?this.guests.get(peer)!.number:undefined,rev:this.rev,version:++this.version,locale:this.language};
    if(!this.host.peer || this.match) {
      const rejoin=this.host.peer && this.canRecover(this.guests.get(peer)!)?
        {match:this.matchId,number:this.requests.get(peer)?.number}:undefined;
      return peer.send({...state,phase:'waiting',displayOnline:!!this.host.peer,rejoin});
    }
    peer.send({...state,phase:'join',owners:this.seats.map(({player:{name,avatar}})=>({name,avatar})),adult:this.adult,open:this.canJoin});
  }

  resume(key:string,peer:Peer,now:number) {
    this.tick(now);
    const seat=[...this.displays.values()].find(d=>d.key===key) ?? this.seats.find(s=>s.key===key);
    if(this.closed || !seat) return 'lost';
    if(!seat.player && seat.peer) return 'occupied';
    seat.peer?.end('occupied');
    this.attachSeat(seat,peer,now);
  }
  private attachSeat(seat:Seat|Display,peer:Peer,now:number) {
    seat.peer=peer;
    if(seat.player) {
      seat.player.online=true;
      this.rosterRev++;
    }
    this.advance(now);
    this.broadcast(now);
  }

  disconnect(peer:Peer, now:number) {
    if(this.closed) return;
    if(this.guests.delete(peer)) {
      if(this.requests.delete(peer) && this.host.peer) this.snapshot(this.host.peer,now);
      return;
    }
    this.tick(now);
    const seat=[...this.displays.values()].find(d=>d.peer===peer) ?? this.seats.find(s=>s.peer===peer);
    if(!seat || this.closed) return;
    if(seat===this.host) this.cancelPair();
    seat.peer=undefined;
    seat.left=now;
    if(seat.player) {
      seat.player.online=false;
      this.rosterRev++;
    }
    this.advance(now);
    this.broadcast(now);
  }

  private rosterChanged() {
    this.rosterRev++;
    this.agreed.clear();
    if(this.adult) this.rev++;
  }
  private retire() {
    this.requests.clear();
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
    if(game!==this.selected)this.lobby=game?.createLobby?.();
    else this.lobby?.reopen(false);
    this.selected=game;
    this.agreed.clear();
    this.rev++;
  }
  shutdown(){this.retire();}
  private close(now:number) {
    this.cancelPair();
    this.retire();
    this.closed=true;
    this.voice?.sync([],[],now);
    this.revoke('ended');
    for(const d of this.displays.values()) d.peer?.end('ended');
    for(const s of this.seats) s.peer?.end('ended');
  }

  private syncVoice(now:number) {
    if(this.displays.size>1 || this.serial>1) this.voice?.sync([...this.displays.values()],this.seats,now,
      id=>this.match?.canSpeak?.(id)??true);
  }

  private expireMatch(){
    const error=this.selected?.engineError;
    this.select(this.selected);
    return error;
  }
  // Pose updates never rebuild the lobby, phone controls or voice routes.
  stream(now:number) {
    if(!this.match?.takeFrame || this.exitRequestedAt!==undefined || this.closed)return;
    const change=this.advance(now);
    const error=change==='expired'?this.expireMatch():undefined;
    if(change)this.broadcast(now);
    if(error && this.host.peer)this.notify(this.host.peer,error);
    const frame=this.match?.takeFrame?.(now-this.pausedMs);
    if(frame)for(const d of this.displays.values())d.peer?.send({...frame,match:this.matchId});
  }

  tick(now:number) {
    if(this.closed) return;
    if(!this.host.peer && now-this.host.left>=60000) return this.close(now);
    let changed=false;
    for(const [peer,r] of this.requests) if(now>=r.expires) {
      this.requests.delete(peer);
      this.notify(peer,'seatExpired');
      changed=true;
    }
    if(this.pairing && this.pairing.expires<=now) {
      this.cancelPair();
      changed=true;
    }
    for(const d of this.displays.values()) if(d!==this.host && !d.peer && now-d.left>=60000) {
      this.remove(d);
      changed=true;
    }
    if(this.match && !this.match.finished && this.selected?.expireSeats){
      const expired=this.seats.filter(s=>!s.peer && now-s.left>=60000);
      if(expired.length){this.removeSeats(expired,'lost');changed=true;}
    }
    const change=this.advance(now);
    const error=change==='expired'?this.expireMatch():undefined;
    const before=this.seats.length;
    if(!this.match || this.match.finished) this.seats=this.seats.filter(s=>s.peer || now-s.left<60000);
    if(before!==this.seats.length) this.rosterChanged();
    else if(!change && !changed) return this.syncVoice(now);
    this.broadcast(now);
    if(error && this.host.peer)this.notify(this.host.peer,error);
  }

  private snapshot(peer:Peer, now:number, player?:Player) {
    const display=!player;
    const local=player?this.seats.find(s=>s.player===player)!.room:[...this.displays.values()].find(d=>d.peer===peer)!;
    const host=this.host.peer===peer;
    const pair=host?this.pairing:undefined;
    const catalog=display && !this.selected ? this.games.map(({id,namespace,min,max})=>
      ({id,namespace,min,max,available:this.seats.length<=max})) : undefined;
    peer.send({
      type:'view',version:++this.version,rev:this.rev,locale:this.language,displayOnline:!!this.host.peer,
      phase:this.selected?'lobby':'browse',role:display?'display':'player',self:player?.id,
      host,localRoom:local.number,highlight:this.highlight,
      setup:this.lobby?.view(),
      options:!this.match?this.selected?.options?.(this.language):undefined,
      rooms:[...this.displays.values()].map(d=>({number:d.number,host:d===this.host,online:!!d.peer})),
      rosterRev:host?this.rosterRev:undefined,
      playerControls:display?{
        code:this.canRecover(local)?local.digits:undefined,
        requests:host?[...this.requests.values()].map(({seat,id,number})=>({player:seat.player.id,id,number})):undefined,
        endsFor:host&&this.match?this.seats.filter(s=>this.endsMatch(new Set([s.player.id]))).map(s=>s.player.id):[]
      }:undefined,
      pairing:pair && {request:pair.request,code:pair.code,remaining:pair.expires-now},
      players:this.seats.map(s=>({...s.player,room:s.room.number})),capacity:this.capacity,catalog,
      game:this.selected?.id, namespace:this.selected?.namespace, settings:this.settings, available:this.available,
      canStart:host && this.ready, consent:player && this.agreed.has(player.id),
      pending:this.adult && this.seats.some(s=>!this.agreed.has(s.player.id)),
      ...(display && this.canJoin ? {qr:local.invitation.qr,link:local.invitation.url,code:local.digits,activate:local.activate}:{}),
      ...(this.match && {match:this.matchId,latency:peer.latency??0,...this.matchView(now,player)}),
    });
  }
  private broadcast(now:number) {
    for(const [peer,{seat}] of this.requests) {
      if(seat.peer || !this.seats.includes(seat) || !this.guests.has(peer)) this.requests.delete(peer);
    }
    if(this.lobby || this.match?.presence) {
      const members=this.seats.map(s=>({...s.player,room:s.room.number}));
      const screens=[...this.displays.values()].map(d=>({number:d.number,online:!!d.peer}));
      this.match?.presence?.(members,screens,(this.exitRequestedAt??now)-this.pausedMs);
      if(!this.match || (this.match.finished && this.lobby?.matchSettings))this.lobby?.sync(members,screens);
    }
    for(const d of this.displays.values()) if(d.peer) {
      this.snapshot(d.peer,now);
      d.activate=false;
    }
    for(const s of this.seats) if(s.peer) this.snapshot(s.peer,now,s.player);
    for(const peer of this.guests.keys()) this.preview(peer);
    this.syncVoice(now);
  }

  dispatch(peer:Peer, input:Action, now:number) {
    this.tick(now);
    if(this.closed) return;
    const host=this.host.peer===peer;
    const seat=this.seats.find(s=>s.peer===peer);
    if(input.type==='voice'||input.type==='voiceOffer'||input.type==='voiceRetry'){
      this.voice?.input(peer,input,now);
      return this.syncVoice(now);
    }
    if(input.type==='sync'){
      if(this.guests.has(peer)) return this.preview(peer);
      if(seat || [...this.displays.values()].some(d=>d.peer===peer)) this.snapshot(peer,now,seat?.player);
      return;
    }
    if(input.type==='displayGame') {
      const display=[...this.displays.values()].find(d=>d.peer===peer);
      if(!display || input.match!==this.matchId || this.exitRequestedAt!==undefined)return;
      if(this.match?.displayAction?.(display.number,input.input,now-this.pausedMs,host)==='changed')this.broadcast(now);
      return;
    }
    if(input.type==='game') {
      if(!seat || !this.match || input.match!==this.matchId || this.exitRequestedAt!==undefined) return;
      const effect=this.match.handleAction(seat.player.id,input.input,now-this.pausedMs,peer.latency);
      if(effect==='changed') this.broadcast(now);
      else if(effect) {
        const packet={...effect.packet,match:this.matchId,version:++this.version};
        if(effect.audience==='display') { for(const d of this.displays.values()) d.peer?.send(packet); }
        else { peer.send(packet); if('resync' in effect.packet) this.snapshot(peer,now,seat.player); }
      }
      return;
    }
    if(input.type==='pair') {
      if(host) return this.pair(peer,input,now);
      return this.notify(peer,'badTVCode');
    }
    // The invitation id remains valid across settings revisions caused by seat changes.
    if(host && input.type==='cancelTV' && this.pairing?.request===input.request) {
      this.cancelPair();
      return this.snapshot(peer,now);
    }
    if(input.rev!==this.rev) return this.notify(peer,'stale');
    if(input.type==='requestSeat' || input.type==='decideSeat' || input.type==='removePlayer') {
      if(input.match!==this.matchId || (input.type!=='removePlayer'&&!this.seatRecovery)) return this.notify(peer,'stale');
      if(input.type==='requestSeat') return this.requestSeat(peer,input.name,now);
      if(!host || this.pairing || this.exitRequestedAt!==undefined) return;
      if(input.type==='decideSeat') return this.decideSeat(input.request,input.accept,now);
      const target=this.seats.find(s=>s.player.id===input.player);
      if(!target || input.rosterRev!==this.rosterRev) return this.notify(peer,'stale');
      this.removeSeats([target],'removed');
      this.advance(now);
    } else if(input.type==='configure') {
      const display=[...this.displays.values()].find(d=>d.peer===peer);
      if(this.match || !this.lobby || (!display && !seat))return;
      if(!this.lobby.change({player:seat?.player.id,display:display?.number,host},input.input))
        return this.notify(peer,'error');
    } else if(input.type==='removeTV') {
      const d=this.displays.get(input.room);
      if(!d || d===this.host || (!host && d.peer!==peer)) return;
      if(this.seats.filter(s=>s.room===d).length!==input.count) return this.notify(peer,'stale');
      this.remove(d);
    } else if(input.type==='join' && this.guests.has(peer)) {
      if(!this.canJoin) return this.notify(peer,'closed');
      if(this.seats.some(s=>s.player.name.toLowerCase()===input.name.toLowerCase())) return this.notify(peer,'nameTaken');
      if(this.seats.some(s=>s.player.avatar===input.avatar)) return this.notify(peer,'taken');
      const slot=Array.from({length:8},(_,i)=>i).find(i=>!this.seats.some(s=>s.player.slot===i))!;
      const player={id:token().slice(0,12),name:input.name,avatar:input.avatar,online:true,slot};
      const key=token();
      const room=this.guests.get(peer)!;
      this.guests.delete(peer);
      this.seats.push({room,peer,key,player,left:0});
      this.credential(peer,key);
      this.rosterChanged();
    } else if(host) {
      if(input.type==='end') return this.close(now);
      if(input.type==='inviteTV' && !this.match && !this.pairing) {
        let code:string;
        do { code=String(randomInt(100000000)).padStart(8,'0'); } while(this.pairs.has(code));
        this.pairing={source:this,code,expires:now+300000,request:input.request};
        this.pairs.set(code,this.pairing);
        return this.snapshot(peer,now);
      }
      if(input.type==='highlight' && !this.selected && this.games.some(g=>g.id===input.game)) {
        this.highlight=input.game;
        for(const d of this.displays.values()) if(d!==this.host && d.peer) this.snapshot(d.peer,now);
        return;
      }
      if(this.pairing) return;
      if(this.exitRequestedAt!==undefined) {
        if(input.type==='confirmExit') this.select(this.selected);
        else if(input.type==='cancelExit') {
          this.pausedMs+=now-this.exitRequestedAt;
          this.exitRequestedAt=undefined;
          this.rev++;
          this.advance(now);
        } else return;
      } else if(input.type==='requestExit' && this.match && !this.match.navigationLocked) {
        this.match.pause?.();
        this.exitRequestedAt=now;
        this.rev++;
      } else if(input.type==='games' && (!this.match || this.match.finished)) this.select();
      else if(input.type==='lobby' && this.match?.finished) this.select(this.selected);
      else if(input.type==='nextTrack' && this.match?.finished && this.lobby) {
        this.retire();
        this.lobby.reopen(true);
        this.rev++;
      }
      else if(input.type==='start' && this.selected?.unavailableKey && !this.available) {
        this.snapshot(peer,now);
        return this.notify(peer,this.selected.unavailableKey);
      } else if(input.type==='start' && this.ready) {
        const blocked=this.selected!.startBlocker?.();
        if(blocked)return this.notify(peer,blocked);
        let match:Match;
        try {
          match=this.selected!.createMatch(this.seats.map(s=>s.player),{...this.settings},this.language,now,this.lobby);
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
        for(const d of this.displays.values()) {
          d.digits=this.nextCode(d.digits);
          d.invitation=invite(this.origin,this.id);
          d.activate=true;
        }
        this.revoke('invalid');
        this.rev++;
      } else if(input.type==='select') {
        const game=this.games.find(g=>g.id===input.game);
        if(!game || this.seats.length>game.max) return this.notify(peer,'unavailable');
        this.select(game);
      } else if(input.type==='apply' && this.selected && !this.lobby) {
        const result=this.selected.settings.safeParse(input.settings);
        if(!result.success) return this.notify(peer,'error');
        if(this.selected.unavailableKey && !this.selected.available(result.data,this.language))
          return this.notify(peer,this.selected.unavailableKey);
        this.prefs.set(this.selected.id,result.data);
        this.agreed.clear();
        this.rev++;
      } else return;
    } else if(seat && !this.match) {
      if(input.type==='identify') {
        for(const d of this.displays.values()) d.peer?.send({type:'identify',id:seat.player.id,version:++this.version});
        return;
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
