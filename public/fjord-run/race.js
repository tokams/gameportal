import {course, total, line, deltaAngle, clamp, wrap} from './track.js';

const {sin, cos} = Math;
const widths = [320,480,640,960,1280];
const step = 1/60;
export const warmup = 4, sample = 30, pass = warmup + sample;

function summarize(intervals,steps,dropped) {
  const sorted = intervals.sort((a,b)=>a-b);
  const n = sorted.length;
  return {
    fps: 1000*n / sorted.reduce((sum,ms)=>sum+ms,0),
    p95: sorted[Math.ceil(.95*n)-1],
    slow: 100*sorted.filter(ms=>ms>40).length/n,
    step:steps.sort((a,b)=>a-b)[Math.ceil(.95*steps.length)-1],
    dropped,
  };
}

export class Session {
  selection = 0;
  quality = 1;
  keys = new Set();

  constructor(width) {
    if(widths.includes(width)) this.quality=widths.indexOf(width);
  }

  get width() { return widths[this.quality]; }
  get height() { return this.width*9/16; }
  get resolution() { return this.width+'X'+this.height; }
  get view() { return this.panes===1 ? 'single' : 'split'; }

  release(key) {
    if (key===undefined) this.keys.clear();
    else this.keys.delete(key);
  }

  integrate(ms,tick) {
    this.frameSeconds=ms/1000;
    this.debt += Math.min(ms,250)/1000;
    // A callback on a tick boundary can arrive a fraction of a nanosecond short.
    while (this.debt+1e-10>=step) {
      tick();
      this.debt=Math.max(0,this.debt-step);
    }
    if(this.sim) this.racers=this.sim.frame(this.debt/step);
  }
}

// A benchmark owns both passes. Neither input nor the free-drive camera setting
// can change the grid, driver decisions or resolution during a comparison.
export class Race extends Session {
  phase = 'drive';
  cameras = 1;
  report = [];

  constructor(simulation,width) {
    super(width);
    this.sim=simulation;
    this.reset();
  }

  get panes() { return this.phase==='benchmark' ? this.report.length+1 : this.cameras; }
  get mode() { return !this.sim?'reference':this.sim.practice?'playground':'physics'; }
  get rows() {
    return [
      ['compare', 2*pass+' s'],
      ['camera', {key:this.view}],
      ['resolution', this.resolution],
      ...(this.sim ? [] : [['drive', {key:this.racers[0].auto ? 'auto' : 'manual'}]]),
      ['playground','>'],
      [this.sim?'reference':'physics','>'],
      ['quick','>'],['sprint','>'],['worlds','>'],
      ['resume', '>'],
    ];
  }

  reset(stationary=false) {
    this.keys.clear();
    this.racers = this.sim ? this.sim.reset(stationary,this.panes) : grid();
    this.last = undefined;
    this.clock = this.debt = this.elapsed = 0;
    this.fps = this.frames = this.windowMs = 0;
    this.warmupMs = this.sampleMs = 0;
    this.intervals = [];
    this.steps = [];
    this.dropped = 0;
  }

  openMenu() {
    if (this.phase==='benchmark') this.reset();
    this.keys.clear();
    this.report = [];
    this.phase = 'menu';
    this.selection = 0;
    this.last = undefined;
  }

  interrupt() {
    this.release();
    this.last = undefined;
    if (this.phase==='benchmark') this.openMenu();
  }

  choose(row,dir=1) {
    if (this.phase!=='menu') return;
    this.selection = row;
    const [id]=this.rows[row];
    switch (id) {
      case 'compare':
        this.phase = 'benchmark';
        this.reset();
        break;
      case 'camera': this.cameras = 3-this.cameras; break;
      case 'resolution': this.quality = wrap(this.quality+dir,widths.length); break;
      case 'drive': this.racers[0].auto = !this.racers[0].auto; break;
      case 'resume': this.phase = 'drive'; break;
      default: return id;
    }
  }

  press(key) {
    if (this.phase==='menu') {
      if (key==='Escape') this.phase = 'drive';
      if (key==='Enter') return this.choose(this.selection);
      if (key==='ArrowUp' || key==='ArrowDown')
        this.selection = wrap(this.selection+(key==='ArrowUp' ? -1 : 1),this.rows.length);
      if ((key==='ArrowLeft' || key==='ArrowRight') && ['camera','resolution','drive'].includes(this.rows[this.selection][0]))
        this.choose(this.selection,key==='ArrowLeft' ? -1 : 1);
      return;
    }
    if (key==='Enter' || key==='Escape') return this.openMenu();
    if (this.phase!=='drive') return;
    if (key==='Digit1' || key==='Digit2') this.cameras = Number(key.slice(-1));
    if (this.sim) return;
    if (key.startsWith('Arrow')) this.racers[0].auto = false;
    if (this.panes===2 && ['KeyW','KeyA','KeyS','KeyD'].includes(key)) this.racers[1].auto = false;
    this.keys.add(key);
  }

  advance(now) {
    if (this.phase==='menu' || this.phase==='report') return;
    const ms = now-(this.last ?? now);
    this.last = now;
    if (ms<=0) return;
    this.frames++;
    this.windowMs += ms;
    if (this.windowMs>=650) {
      this.fps = Math.round(this.frames*1000/this.windowMs);
      this.frames = this.windowMs = 0;
    }
    // Bound physics work after a stall, but measure the full callback interval.
    const measuring=this.phase==='benchmark' && this.warmupMs>=warmup*1000;
    if (measuring) this.dropped+=Math.max(0,ms-250);
    this.integrate(ms,()=>{
      const start=measuring?performance.now():0;
      this.clock += step;
      if(this.sim) this.sim.step(this.keys,this.panes);
      else drive(this,step);
      if(measuring) this.steps.push(performance.now()-start);
    });
    if(!this.sim) locate(this.racers);
    if (this.phase==='drive') {
      if (!this.sim && this.racers[0].s>=total*3) this.reset();
      return;
    }
    // Start sampling at the first callback after warmup. Count only complete
    // intervals and give each view the full measurement window.
    if (this.warmupMs<warmup*1000) {
      this.warmupMs += ms;
      this.elapsed = Math.min(warmup,this.warmupMs/1000);
      return;
    }
    this.intervals.push(ms);
    this.sampleMs += ms;
    this.elapsed = warmup+this.sampleMs/1000;
    if (this.sampleMs>=sample*1000) {
      this.report.push(summarize(this.intervals,this.steps,this.dropped));
      if (this.report.length===2) this.phase = 'report';
      this.reset();
    }
  }
}

export const startingGrid=[[5,0],[24,-2.3],[34,.3],[15,2.55],[0,-3.9],[-12,1.9],[-18,-3],[-24,2.8]];
function grid(){
 const racers=startingGrid.map(([s,x],i)=>({
  id:i,s,x,v:19,vx:0,boost:0,charge:1,auto:true,pos:null
 }));
 locate(racers);
 return racers;
}
function locate(racers){
 for(const a of racers){
  a.pos=line(a.s,a.x);
  a.yaw=a.pos.rot+Math.atan(a.vx/Math.max(12,a.v))*.74;
  a.rank=1;
  for(const b of racers)if(b.s>a.s)a.rank++;
 }
}
function drive({racers,keys,panes,clock},dt){
 for(const a of racers){
  const i=a.id;
  const key=(code,wasd)=>keys.has(i?wasd:code);
  const right=key('ArrowRight','KeyD'),left=key('ArrowLeft','KeyA'),braking=key('ArrowDown','KeyS');
  const ai=a.auto||i>=panes;
  const bend=deltaAngle(line(a.s+13).rot,line(a.s).rot);
  const desired=clamp(1.6*sin(a.s*.043+3.7*i)+1.36*cos(1.4*i+clock*.67)+1.1*bend,-3.7,3.7);
  const target=ai?clamp((desired-a.x)*2.5,-5.5,5.5):7.4*(Number(right)-Number(left))-bend*4;
  let speed=ai?19.4+sin(clock*.34+i*2.5)*1.4+.6*cos(i*2.8)-2.85*Math.abs(bend):braking?6:21.8-3*Math.abs(bend);
  if(!ai&&key('ArrowUp','KeyW')&&a.charge>=1){a.boost=1.05;a.charge=0;}
  if(a.boost>0)speed+=9;
  a.charge=Math.min(1,a.charge+dt*.14);
  a.boost=Math.max(0,a.boost-dt);
  a.v+=(speed-a.v)*dt*2.5;
  a.vx+=(target-a.vx)*dt*7.5;
  a.x+=a.vx*dt;
  if(Math.abs(a.x)>5.55){a.v*=.76;a.x=Math.sign(a.x)*5.44;a.vx=-Math.sign(a.x)*2.65;}
  const last=a.s;
  a.s+=Math.max(1,a.v)*dt;
  for(const [s,x] of course.pads)if(wrap(s-last,total)<a.s-last&&Math.abs(a.x-x)<1.96)a.boost=.82;
 }
 // Resolve overtakes side-to-side. This test does not predict online collisions.
 for(let i=0;i<racers.length;i++)for(let j=0;j<i;j++){
  const a=racers[i],b=racers[j], ds=wrap(a.s-b.s+total*.5,total)-total*.5;
  if(Math.abs(ds)>2.18||Math.abs(a.x-b.x)>2.09)continue;
  const dx=a.x-b.x,k=(2.09-Math.abs(dx))*.5*Math.sign(dx||1);
  a.x=clamp(a.x+k,-5.55,5.55); b.x=clamp(b.x-k,-5.55,5.55);
  if(Math.abs(a.x-b.x)<1.96){
   const back=ds<0?a:b,front=ds<0?b:a;back.s-=2.18-Math.abs(ds);back.v*=.99;front.v+=.01;
  }
 }
}
