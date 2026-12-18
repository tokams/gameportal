import {clamp,deltaAngle,line} from './track.js';
import {Progress,buildRoad} from './road.js';
import {createVehicles,dt} from './vehicle.js';
import {presets} from './tune.js';
import {startingGrid} from './race.js';

const mix=(a,b,k)=>a+(b-a)*k;
function interpolate(a,b,k) {
  const p=a.pos,r=b.pos;
  const pos={x:mix(p.x,r.x,k),y:mix(p.y,r.y,k),z:mix(p.z,r.z,k)};
  // Shortest-arc normalized quaternion interpolation.
  const u=a.q,v=b.q;
  const sign=u.x*v.x+u.y*v.y+u.z*v.z+u.w*v.w<0?-1:1;
  const x=mix(u.x,sign*v.x,k),y=mix(u.y,sign*v.y,k),z=mix(u.z,sign*v.z,k),w=mix(u.w,sign*v.w,k);
  const n=Math.hypot(x,y,z,w);
  return {...b,pos,q:{x:x/n,y:y/n,z:z/n,w:w/n},
    heading:a.heading+deltaAngle(b.heading,a.heading)*k,
    compression:b.compression.map((value,i)=>mix(a.compression[i],value,k))};
}

function computer(car,practice) {
  const s=car.station;
  const lane=practice?2:[0,-2.5,.5,2.5,-3,1.6,-2.7,2.7][car.id];
  const target=line(s+10,lane);
  const error=deltaAngle(Math.atan2(target.x-car.pos.x,car.pos.z-target.z),car.yaw);
  const turn=Math.abs(deltaAngle(line(s+19).rot,line(s+3).rot));
  const goal=practice?7:19-.2*(car.id%3)-6*Math.min(1,turn);
  return {steer:clamp(error*3.5-.12*car.yawRate,-1,1),
    throttle:clamp(.52+(goal-car.speed)*.6,0,1),brake:car.speed>goal+1.7};
}

export class Simulation {
  constructor(engine,practice) {
    this.engine=engine;
    this.version=engine.version();
    this.practice=practice;
    this.road=buildRoad(practice);
    this.tune=presets.B;
    this.auto=true;
  }
  reset(stationary=false,panes=1) {
    this.dispose();
    const grid=this.practice ? [[0,0],[stationary || panes===2?0:60,2.8]] : startingGrid;
    const spawns=grid.map(([s,x],id)=>({...line(s,x),speed:this.practice?(stationary?0:id && panes===1?7:16):19}));
    this.progress=grid.map(([s,x])=>new Progress(s,x));
    this.driveState=grid.map(()=>({reverse:false,hold:0}));
    this.world=createVehicles(this.engine,this.road,this.tune,spawns);
    this.current=this.world.read().map((body,id)=>({...body,id,station:grid[id][0],s:grid[id][0],
      x:grid[id][1],laps:0,heading:body.yaw,auto:!this.practice || id>0}));
    this.previous=this.current;
    this.rank();
    return this.frame(0);
  }
  press(key,panes) {
    const id=key==='ArrowDown'?0:key==='KeyS'&&panes===2?1:-1;
    if(id!==-1) this.driveState[id].reverse=Math.abs(this.current[id].speed)<.35;
  }
  input(id,keys) {
    const car=this.current[id],state=this.driveState[id];
    const down=keys.has(id?'KeyS':'ArrowDown');
    const gas=keys.has(id?'KeyW':'ArrowUp');
    if(!down) state.reverse=false;
    if(down && !state.reverse && Math.abs(car.speed)<.35) state.hold=.65;
    else state.hold=Math.max(0,state.hold-dt);
    const brake=down && !state.reverse;
    return {steer:Number(keys.has(id?'KeyD':'ArrowRight'))-Number(keys.has(id?'KeyA':'ArrowLeft')),
      throttle:Number(!down && (gas || (!id && this.auto && !state.hold))),
      brake:brake || (!down && !gas && state.hold>0),reverse:state.reverse};
  }
  step(keys,panes) {
    const inputs=this.current.map((car,id)=>this.practice && id<panes ? this.input(id,keys) : computer(car,this.practice));
    const bodies=this.world.step(inputs);
    this.previous=this.current.slice();
    this.current=bodies.map((body,id)=>{
      const progress=this.progress[id],prior=this.previous[id];
      let route=progress.update(body.pos);
      const fallen=route.height< -3;
      if(fallen) {
        const {station,pose}=progress.safe;
        const occupied=bodies.some((b,i)=>i!==id && Math.hypot(b.pos.x-pose.x,b.pos.z-pose.z)<3.3);
        body=this.world.recover(id,occupied?line(station,-4):pose);
        bodies[id]=body;
        progress.station=station;
        route=progress.update(body.pos);
        this.driveState[id]={reverse:false,hold:0};
      }
      const {x,z}=body.velocity;
      const speed=Math.hypot(x,z);
      // Stay behind a stationary chassis. Blend toward travel while sliding,
      // and track the reverse direction without mirroring the steering.
      const travel=Math.atan2(x,-z);
      const target=speed<.4?prior.heading:body.speed< -1?travel:body.yaw+.24*deltaAngle(travel,body.yaw);
      const heading=fallen?body.yaw:prior.heading+clamp(deltaAngle(target,prior.heading)*.15,-.075,.075);
      const car={...body,id,heading,x:route.x,s:progress.distance,station:route.s,laps:progress.laps,
        recovery:fallen?2:Math.max(0,(prior.recovery??0)-dt),
        auto:!this.practice || id>=panes};
      if(fallen) this.previous[id]=car;
      return car;
    });
    this.rank();
  }
  rank() {
    for(const car of this.current) car.rank=1+this.current.filter(b=>b.s>car.s).length;
  }
  frame(alpha) {
    return this.current.map((car,i)=>interpolate(this.previous[i],car,alpha));
  }
  dispose() {
    this.world?.dispose();
    this.world=null;
  }
}
