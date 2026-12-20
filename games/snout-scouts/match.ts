import {randomInt} from 'node:crypto';
import type {Worker} from 'node:worker_threads';
import {z} from 'zod';
import type {Match,Member,Screen,Result,Effect} from '../../server/module.ts';
import {physicsWorker} from '../../server/physics-worker.ts';
import type {ScoutLobby} from './lobby.ts';

const seq=z.int().positive(),axis=z.number().min(-1).max(1);
const control=z.union([
  z.strictObject({op:z.literal('input'),seq,x:axis,z:axis,yaw:z.number().min(-Math.PI).max(Math.PI),
    pitch:z.number().min(-Math.PI/3).max(65*Math.PI/180),live:z.boolean()}),
  z.strictObject({op:z.literal('press'),seq,key:z.enum(['jump','sniff','bark','nudge','recover','cancel'])}),
  z.strictObject({op:z.literal('press'),seq,key:z.literal('grab'),targetRev:z.int().min(0).max(2)})
]);
const display=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('loaded'),revision:z.int()}),
  z.strictObject({op:z.literal('failed')}),
  z.strictObject({op:z.literal('follow'),dir:z.union([z.literal(1),z.literal(-1)])})
]);
type Command=z.infer<typeof control>&{index:number;at:number};
type Frame={tick:number;dogs:{pose:number[];card:{count:number}}[];props:object[];claimed:string[];
  events:object[];end:object|null;bindings?:Record<string,string>};

export class ScoutMatch implements Match {
  private lobby:ScoutLobby;
  private worker:Worker;
  private grid:ScoutLobby['active'];
  private phase='loading';
  private loaded=new Set<number>();
  private follow:Record<number,number>={};
  private sequences:number[];
  private commands:Command[]=[];
  private frame?:Frame;
  private bindings?:Record<string,string>;
  private fault?:string;
  private waiting?:number;
  private go=0;
  private sent=0;
  private busy=true;
  private requested:number;
  private created:number;
  private reset=false;
  private disposed=false;
  private dirty=false;
  private changed=false;
  get finished(){return this.phase==='scores';}

  constructor(lobby:ScoutLobby,now:number){
    this.lobby=lobby;
    lobby.failure=undefined;
    this.grid=lobby.active.map(e=>({...e}));
    this.sequences=this.grid.map(()=>0);
    this.created=this.requested=now;
    this.worker=physicsWorker(new URL('./physics.mjs',import.meta.url),{
      count:this.grid.length,settings:lobby.matchSettings,seed:randomInt(2**32)
    });
    this.worker.on('message',({bindings,...frame}:Frame)=>{
      if(bindings)this.bindings=bindings;
      this.changed ||= !this.frame||!!frame.end||frame.dogs.some((d,i)=>
        JSON.stringify(d.card)!==JSON.stringify(this.frame!.dogs[i].card));
      this.frame=frame;
      this.busy=false;this.dirty=true;
    });
    this.worker.on('error',error=>{console.error('Hunt worker failed',error);this.fault='engineFail';});
    this.worker.on('exit',()=>{if(!this.disposed)this.fault='engineFail';});
  }
  presence(members:Member[],screens:Screen[],now:number){
    if(this.finished)return;
    this.lobby.screens=screens;
    const online=this.grid.every(e=>members.some(m=>m.id===e.id&&m.online));
    for(const s of screens)if(!s.online)this.loaded.delete(s.number);
    if(!online||screens.some(s=>!s.online)||this.waiting!==undefined){
      this.waiting??=now;
      this.pause();
      if(online&&screens.every(s=>s.online&&this.loaded.has(s.number))&&this.frame)this.countdown(now);
      else this.phase='reconnecting';
    }
  }
  depart(ids:Set<string>){
    const keep=!this.grid.some(e=>ids.has(e.id));
    if(!keep)this.lobby.failure='lostConnection';
    return keep;
  }
  displayAction(number:number,value:unknown):Result{
    const result=display.safeParse(value);
    if(!result.success||this.finished)return;
    const a=result.data;
    if(a.op==='failed'){this.fault='graphicError';return;}
    if(a.op==='follow'){
      if(this.grid.some(e=>e.room===number))return;
      this.follow[number]=((this.follow[number]??0)+a.dir+this.grid.length)%this.grid.length;
    }else{
      if(a.revision!==this.lobby.matchSettings.revision){this.fault='versionMismatch';return;}
      if(!this.frame||this.loaded.has(number))return;
      this.loaded.add(number);
    }
    return 'changed';
  }
  private countdown(now:number){
    this.phase='countdown';
    this.waiting=undefined;
    this.go=now+3000-this.sent*1000/60;
  }
  advance(now:number):Result{
    if(this.finished)return;
    if(this.busy&&now-this.requested>10000)this.fault='engineFail';
    if(this.phase==='loading'&&now-this.created>=45000)this.fault='failed';
    if(this.waiting!==undefined&&now-this.waiting>=60000)this.fault='lostConnection';
    if(this.fault){this.lobby.failure=this.fault;return 'expired';}
    const result=this.changed?'changed':undefined;
    this.changed=false;
    if(!this.frame)return result;
    if(this.frame.end){this.phase='scores';this.dispose();return 'changed';}
    if(this.phase==='reconnecting')return result;
    if(this.phase==='loading'){
      if(!this.lobby.screens.every(s=>this.loaded.has(s.number)))return result;
      this.countdown(now);
      return 'changed';
    }
    const due=Math.floor((now-this.go)*.06);
    if(this.phase==='countdown'&&due>=this.sent){this.phase='hunt';return 'changed';}
    if(this.busy||due<=this.sent)return result;
    // Drop wall-clock debt, never unprocessed game ticks.
    this.sent=Math.min(due,this.frame.tick+15);
    if(due>this.sent)this.go=now-this.sent*1000/60;
    const commands=this.commands.filter(c=>c.at<=this.sent);
    this.commands=this.commands.filter(c=>c.at>this.sent);
    this.worker.postMessage({target:this.sent,commands,reset:this.reset});
    this.reset=false;this.busy=true;this.requested=now;
    return result;
  }
  takeFrame(){
    if(!this.dirty||this.phase!=='hunt')return;
    this.dirty=false;
    return {type:'snoutFrame',frame:this.frame};
  }
  handleAction(id:string,value:unknown,now:number):Effect{
    const index=this.grid.findIndex(e=>e.id===id);
    if(index<0||this.phase!=='hunt'||this.commands.length>=256)return;
    const parsed=control.safeParse(value);
    if(!parsed.success||parsed.data.seq<=this.sequences[index])return;
    const a=parsed.data;
    if(a.op==='press'&&a.key==='bark'&&this.lobby.matchSettings.mode!=='pack')return;
    this.sequences[index]=a.seq;
    const at=Math.max(this.sent+1,Math.min(this.sent+16,Math.floor((now-this.go)*.06)+1));
    this.commands.push({...a,index,at});
  }
  private state(now:number){
    return {phase:this.phase,tick:this.frame?.tick??0,end:this.frame?.end,
      countdown:this.phase==='countdown'?Math.max(0,this.go+this.sent*1000/60-now):0,
      total:this.frame?.claimed.length??0};
  }
  publicView(now:number){
    return {...this.state(now),grid:this.grid,frame:this.frame,bindings:this.bindings,follow:this.follow,loaded:[...this.loaded]};
  }
  playerView(id:string,now:number){
    const index=this.grid.findIndex(e=>e.id===id),dog=this.frame?.dogs[index];
    return {...this.state(now),card:dog?.card,angles:dog?.pose.slice(3,5),seq:this.sequences[index],
      ...(this.finished&&{grid:this.grid})};
  }
  pause(){this.commands=[];this.reset=true;}
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    void this.worker.terminate();
  }
}
