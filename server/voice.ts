import {createPublicKey,randomUUID,verify,type KeyObject} from 'node:crypto';
import {WebSocket, WebSocketServer} from 'ws';
import {z} from 'zod';
import type {Peer} from './room.ts';

const identities=new Map([
  ['https://dev-gameportal.hereme.no',createPublicKey(`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAYmd3eQg8sfiu5MBjnxcdJRT4aL3cuuENxxv+AJVQ9b0=
-----END PUBLIC KEY-----`)],
  ['https://gameportal.hereme.no',createPublicKey(`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAECcdgGVG9W1v25x2dW1KeQVaxVzlJN1JNygfPuyIfew=
-----END PUBLIC KEY-----`)],
]);
export function mediaIdentity(origin:string){return identities.get(origin)}
export const voiceAction=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('voiceOffer'),id:z.uuid(),sdp:z.string().max(12000)}),
  z.strictObject({type:z.literal('voiceRetry'),id:z.uuid()}),
  z.strictObject({type:z.literal('voice'),id:z.uuid(),seq:z.int().positive(),
    op:z.enum(['press','release','select','off','beat','stop']),press:z.uuid().optional(),previous:z.string().optional()}),
]);
type Input=z.infer<typeof voiceAction>;
type Link={id:string;peer:Peer;room:number;sender?:string;offered:boolean;last:number};
type Lease={link:Link;until:number;press?:string};
type Channel={selected?:Lease;held?:Lease;granted?:string;renew?:number};
export interface Media {
  online:boolean;
  open(link:Link):void;
  close(id:string):void;
  send(packet:object):void;
}

// The isolated forwarder connects out to its own public origin. Only this authenticated
// socket receives routing decisions. Participant frames never specify a media room.
export class Bridge implements Media {
  sockets=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false});
  private socket?:WebSocket;
  private links=new Map<string,Link>();
  get online(){return this.socket?.readyState===WebSocket.OPEN}
  send(packet:object){
    if(this.online) this.socket!.send(JSON.stringify(packet));
  }
  open(link:Link){
    this.links.set(link.id,link);
    this.send({type:'ice',id:link.id});
  }
  close(id:string){
    this.links.delete(id);
    this.send({type:'close',id});
  }
  connect(ws:WebSocket,publicKey:KeyObject){
    const challenge=randomUUID();
    ws.send(JSON.stringify({challenge}));
    let last=performance.now();
    const heartbeat=setInterval(()=>{
      if(this.socket!==ws || performance.now()-last>12000) return ws.terminate();
      this.send({type:'pulse'});
    },4000);
    ws.on('close',()=>{
      clearInterval(heartbeat);
      if(this.socket===ws) {
        this.socket=undefined;
        this.links.clear();
      }
    });
    ws.on('error',err=>console.error('Media transport',err.name));
    ws.on('message',raw=>{
      let msg;
      try { msg=JSON.parse(raw.toString()); }
      catch { return ws.close(1007); }
      if(this.socket!==ws) {
        if(this.online || typeof msg?.signature!=='string' ||
          !verify(null,Buffer.from('gameportal-voice:'+challenge),publicKey,Buffer.from(msg.signature,'base64')))
          return ws.close(1008);
        this.socket=ws;
        return;
      }
      last=performance.now();
      if(msg?.type==='pulse') return;
      const link=this.links.get(msg?.id);
      if(link && (msg.type==='answer'||msg.type==='ice')) link.peer.send(msg);
    });
  }
}

type Member={peer?:Peer;room:{number:number};player:{id:string;name:string}};
type Display={peer?:Peer;number:number};
export class Voice {
  private links=new Map<string,Link>();
  private channels=new Map<number,Channel>();
  private previous=new Map<Peer,string>();
  private media:Media;
  private session:string;
  private revision=0;
  constructor(media:Media,session:string){this.media=media;this.session=session}
  private route(room:number){return this.session+'/'+room}
  private channel(room:number){
    if(!this.channels.has(room)) this.channels.set(room,{});
    return this.channels.get(room)!;
  }
  private grant(room:number,c:Channel,now:number){
    const id=(c.held??c.selected)?.link.id;
    if(c.granted===id && (!id || c.renew!>now)) return;
    this.media.send({type:'grant',room:this.route(room),id:id??''});
    c.granted=id;
    c.renew=now+1000;
  }
  private drop(link:Link){
    const c=this.channel(link.room);
    if(c.held?.link===link) c.held=undefined;
    if(c.selected?.link===link) c.selected=undefined;
    this.links.delete(link.id);
    this.media.close(link.id);
  }
  input(peer:Peer,input:Input,now:number){
    const link=this.links.get(input.id);
    if(!link || peer!==link.peer) return;
    if(input.type==='voiceOffer'){
      if(link.offered) return;
      link.offered=true;
      return this.media.send({type:'offer',room:this.route(link.room),send:!!link.sender,id:link.id,sdp:input.sdp});
    }
    if(input.type==='voiceRetry') return this.drop(link);
    if(!link.sender || input.seq<=link.last) return;
    link.last=input.seq;
    const c=this.channel(link.room);
    const until=now+3500;
    if(input.op==='stop') return this.drop(link);
    if(input.op==='press' && input.press) c.held={link,until,press:input.press};
    if(input.op==='release' && c.held?.link===link && c.held.press===input.press) c.held=undefined;
    if(input.op==='select' && input.previous===c.selected?.link.sender) c.selected={link,until};
    if(input.op==='off' && c.selected?.link===link) c.selected=undefined;
    if(input.op==='beat'){
      if(c.selected?.link===link) c.selected.until=until;
      if(c.held?.link===link && c.held.press===input.press) c.held.until=until;
    }
    this.grant(link.room,c,now);
  }
  sync(displays:Display[],members:Member[],now:number,maySpeak:(id:string)=>boolean=()=>true){
    const online=displays.filter(d=>d.peer);
    const enabled=this.media.online && online.length>1;
    const wanted=new Map<Peer,number[]>();
    for(const d of online) wanted.set(d.peer!,enabled?online.filter(o=>o!==d &&
      members.some(m=>m.room===o && m.peer)).map(o=>o.number):[]);
    for(const m of members) if(m.peer) wanted.set(m.peer,enabled && maySpeak(m.player.id) && online.includes(m.room)?[m.room.number]:[]);
    for(const peer of this.previous.keys()) if(!wanted.has(peer)) this.previous.delete(peer);
    for(const l of this.links.values()) if(!wanted.get(l.peer)?.includes(l.room)) this.drop(l);
    for(const [room,c] of this.channels){
      if(c.held && c.held.until<=now) c.held=undefined;
      if(c.selected && c.selected.until<=now) c.selected=undefined;
      this.grant(room,c,now);
      if(!c.held && !c.selected) this.channels.delete(room);
    }
    const owner=(lease?:Lease)=>lease && members.find(m=>m.peer===lease.link.peer)?.player;
    const speakers=[...this.channels.values()].map(c=>owner(c.held??c.selected)?.id).filter(Boolean);
    const links=[...this.links.values()];
    for(const [peer,rooms] of wanted){
      const self=members.find(m=>m.peer===peer);
      const create:Link[]=[];
      const routes=rooms.map(room=>{
        let l=links.find(l=>l.peer===peer && l.room===room);
        if(!l){
          l={peer,room,id:randomUUID(),sender:self?.player.id,offered:false,last:0};
          this.links.set(l.id,l);
          create.push(l);
        }
        const c=this.channels.get(room);
        return {id:l.id,room,speaker:owner(c?.held??c?.selected),selected:owner(c?.selected),
          press:c?.held?.link===l?c.held.press:undefined,ack:l.last};
      });
      const packet={type:'voiceState',speakers:self?undefined:speakers,multiple:displays.length>1,listenOnly:!!self && !maySpeak(self.player.id),enabled,rooms:online.map(d=>d.number),routes,self:self?.player.id};
      const state=JSON.stringify(packet);
      if(state!==this.previous.get(peer)){
        if(displays.length>1 || this.previous.has(peer)) peer.send({...packet,revision:++this.revision});
        this.previous.set(peer,state);
      }
      for(const l of create) this.media.open(l);
    }
  }
}
