import {Session} from './race.js';
import {Simulation} from './simulation.js';
import {Circuit,Sprint,FreeRoam} from './events.js';
import {bodyNames,tyreNames,equipment,stock} from './equipment.js';
import {buildStraight} from './road.js';
import {dt} from './vehicle.js';
import {wrap} from './track.js';

const controls=[['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'],['KeyA','KeyD','KeyW','KeyS']];
const cycle=(options,name,dir)=>options[wrap(options.indexOf(name)+dir,options.length)];

export class LocalRace extends Session {
  localEvent=true;
  phase='garage';
  seats=[{build:stock,auto:true},{build:stock,auto:false}];
  count=1;
  editor=0;
  clock=0;
  runoff=0;

  constructor(engine,mode,width,road) {
    super(width);
    this.mode=mode;
    this.sim=new Simulation(engine,false,this.straight?buildStraight():road);
  }
  get straight() {return this.mode==='sprint';}
  get panes() {return this.phase==='garage'?1:this.count;}
  get views() {return this.follow.map(id=>this.racers[id]);}
  get lights() {
    if(this.phase!=='drive'||this.roam)return '';
    return this.countdown?Math.ceil(this.countdown*dt):this.clock<.8?'go':'';
  }
  get remaining() {
    return this.straight || this.event.grace===null?null:Math.ceil(this.event.grace-this.clock);
  }
  get rows() {
    if(this.phase==='garage'){
      const {build,auto}=this.seats[this.editor];
      return [
        ...(this.editor?[]:[['players',String(this.count)]]),
        ['body',{key:build.body}],['tires',{key:build.tyre}],
        ['throttle',{key:auto?'auto':'manual'}],['ready','>'],
        [this.editor?'previous':'exitRace','>']
      ];
    }
    return [
      ...(this.phase==='menu'?[['resume','>']]:[]),
      [this.straight?'retryRun':'rematch','>'],
      ...(this.phase==='results' && this.straight && this.count===2?[['swap','>']]:[]),
      ['changeKart','>'],[this.phase==='results'?'leave':'exitRace','>']
    ];
  }
  enter(phase) {
    this.phase=phase;
    this.selection=0;
    this.last=undefined;
    this.release();
  }
  start() {
    this.enter('drive');
    const Event=this.straight?Sprint:this.roam?FreeRoam:Circuit;
    this.event=new Event(this.sim,this.seats.slice(0,this.count));
    this.racers=this.sim.frame(0);
    this.follow=this.event.seats.map((_,id)=>id);
    this.clock=this.ticks=this.debt=this.runoff=0;
    this.countdown=this.roam?0:3/dt;
  }
  choose(index,dir=0) {
    this.selection=index;
    const [key,value]=this.rows[index],seat=this.seats[this.editor];
    if(dir && value==='>')return;
    const {body,tyre}=seat.build;
    switch(key){
      case 'players': this.count=3-this.count;break;
      case 'body': seat.build=equipment(cycle(bodyNames,body,dir||1),tyre);break;
      case 'tires': seat.build=equipment(body,cycle(tyreNames,tyre,dir||1));break;
      case 'throttle': seat.auto=!seat.auto;break;
      case 'ready':
        if(this.editor+1===this.count)this.start();
        else {this.editor++;this.selection=0;}
        break;
      case 'swap': {
        const [a,b]=this.seats;
        [a.build,b.build]=[b.build,a.build];
        this.start();
        break;
      }
      case 'rematch': case 'retryRun': this.start();break;
      case 'resume': this.enter('drive');break;
      case 'previous': case 'changeKart':
        this.editor=0;
        this.runoff=0;
        this.sim.dispose();
        this.enter('garage');
        break;
      case 'leave': case 'exitRace': return 'reference';
    }
  }
  interrupt() {
    this.release();
    this.last=undefined;
    if(this.phase==='drive')this.enter('menu');
  }
  press(key) {
    if(this.phase!=='drive'){
      if(key==='Escape') {
        if(this.phase==='menu')return this.enter('drive');
        return this.choose(this.rows.length-1);
      }
      if(key==='Enter')return this.choose(this.selection);
      const direction=Math.max(controls[0].indexOf(key),controls[1].indexOf(key));
      if(this.phase==='results' && direction>=0)
        this.selection=wrap(this.selection+(direction%2?1:-1),this.rows.length);
      else if(direction>=2)this.selection=wrap(this.selection+(direction===2?-1:1),this.rows.length);
      else if(direction>=0)return this.choose(this.selection,direction===0?-1:1);
      return;
    }
    if(key==='Enter' && this.remaining!==null)return this.enter('results');
    if(key==='Enter' || key==='Escape')return this.interrupt();
    if(key==='KeyR' && this.straight)return this.start();
    const id=controls.findIndex(keys=>keys.includes(key));
    if(id<0 || id>=this.count)return;
    const row=this.event.rows[id];
    if(row.time!==null || row.dnf){
      const direction=controls[id].indexOf(key);
      if(!this.straight && direction<2)
        this.follow[id]=cycle(this.event.order.slice(this.event.finished.length),this.follow[id],direction?1:-1);
      return;
    }
    this.sim.press(key,this.count);
    this.keys.add(key);
  }
  tick() {
    if(this.phase==='results'){
      if(this.runoff>0){
        this.event.step(this.keys,this.ticks++*dt);
        this.runoff--;
      }
      return;
    }
    if(this.countdown){this.countdown--;return;}
    const done=this.event.step(this.keys,this.clock);
    this.clock=++this.ticks*dt;
    for(let id=0;id<this.count;id++){
      if(this.sim.current[id].recovery===2)for(const key of controls[id])this.release(key);
      if(!this.straight && !done && !this.sim.current[this.follow[id]].active)
        this.follow[id]=this.event.order[this.event.finished.length];
    }
    if(done) {
      this.enter('results');
      if(this.straight && this.event.rows.some(r=>r.time!==null))this.runoff=4/dt;
    }
  }
  advance(now) {
    if(this.phase!=='drive' && !this.runoff)return;
    const ms=now-(this.last??now);
    this.last=now;
    if(ms>0)this.integrate(ms,()=>this.tick());
  }
}
