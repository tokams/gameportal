import {wrap,clamp,deltaAngle} from './track.js';
import {lineAt,nearRoad,surface,waterLevel,ground,elevation} from './world.js';
import {materials} from './materials.js';

function onRoad(world,road,s,lane=0,reverse=false) {
  const p=lineAt(road.points,s,reverse?-lane:lane);
  if(reverse) {p.rot+=Math.PI;p.slope*=-1;}
  const deck=road.bridge && s>=road.bridge[0]*road.length && s<=road.bridge[1]*road.length;
  if(!deck)p.y=elevation(world,p.x,p.z);
  return p;
}

// The grid is 44 m into the first road so that even the last row clears the junction.
export function itinerary(world,route) {
  const {loop,length,edges,offset}=route;
  function line(s,lane=0) {
    const raw=loop?wrap(s+offset,length):clamp(s+offset,0,length+offset);
    const edge=edges.findLast(e=>raw>=e.start),road=world.roads[edge.i];
    const t=edge.reverse?road.length-raw+edge.start:raw-edge.start;
    return {...onRoad(world,road,t,lane,edge.reverse),surface:surface(road,t),width:road.width};
  }
  const checkpoints=[],turns=[];
  for(const [i,edge] of edges.entries()) {
    const start=edge.start-offset,road=world.roads[edge.i];
    const first=i?start+37:0,end=start+road.length-36;
    if(i)checkpoints.push(first);
    const intervals=Math.ceil((end-first)/130);
    for(let k=1;k<=intervals;k++)checkpoints.push(first+(end-first)*k/intervals);
    if(loop || i)turns.push(i?start:length-offset);
  }
  checkpoints.push(length);
  const used=new Set(edges.map(edge=>edge.i));
  const nodes=new Set(edges.flatMap(({i})=>[world.roads[i].from,world.roads[i].to]));
  const barriers=[];
  for(const [i,road] of world.roads.entries())if(!used.has(i)) {
    for(const [node,s] of [[road.from,32],[road.to,road.length-32]])if(nodes.has(node)) {
      const ends=[-1,1].map(side=>onRoad(world,road,s,side*road.width/2));
      const [a,b]=ends.map(p=>[p.x,p.y-.1,p.z]);
      const [d,c]=ends.map(p=>[p.x,p.y+1.1,p.z]);
      barriers.push([a,b,c,d]);
    }
  }
  const gates=checkpoints.map(s=>({...line(s),s}));
  // Cache a speed envelope rather than looking ahead through the graph for every kart and tick.
  const stride=4,limits=[];
  for(let s=0;s<length;s+=stride) {
    let goal=29;
    for(let d=0;d<=88;d+=4) {
      const a=line(s+d),b=line(s+d+12);
      const curve=Math.abs(deltaAngle(b.rot,a.rot));
      const grip=materials[a.surface].lateral;
      const safe=Math.min((21+8*grip)**2,12*9*grip/Math.max(.005,curve));
      goal=Math.min(goal,Math.sqrt(safe+Math.max(0,d-4)*8*grip));
    }
    limits.push(goal);
  }
  return {...route,line,turns,gates,barriers,
    speed:s=>limits[Math.floor((loop?wrap(s,length):clamp(s,0,length-.001))/stride)]};
}

class RouteProgress {
  next=-1;
  laps=0;
  constructor(world,course,pose,station) {
    this.world=world;
    this.course=course;
    this.previous=pose;
    this.station=this.distance=station;
    this.safe=-21;
  }
  recovery(vacant) {
    for(let extra=0;extra<=16;extra+=4)for(const lane of [0,3.8,-3.8]) {
      const p=this.course.line(this.safe+extra,lane);
      if(vacant(p))return p;
    }
    throw Error('No clear recovery lane');
  }
  relocate(pos) {this.previous=pos;}
  update(pos) {
    const {course,previous}=this,{loop,length,gates}=course;
    const gate=this.next<0?course.line(0):gates[this.next];
    const x=Math.sin(gate.rot),z=-Math.cos(gate.rot);
    const dot=p=>(p.x-gate.x)*x+(p.z-gate.z)*z;
    const a=dot(previous),b=dot(pos);
    let crossing;
    if(a<0 && b>=0 && b-a<3 && Math.abs(pos.y-gate.y)<2.5 &&
        Math.abs((pos.x-gate.x)*z-(pos.z-gate.z)*x)<gate.width/2+1) {
      const start=this.next<0;
      this.safe=start?0:gate.s;
      const finish=++this.next===gates.length;
      if(finish) {this.laps++;this.next=0;this.safe=0;}
      crossing={start,target:start||finish?0:gate.s,fraction:-a/(b-a)};
    }
    this.previous=pos;
    const hit=nearRoad(this.world,pos.x,pos.z);
    let lane=0;
    if(hit) {
      const edge=course.edges.find(e=>this.world.roads[e.i]===hit.road);
      if(edge) {
        let s=edge.start+(edge.reverse?hit.road.length-hit.s:hit.s)-course.offset;
        if(loop && s<0 && this.next>=0 && this.safe>length/2)s+=length;
        this.station=s;
        lane=edge.reverse?-hit.lane:hit.lane;
      }
    }
    const to=this.next<0?0:gates[this.next].s;
    this.distance=this.laps*length+clamp(this.station,this.safe,to);
    return {s:this.station,x:lane,crossing};
  }
}

class Roaming {
  laps=0;
  constructor(world,pose) {
    this.world=world;
    this.safe=pose;
  }
  update(pos) {
    const hit=nearRoad(this.world,pos.x,pos.z);
    if(hit && hit.d2<9 && Math.abs(hit.y-pos.y)<.6)
      this.safe=onRoad(this.world,hit.road,hit.s);
    return {s:hit?.s??0,x:hit?.lane??0};
  }
  recovery(vacant) {
    const {road,s}=nearRoad(this.world,this.safe.x,this.safe.z);
    for(let back=-4;back<28;back+=4)for(const lane of [0,-3.8,3.8]) {
      const p=onRoad(this.world,road,clamp(s-back,0,road.length),lane);
      if(vacant(p))return p;
    }
    throw Error('No clear recovery lane');
  }
  relocate() {}
}

export function islandRoad(world,route) {
  const course=route?itinerary(world,route):null;
  const spawnAt=course?course.line:id=>{
    const p=world.spawns[id%world.spawns.length];
    const offset=Math.floor(id/world.spawns.length)*5*(p.reverse?1:-1);
    return onRoad(world,world.roads.find(r=>r.id===p.road),p.station-offset,p.lane,p.reverse);
  };
  return {terrain:world,course,spawnAt,surfaces:world.surfaces,
    materialAt:(x,z)=>ground(world,x,z),
    navigation:(pose,{station})=>course?new RouteProgress(world,course,pose,station):new Roaming(world,pose),
    unsafe:({x,y,z})=>x<0 || x>=world.size || z<0 || z>=world.size || y<waterLevel(world,x,z)-1.2};
}

export function islandPilot(car,field,course,pace=1) {
  const speed=Math.max(0,car.speed),s=car.station;
  const turn=course.turns.find(t=>Math.abs(t-s)<35);
  const lane=(car.id%2?1:-1)*(turn===undefined?2.15:1.5);
  let goal=Math.min(car.build.target,course.speed(s))*pace*(1-.015*(car.id%4));
  const range=clamp(4+.34*speed,6,14);
  // Aim through the exit of a hairpin. A lateral offset on its first metre can lie
  // behind the kart on the wrong side of the corner and reverse the steering.
  const entering=turn!==undefined && turn-s<=range+3 && s<=turn+2;
  const target=entering?course.line(turn+13):course.line(s+range,lane);
  let error=deltaAngle(Math.atan2(target.x-car.pos.x,car.pos.z-target.z),car.yaw);
  if(entering) {
    const bend=deltaAngle(target.rot,course.line(turn-10).rot);
    if(Math.abs(bend)>1.5) {
      if(Math.sign(error)!==Math.sign(bend) && Math.abs(error)>2)error=bend;
      goal=Math.min(goal,5);
    }
  }
  if(Math.abs(error)>.65)goal=Math.min(goal,6);
  for(const other of field)if(other.active && other.id!==car.id && Math.abs(car.x-other.x)<2.5) {
    const gap=other.s-car.s;
    if(gap>0 && gap<12 && Math.hypot(other.pos.x-car.pos.x,other.pos.z-car.pos.z)<12)
      goal=Math.min(goal,Math.max(0,other.speed+1.5*(gap-4)));
  }
  return {steer:clamp(error*3.6-.14*car.yawRate,-1,1),
    throttle:clamp(Math.min(.72,.1*goal)+(goal-speed)*.72,0,1),brake:speed>goal+.75};
}
