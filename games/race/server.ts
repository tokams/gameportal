import {Worker} from 'node:worker_threads';
import {z} from 'zod';
import type {Game,Match,Member,Screen,Result,Effect} from '../../server/module.ts';
import {RaceLobby} from './lobby.ts';

const direction=z.union([z.literal(-1),z.literal(1)]);
const control=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('input'),steer:z.number().min(-1).max(1),gas:z.boolean(),brake:z.boolean(),live:z.boolean()}),
  z.strictObject({op:z.literal('recover')}),
  z.strictObject({op:z.literal('follow'),dir:direction}),
]);
const display=z.strictObject({op:z.enum(['loaded','failed'])});
type Frame={tick:number;cars:object[];rows:object[];order:number[];finished:number[];done:boolean};
type Input={at:number;steer:number;gas:boolean;brake:boolean;live:boolean};

// The relay's 128 MiB container fits the portal and one active physics worker.
// Count the worker through its actual exit, including asynchronous teardown.
const memoryLimit=process.constrainedMemory();
let workers=0;
export class RaceMatch implements Match {
  readonly lobby:RaceLobby;
  readonly grid:ReturnType<RaceLobby['grid']>;
  private readonly worker:Worker;
  private readonly created:number;
  private loaded=new Set<number>();
  private inputs=new Map<string,Input>();
  private reset=new Set<string>();
  private follow:Record<string,number>={};
  private frame?:Frame;
  private busy=true;
  private changed=false;
  private dirty=false;
  private go?:number;
  private offline?:number;
  private available=true;
  private fault?:string;
  private disposed=false;
  private lastReply:number;
  private phase='loading';
  get finished(){return this.phase==='scores';}

  constructor(lobby:RaceLobby,now:number) {
    this.lobby=lobby;
    lobby.failure=undefined;
    this.grid=lobby.grid();
    this.created=this.lastReply=now;
    this.worker=new Worker(new URL('./physics.mjs',import.meta.url),{workerData:{
      grid:this.grid,settings:lobby.settings,count:lobby.drivers.length}});
    workers++;
    this.worker.on('message',(frame:Frame)=>{
      this.changed ||= !this.frame || frame.finished.length!==this.frame.finished.length || frame.done;
      this.frame=frame;
      this.busy=false;
      this.dirty=true;
    });
    this.worker.on('error',error=>{
      console.error('Race simulation failed',error);
      this.fault='engineFail';
    });
    this.worker.on('exit',()=>{workers--;if(!this.disposed)this.fault='engineFail';});
  }
  presence(members:Member[],screens:Screen[]) {
    if(this.finished)this.lobby.sync(members,screens);
    else this.lobby.screens=screens;
    for(const d of screens)if(!d.online)this.loaded.delete(d.number);
    const online=new Set(members.filter(m=>m.online).map(m=>m.id));
    for(const id of this.inputs.keys())if(!online.has(id))this.inputs.delete(id);
    this.available=this.lobby.drivers.every(e=>online.has(e.id)) && screens.every(s=>s.online);
  }
  displayAction(number:number,value:unknown):Result {
    const input=display.safeParse(value);
    if(!input.success || this.finished)return;
    if(input.data.op==='failed'){this.fault='loadFailed';return;}
    if(this.phase!=='loading'||this.loaded.has(number))return;
    this.loaded.add(number);
    return 'changed';
  }
  advance(now:number):Result {
    if(this.finished)return;
    const age=now-this.created;
    if(this.available)this.offline=undefined;
    else this.offline??=now;
    if(this.offline!==undefined && now-this.offline>=60000)this.fault='connectionLost';
    if(this.phase==='loading' && age>=45000)this.fault='loadFailed';
    if(this.busy && now-this.lastReply>10000)this.fault='engineFail';
    if(this.fault){this.lobby.failure=this.fault;return 'expired';}
    let result:Result=this.changed?'changed':undefined;
    this.changed=false;
    if(!this.frame)return result;
    if(this.phase==='loading' && this.available && age>=3500 && this.lobby.screens.every(d=>this.loaded.has(d.number))){
      this.go=now+3000;
      this.phase='countdown';
      return 'changed';
    }
    if(this.go===undefined || now<this.go)return result;
    if(this.phase==='countdown'){this.phase='racing';result='changed';}
    if(this.frame.done){
      this.phase='scores';
      this.dispose();
      return 'changed';
    }
    const target=Math.floor((now-this.go)*.06);
    if(!this.busy && target>this.frame.tick) {
      const inputs=this.lobby.drivers.map(({id})=>{
        const i=this.inputs.get(id);
        return {...i,live:!!i?.live && now-i.at<650,reset:this.reset.delete(id)};
      });
      this.busy=true;
      this.lastReply=now;
      this.worker.postMessage({inputs,target:Math.min(target,this.frame.tick+15)});
    }
    return result;
  }
  takeFrame(now:number){
    if(!this.dirty || this.phase!=='racing')return;
    this.dirty=false;
    return {type:'raceFrame',frame:this.frame,clock:now-this.go!};
  }
  private active(id:string){
    const index=this.grid.findIndex(e=>e.id===id);
    return index>=0 && !this.finished && !this.frame?.finished.includes(index);
  }
  canSpeak(id:string){return !this.active(id);}
  handleAction(id:string,value:unknown,now:number):Effect {
    const result=control.safeParse(value);
    if(!result.success || this.finished)return;
    const input=result.data;
    if(input.op==='follow'){
      if(this.active(id) || !this.frame)return;
      const available=this.grid.map((_,i)=>i).filter(i=>!this.frame!.finished.includes(i));
      if(!available.length)return;
      const index=Math.max(0,available.indexOf(this.follow[id]));
      this.follow[id]=available[(index+input.dir+available.length)%available.length];
      return 'changed';
    }
    if(!this.active(id))return;
    if(input.op==='recover'){
      if(this.phase==='racing')this.reset.add(id);
    }else this.inputs.set(id,{...input,at:now});
  }
  private state(now:number){
    return {phase:this.phase,grid:this.grid,loaded:[...this.loaded],follow:this.follow,
      clock:this.go===undefined?null:now-this.go,finished:this.frame?.finished??[],rows:this.frame?.rows};
  }
  publicView(now:number){return {...this.state(now),frame:this.frame};}
  playerView(id:string,now:number){return {...this.state(now),driving:this.active(id)};}
  pause(){this.inputs.clear();this.reset.clear();}
  dispose(){if(!this.disposed){this.disposed=true;void this.worker.terminate();}}
}
export const raceGame:Game={
  id:'race',namespace:'race',min:1,max:8,defaults:{},settings:z.strictObject({}),available:()=>true,
  createLobby:()=>new RaceLobby(),
  startBlocker:()=>memoryLimit>0 && memoryLimit<=128*1024*1024 && workers>0?'race.busy':undefined,
  createMatch(_players,_settings,_locale,now,lobby){
    if(!(lobby instanceof RaceLobby) || !lobby.ready)throw Error('Race grid is not ready');
    return new RaceMatch(lobby,now);
  },
};
