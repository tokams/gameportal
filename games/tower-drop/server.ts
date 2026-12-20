import {randomInt,randomUUID} from 'node:crypto';
import {z} from 'zod';
import '../../server/physics.mjs';
import R from '@dimforge/rapier3d-compat';
import type {Game,Match,Member,Player,Screen,Result,Effect} from '../../server/module.ts';
import {loadWidth,matchEnd,outcome,roundShapes,standings,SWING} from './rules.mjs';
import {createTowerWorld,TICK_HZ,type Pose,type Contact,type Fracture,type Settlement,type Target} from './rapier-world.mjs';
import {TowerLobby,settings,defaults,type Settings} from './lobby.ts';

const drop=z.strictObject({op:z.literal('drop'),turnId:z.uuid(),inputId:z.uuid()});
const grace=120, aimMs=SWING.aimSeconds*1000;
type Stage='count'|'aim'|'fall'|'feedback'|'scores';
type Builder=Pick<Player,'id'|'slot'|'name'|'avatar'> & {
  points:number,attempts:number,best:number,knocked:number,departed:boolean
};

class TowerMatch implements Match {
  private readonly config:Settings;
  private readonly builders:Builder[];
  private readonly turns:Builder[];
  private readonly shapes:ReturnType<typeof roundShapes>;
  private readonly world:ReturnType<typeof createTowerWorld>;
  private readonly owners:Record<number,number>={};
  private readonly ledger:{seq:number,result:ReturnType<typeof outcome>}[]=[];
  private readonly inputs=new Set<string>();
  private stage:Stage='count';
  private index=0;
  private turnId=randomUUID();
  private startsAt:number;
  private releasedAt=0;
  private feedbackAt=0;
  private tick=0;
  private sequence=0;
  private sentTick=0;
  private poses:Pose[]=[];
  private target:Target;
  private roof:Target;
  private peak=0;
  private contact:Contact|null=null;
  private fracture:Fracture|null=null;
  private end:'height'|'rounds'|null=null;
  private missing=new Set<string>();
  private hostOnline=true;
  private stoppedAt?:number;
  private paused=0;
  private failed=false;

  constructor(players:Player[],config:Settings,now:number,lobby:TowerLobby){
    this.config=config;
    this.builders=players.map(({id,name,avatar,slot})=>({
      id,name,avatar,slot,points:0,attempts:0,best:0,knocked:0,departed:false
    }));
    const ring=lobby.order(players.map(p=>p.id)).map(id=>this.builders.find(b=>b.id===id)!);
    this.shapes=roundShapes(config.mode,config.rounds,randomInt(2**32));
    this.turns=this.shapes.flatMap(()=>ring);
    this.startsAt=now+3000;
    this.world=createTowerWorld(R,config.variant);
    this.target=this.roof=this.world.target();
  }
  get finished(){return this.stage==='scores';}
  private get current(){return this.turns[this.index];}
  private shapeAt(index:number){return this.shapes[Math.floor(index/this.builders.length)];}
  private get next(){return this.turns.findIndex((b,i)=>i>this.index && !b.departed);}
  private get aiming(){return this.stage==='count' || this.stage==='aim';}
  private clock(now:number){return (this.stoppedAt??now)-this.paused;}

  // Room time already excludes exit confirmation. Freeze this clock separately for presence.
  private updatePause(now:number){
    const online=this.builders.filter(b=>!b.departed && !this.missing.has(b.id));
    const blocked=!this.hostOnline || online.length<2 || (this.aiming && this.missing.has(this.current.id));
    if(blocked && !this.finished)this.stoppedAt??=now;
    else if(this.stoppedAt!==undefined){
      this.paused+=now-this.stoppedAt;
      this.stoppedAt=undefined;
    }
  }
  presence(members:Member[],screens:Screen[],now:number){
    this.hostOnline=screens.some(s=>s.number===1 && s.online);
    const unavailable=members.filter(m=>!m.online || !screens.some(s=>s.number===m.room && s.online));
    this.missing=new Set(unavailable.map(m=>m.id));
    this.updatePause(now);
  }
  canContinue(ids:ReadonlySet<string>){
    return this.finished || this.builders.filter(b=>!b.departed&&!ids.has(b.id)).length>=2;
  }
  depart(ids:ReadonlySet<string>){
    for(const b of this.builders)if(ids.has(b.id))b.departed=true;
  }

  private finish(){
    this.stage='scores';
    this.end??='rounds';
    this.dispose();
  }
  private handoff(now:number){
    const next=this.next;
    if(this.end || next<0)return this.finish();
    const countdown=this.stage==='count';
    this.stage=countdown?'count':'aim';
    this.index=next;
    this.turnId=randomUUID();
    this.target=this.roof;
    this.contact=this.fracture=null;
    this.tick=this.sentTick=0;
    this.releasedAt=0;
    if(!countdown)this.startsAt=this.clock(now);
    this.updatePause(now);
  }
  private settle(time:number,settlement?:Settlement){
    const result=outcome(settlement??{timedOut:true});
    this.ledger.push({seq:this.index,result});
    const builder=this.current;
    builder.attempts++;
    builder.points+=result.points;
    builder.knocked+=result.lost;
    builder.best=Math.max(builder.best,result.points);
    this.stage='feedback';
    this.feedbackAt=time;
    this.contact=settlement?.contact??null;
    this.fracture=settlement?.fracture??null;
    this.roof=this.world.target();
    this.peak=Math.max(this.peak,this.roof.y);
    this.end=matchEnd({settled:true,kind:result.kind,height:this.roof.y,limit:this.config.limit,lastTurn:this.next<0});
  }
  private simulate(time:number){
    // Limit work per dispatch. Late frames catch up on subsequent stream ticks.
    const until=Math.min(this.tick+12,Math.floor((time-this.releasedAt)*TICK_HZ/1000));
    if(until<=this.tick)return;
    const impact=this.contact;
    while(this.tick<until){
      this.tick++;
      const result=this.world.step();
      if(result){
        this.poses=this.world.frame();
        this.settle(time,result);
        return 'changed';
      }
    }
    this.poses=this.world.frame();
    this.contact=this.world.contact();
    this.fracture=this.world.fracture();
    if(!impact && this.contact)return 'changed';
  }
  private fault(error:unknown){
    console.error('Tower Drop simulation failed',error);
    this.failed=true;
    this.dispose();
  }
  advance(now:number):Result{
    if(this.failed)return 'expired';
    if(this.finished)return;
    if(this.aiming && this.current.departed){
      this.handoff(now);
      return 'changed';
    }
    if(this.stoppedAt!==undefined)return;
    const time=this.clock(now);
    try {
      if(this.aiming && time>=this.startsAt+aimMs+grace){
        this.settle(time);
        return 'changed';
      }
      if(this.stage==='count' && time>=this.startsAt){
        this.stage='aim';
        return 'changed';
      }
      if(this.stage==='fall')return this.simulate(time);
      if(this.stage==='feedback' && time>=this.feedbackAt+1200){
        this.handoff(now);
        return 'changed';
      }
    }catch(error){
      this.fault(error);
      return 'expired';
    }
  }
  handleAction(id:string,input:unknown,now:number,latency=0):Effect{
    if(this.failed || this.stoppedAt!==undefined || this.stage!=='aim' || id!==this.current.id)return;
    const parsed=drop.safeParse(input);
    if(!parsed.success || parsed.data.turnId!==this.turnId || this.inputs.has(parsed.data.inputId))return;
    const time=this.clock(now);
    const pressed=time-Math.min(grace,latency);
    if(pressed<this.startsAt || pressed>=this.startsAt+aimMs)return;
    this.inputs.add(parsed.data.inputId);
    this.releasedAt=pressed;
    this.owners[this.index]=this.current.slot;
    try {
      this.world.release(this.index,this.shapeAt(this.index),(pressed-this.startsAt)/1000);
      this.stage='fall';
      this.poses=this.world.frame();
      this.simulate(time);
    }catch(error){this.fault(error);return;}
    return 'changed';
  }
  takeFrame(){
    if(this.stage!=='fall' || this.stoppedAt!==undefined || this.tick===this.sentTick)return;
    this.sentTick=this.tick;
    return {type:'towerFrame',turnId:this.turnId,sequence:++this.sequence,tick:this.tick,poses:this.poses};
  }
  private state(now:number){
    const next=this.next;
    const {ranked,waiting,departed}=standings(this.builders,this.config.limit);
    const shape=this.shapeAt(this.index);
    const paused=this.stoppedAt!==undefined;
    return {
      settings:this.config,phase:this.stage,turnId:this.turnId,seq:this.index,round:Math.floor(this.index/this.builders.length)+1,
      p:this.current.slot,next:next<0?null:this.turns[next].slot,nextShape:next<0?null:this.shapeAt(next),
      shape,width:loadWidth(shape,this.target.width,this.config.variant==='breakaway'),
      paused,waitingFor:paused && this.hostOnline?this.builders.find(b=>this.missing.has(b.id) && !b.departed)?.name:null,
      time:this.clock(now),startsAt:this.startsAt,deadline:this.startsAt+aimMs,
      releasedAt:this.releasedAt,feedbackAt:this.feedbackAt,rows:[...ranked,...waiting,...departed],
      result:this.aiming||this.stage==='fall'?null:this.ledger.at(-1)?.result,
      target:this.target,roof:this.roof,peak:this.peak,end:this.end,fracture:this.fracture,
      tick:this.tick,contact:this.contact
    };
  }
  publicView(now:number){
    return {...this.state(now),sequence:this.sequence,poses:this.poses,owners:this.owners};
  }
  playerView(id:string,now:number){
    const queue=this.turns.slice(this.index+1).filter(b=>!b.departed);
    const place=queue.findIndex(b=>b.id===id)+1;
    const nextIndex=this.turns.findIndex((b,i)=>i>this.index && b.id===id);
    return {...this.state(now),place,upcoming:nextIndex<0?null:this.shapeAt(nextIndex),
      actionable:this.stage==='aim' && this.current.id===id && this.stoppedAt===undefined &&
        this.clock(now)<this.startsAt+aimMs};
  }
  dispose(){this.world.dispose();}
}

export const tower:Game={
  id:'tower-drop',namespace:'tower',min:2,max:8,defaults,settings,available:()=>true,
  expireSeats:true,engineError:'tower.engineFail',
  createLobby:()=>new TowerLobby(),
  createMatch(players,config,_locale,now,lobby){
    if(!(lobby instanceof TowerLobby) || !lobby.ready)throw Error('Tower lobby is not ready');
    return new TowerMatch(players,settings.parse(config),now,lobby);
  }
};
