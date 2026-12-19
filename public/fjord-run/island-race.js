import {LocalRace} from './local-race.js';
import {islandRoad} from './navigation.js';
import {wrap} from './track.js';
import {cellAt} from './world.js';

export class IslandRace extends LocalRace {
  diagnostics=false;
  samples=[];
  steps=[];
  constructor(engine,width,world,catalog,mode) {
    super(engine,mode,width,islandRoad(world));
    this.island=world;
    this.catalog=catalog;
    this.worldIndex=catalog.findIndex(entry=>entry.id===world.id);
    this.routes=['roam',...world.routes.map(route=>route.key)];
    if(mode==='worlds')this.enter('routes');
    else this.select(this.routes.indexOf(mode));
  }
  get roam(){return this.mode==='roam';}
  get preview(){return this.island.routes[this.selection-1];}
  get rows() {
    if(this.phase==='routes')return [...this.routes,'exitRace'].map(key=>[key,'>']);
    const rows=super.rows;
    if(this.phase==='menu') {
      if(this.roam)rows[1]=['driveAgain','>'];
      rows.splice(1,0,['recoverOne','>'],...(this.count===2?[['recoverTwo','>']]:[]),
        ['diagnostics',{key:this.diagnostics?'on':'off'}]);
    }
    if(this.phase!=='garage'||!this.editor)rows[rows.length-1]=['routes','>'];
    return rows;
  }
  select(index) {
    const mode=this.routes[index];
    if(!mode)throw Error('Unknown event');
    this.mode=mode;
    this.editor=0;
    this.sim.road=islandRoad(this.island,this.island.routes[index-1]);
    this.enter('garage');
  }
  choose(index,dir=0) {
    const [key,value]=this.rows[index];
    if(this.phase!=='routes' && dir && value==='>')return;
    if(this.phase==='routes') {
      if(dir) {
        if(this.catalog.length>1)return {world:this.catalog[wrap(this.worldIndex+dir,this.catalog.length)].id};
        return;
      }
      if(key==='exitRace')return 'reference';
      return this.select(index);
    }
    if(key==='routes') {
      this.sim.dispose();
      this.enter('routes');
      this.selection=this.routes.indexOf(this.mode);
      this.mode='worlds';
      return;
    }
    if(key==='driveAgain')return this.start();
    if(key==='diagnostics') {
      this.diagnostics=!this.diagnostics;
      return;
    }
    if(key==='recoverOne'||key==='recoverTwo') {
      this.recover(key==='recoverOne'?0:1);
      this.enter('drive');
      return;
    }
    return super.choose(index,dir);
  }
  recover(id) {
    if(id<this.count && this.sim.current[id].active)this.sim.driveState[id].reset=true;
  }
  press(key) {
    if(this.phase==='drive') {
      if(key==='KeyR'||key==='KeyF')return this.recover(key==='KeyR'?0:1);
      if(key==='KeyC'){this.diagnostics=!this.diagnostics;return;}
    }
    return super.press(key);
  }
  tick() {
    const start=performance.now();
    super.tick();
    this.steps.push(performance.now()-start);
  }
  advance(now) {
    if(this.phase==='drive' && this.last!==undefined)this.samples.push(now-this.last);
    super.advance(now);
  }
  measure(stats) {
    this.loadMs=(this.loadMs??0)+stats.loadMs;
    this.uploads=(this.uploads??0)+stats.uploads;
    const ms=this.samples.reduce((sum,t)=>sum+t,0);
    if(ms<1000 && this.metrics)return;
    const p95=values=>values.sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1]??0;
    this.metrics={...stats,loadMs:this.loadMs,uploads:this.uploads,fps:ms?1000*this.samples.length/ms:0,frame:p95(this.samples),step:p95(this.steps)};
    this.loadMs=this.uploads=0;
    this.samples.length=this.steps.length=0;
  }
  location(car) {
    const p=car.pos;
    const node=this.island.junctions.find(n=>Math.hypot(n.x-p.x,n.z-p.z)<60);
    return node?.key??this.island.biomes[this.island.regions[cellAt(this.island,p.x,p.z)]].key;
  }
}
