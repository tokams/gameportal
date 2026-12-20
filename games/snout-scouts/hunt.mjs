import {readFileSync} from 'node:fs';
import R from '@dimforge/rapier3d-compat';
import {deal} from './houses/sunpatch/deal.mjs';

const read=file=>JSON.parse(readFileSync(new URL('./houses/sunpatch/'+file,import.meta.url),'utf8'));
export const home=read('sunpatch.json');
const model=read('Sunpatch-Colliders.json');
if(home.id!==model.house||home.revision!==model.revision)throw Error('Inconsistent house revision');
const vec=(x,y,z)=>({x,y,z}),identity={x:0,y:0,z:0,w:1};
const clamp=(x,max)=>Math.max(-max,Math.min(max,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const roomAt=p=>home.rooms.find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.z&&p.z<r.z+r.d)?.id;
const flags=R.QueryFilterFlags.EXCLUDE_SENSORS|R.QueryFilterFlags.EXCLUDE_KINEMATIC;
const flicks={'dining-4':[2.6,0],'hall-4':[2.3,-.85],'lounge-4':[0,-2.6],'bedroom-4':[0,-2.6]};
// Pitch is shared by the rendered view and authoritative interaction cone.
// Score only things ahead. Furniture competes by its nearest edge, not its centre.
function elevation(d,toys,props){
  const p=d.body.translation(),sx=Math.sin(d.yaw),cz=Math.cos(d.yaw);
  let pitch=-.09+clamp(d.vy*.043,.16),best=0;
  function consider(x,y,z,priority){
    const dx=x-p.x,dz=z-p.z,forward=dx*sx-dz*cz;
    if(forward<=0||forward>1.75)return;
    const side=Math.abs(dx*cz+dz*sx);
    if(side>.1+forward*.48)return;
    const score=priority*(1.85-forward)/(1+side*6);
    if(score<=best)return;
    best=score;
    pitch=clamp(Math.atan2(y-p.y-.12,Math.hypot(dx,dz)),1.15);
  }
  for(const f of home.furniture){
    const rise=f.h-p.y+.28;
    if(rise<.09||rise>.62)continue;
    const x=Math.max(f.x,Math.min(f.x+f.w,p.x)),z=Math.max(f.z,Math.min(f.z+f.d,p.z));
    consider(x,f.h+.12,z,.65);
  }
  const target=d.queue[d.count]?.slotId;
  for(const s of home.slots){
    if(!toys.has(s.id)||Math.abs(s.y-p.y+.28)>.68)continue;
    consider(s.x,s.y+.08,s.z,s.id===target?4:1);
  }
  for(const prop of props){
    if(prop.removed)continue;
    const {x,y,z}=prop.body.translation();
    consider(x,y,z,prop.slot===target&&target?5:1.1);
  }
  return pitch;
}

const round=n=>Math.round(n*1000)/1000;
const xyz=p=>[round(p.x),round(p.y),round(p.z)];
const slotById=new Map(home.slots.map(s=>[s.id,s]));
const extras=[
  ['bowl',[.36,1.005,.39],[.115,.08,.115]],
  ['block',[8.8,.09,3.8],[.085,.085,.085]],
  ['carton',[13.8,.16,8.7],[.14,.155,.13]]
].map(([node,position,halfExtents])=>({node,position,body:'dynamic',colliders:[{halfExtents,center:[0,0,0]}]}));

// Door centres form a small visibility graph. Routes may cross more than one arch.
export function scent(p,slot){
  const room=roomAt(p);
  function walk(at,current,visited){
    if(current===slot.room)return distance(at,slot);
    let best=Infinity;
    for(const {a,b,x,z} of home.doors){
      const next=current===a?b:current===b?a:null;
      if(!next||visited.includes(next))continue;
      const point={x,z};
      best=Math.min(best,distance(at,point)+walk(point,next,[...visited,next]));
    }
    return best;
  }
  const metres=walk(p,room,[room])+Math.abs(p.y-.28-slot.y);
  return metres>6?'cold':metres>2||room!==slot.room?'warm':'hot';
}

export function result(mode,counts,goal,timeout){
  const best=Math.max(...counts);
  const complete=mode==='pack'?counts.every(n=>n===goal):best===goal;
  if(!complete&&!timeout)return null;
  const winners=mode==='versus'&&best?counts.flatMap((n,i)=>n===best?[i]:[]):[];
  return {complete,winners};
}

export class Hunt {
  tick=0;
  toys=new Map();
  props=[];
  claimed=[];
  events=[];
  serial=0;
  constructor(settings,count,seed){
    this.settings=settings;
    const queues=deal(home,seed);
    // Canonical slot order avoids exposing the private list order via object keys.
    const bySlot=new Map(queues.flat().map(t=>[t.slotId,t.itemId]));
    this.bindings=Object.fromEntries(home.slots.map(s=>[s.id,bySlot.get(s.id)]));
    const world=this.world=new R.World(vec(0,-14,0));
    world.timestep=1/60;
    for(const spec of [...model.bodies,...extras]){
      const moving=spec.body==='dynamic';
      const desc=moving?R.RigidBodyDesc.dynamic().setCcdEnabled(true):R.RigidBodyDesc.fixed();
      const position=spec.position;
      const body=world.createRigidBody(desc.setTranslation(...position));
      for(const {center,halfExtents} of spec.colliders){
        world.createCollider(R.ColliderDesc.cuboid(...halfExtents).setTranslation(...center).setSensor(spec.body==='sensor'),body);
      }
      if(spec.body==='sensor')this.toys.set(spec.slot,body);
      if(moving){
        const half=spec.visibilityBox?.halfExtents??spec.colliders[0].halfExtents;
        this.props.push({id:spec.node,slot:spec.slot,body,half,home:vec(...position),box:new R.Cuboid(...half),
          next:0,snap:0,blocked:0});
      }
    }
    this.dogs=queues.slice(0,count).map((row,i)=>{
      const {x,z,yaw}=home.spawns[i];
      const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x,.28,z));
      const collider=world.createCollider(R.ColliderDesc.capsule(.05,.22),body);
      const ctrl=world.createCharacterController(.01);
      ctrl.setSlideEnabled(true);
      ctrl.disableAutostep();
      ctrl.setNormalNudgeFactor(.001);
      ctrl.setApplyImpulsesToDynamicBodies(true);
      ctrl.setCharacterMass(1);
      return {body,collider,ctrl,yaw,pitch:-.09,vy:0,drive:0,turn:0,index:i,queue:row.slice(-settings.finds),
        count:0,since:0,sniff:0,bark:0,snap:0,ground:0,jump:-1,safe:vec(x,.28,z),speed:0};
    });
    world.step();
  }
  event(d,key){this.events.push({id:++this.serial,dog:d.index,key,tick:this.tick});}
  reset(){
    for(const d of this.dogs){d.drive=d.turn=0;d.input=undefined;d.jump=-1;d.recover=undefined;}
  }
  recover(d){
    const candidates=[d.safe,...home.spawns.map(s=>vec(s.x,.28,s.z))];
    const p=candidates.find(v=>!this.world.intersectionWithShape(v,identity,d.collider.shape,
      R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,d.collider));
    if(!p)return;
    d.body.setTranslation(p,true);
    d.vy=0;d.drive=d.turn=0;d.input=undefined;d.jump=-1;d.recover=undefined;d.snap++;
    this.event(d,'recover');
  }
  move(d,actions){
    const {body,ctrl,collider}=d;
    for(const a of actions){
      if(a.op==='input'){
        d.input=a.live?a:undefined;
        if(!a.live)d.recover=undefined;
      }else if(a.key==='jump')d.jump=this.tick+6;
      else if(a.key==='recover')d.recover??=this.tick;
      else if(a.key==='cancel')d.recover=undefined;
    }
    if(d.input&&this.tick-d.input.at>=21){d.input=undefined;d.recover=undefined;}
    if(d.recover!==undefined&&this.tick-d.recover>=60&&d.input)this.recover(d);
    // Acceleration and release use the same 60 Hz clock on every controller.
    const drive=d.input?.drive??0,turn=d.input?.turn??0;
    d.drive+=clamp(drive-d.drive,1/7);
    d.turn+=clamp(turn-d.turn,1/5);
    const yaw=d.yaw+d.turn*2.9/60;
    d.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    const speed=d.drive*3.4;
    const x=speed*Math.sin(d.yaw),z=-speed*Math.cos(d.yaw);
    if(d.jump>=this.tick&&this.tick-d.ground<=5){
      d.vy=4.2;d.jump=-1;d.ground=-100;
    }
    d.vy-=14/60;
    ctrl.computeColliderMovement(collider,vec(x/60,d.vy/60,z/60),flags);
    const m=ctrl.computedMovement(),p=body.translation();
    body.setNextKinematicTranslation(vec(p.x+m.x,p.y+m.y,p.z+m.z));
    d.speed=Math.hypot(m.x,m.z)*60;
    if(d.vy>0&&m.y<d.vy/60-.001){d.vy=0;this.event(d,'knock');}
    if(ctrl.computedGrounded()&&d.vy<0){
      if(d.vy<-2)this.event(d,'land');
      d.vy=0;d.ground=this.tick;
      if(Math.abs(p.y-.28)<.015)d.safe=p;
    }
  }
  sight(d,target,angle,own){
    const p=d.body.translation(),origin=vec(p.x,p.y+.12,p.z);
    const x=target.x-origin.x,y=target.y-origin.y,z=target.z-origin.z;
    const r=Math.hypot(x,y,z);
    if(r<.001||r>1.4)return false;
    const alignment=Math.cos(d.pitch)*(x*Math.sin(d.yaw)-z*Math.cos(d.yaw))+Math.sin(d.pitch)*y;
    if(alignment<r*Math.cos(angle*Math.PI/180))return false;
    const ray=new R.Ray(origin,vec(x/r,y/r,z/r));
    let end=r;
    if(own){
      end=own.box.castRay(ray,own.body.translation(),own.body.rotation(),r,true);
      if(end<0)return false;
    }
    if(end>.95)return false;
    if(this.world.castRay(ray,end,true,flags,undefined,undefined,own?.body))return false;
    for(const prop of this.props){
      if(prop===own||!prop.slot||prop.removed)continue;
      if(prop.box.castRay(ray,prop.body.translation(),prop.body.rotation(),end,true)>=0)return false;
    }
    return true;
  }
  eligible(d){
    const active=d.queue[d.count];
    if(!active)return false;
    const toy=this.toys.get(active.slotId),p=toy.translation();
    if(distance(d.body.translation(),p)>1.06)return false;
    for(const prop of this.props){
      if(prop.removed||!prop.slot)continue;
      const origin=prop.body.translation();
      if(prop.slot===active.slotId && distance(origin,prop.home)<.34 && Math.abs(origin.y-prop.home.y)<.27)return false;
      if(prop.box.containsPoint(origin,prop.body.rotation(),p))return false;
    }
    return [[0,0,0],[0,.075,0],[.08,0,0],[-.08,0,0],[0,0,.08],[0,0,-.08]].some(
      ([x,y,z])=>this.sight(d,vec(p.x+x,p.y+y,p.z+z),20));
  }
  nudge(d){
    const p=d.body.translation();
    const candidates=this.props.filter(o=>!o.removed&&distance(p,o.body.translation())<1.4)
      .sort((a,b)=>distance(p,a.body.translation())-distance(p,b.body.translation()));
    const prop=candidates.find(o=>this.sight(d,o.body.translation(),24,o));
    if(!prop||prop.next>this.tick)return;
    prop.next=this.tick+21;
    const {body,slot}=prop,m=body.mass();
    if(slot){
      body.applyImpulse(vec(0,3.2*m,0),true);
      prop.flick=this.tick+7;
    }else body.applyImpulse(vec(Math.sin(d.yaw)*m*3,m*1.6,-Math.cos(d.yaw)*m*3),true);
    this.event(d,'knock');
  }
  flick(prop){
    const {body,slot}=prop,p=body.translation(),m=body.mass();
    const [x,z]=flicks[slot]??[0,2.6];
    for(const sign of [1,-1]){
      const landing=vec(p.x+sign*x*.36,p.y,p.z+sign*z*.36);
      if(home.spawns.some(s=>distance(s,landing)<.52)||this.dogs.some(d=>distance(d.body.translation(),landing)<.5)
        ||this.world.intersectionWithShape(landing,identity,prop.box,flags,undefined,undefined,body))continue;
      body.applyImpulse(vec(sign*x*m,0,sign*z*m),true);
      break;
    }
  }
  checkProp(prop){
    const {body,half}=prop,p=body.translation();
    const invalid=!roomAt(p)||p.y<0||p.y>home.wallHeight;
    const blocked=invalid||home.doors.some(s=>distance(s,p)<.62)||
      home.slots.some(s=>this.toys.has(s.id)&&s.id!==prop.slot&&distance(s,p)<.31&&Math.abs(s.y+.11-p.y)<.32)||
      home.furniture.some(f=>f.h<.6&&f.w<1.1&&f.d<1.1&&distance(p,{x:f.x+f.w/2,z:f.z+f.d/2})<.38&&p.y>f.h&&p.y<f.h+.42
        &&home.slots.some(s=>s.route.includes(f.id)&&s.id!==prop.slot&&this.toys.has(s.id)));
    prop.blocked=blocked?prop.blocked+15:0;
    if(prop.blocked<120)return;
    prop.blocked=0;
    const spots=[];
    for(const r of home.rooms)for(let x=r.x+.6;x<r.x+r.w;x+=.65)for(let z=r.z+.6;z<r.z+r.d;z+=.65)
      spots.push(vec(x,half[1]+.01,z));
    const safe=spots.sort((a,b)=>distance(a,p)-distance(b,p)).find(at=>
      ![...home.spawns,...home.doors,...home.slots].some(s=>distance(at,s)<.85)&&
      !this.world.intersectionWithShape(at,identity,prop.box,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,body));
    if(!safe){this.world.removeRigidBody(body);prop.removed=true;return;}
    body.setTranslation(safe,true);body.setRotation(identity,true);
    body.setLinvel(vec(0,0,0),true);body.setAngvel(vec(0,0,0),true);
    prop.snap++;
  }
  interact(d,actions){
    for(const a of actions){
      const item=d.queue[d.count],p=d.body.translation();
      if(a.key==='sniff'&&item&&this.tick>=d.sniff){
        d.sniff=this.tick+180;
        d.hint={heat:scent(p,slotById.get(item.slotId)),room:this.tick-d.since>=1500?item.room:undefined};
        this.event(d,'sniff');
      }
      if(a.key==='bark'&&this.settings.mode==='pack'&&this.tick>=d.bark){
        d.bark=this.tick+240;d.mark={room:roomAt(p),at:xyz(p)};
        this.event(d,'bark');
      }
      if(a.key==='nudge')this.nudge(d);
      if(a.key==='grab'&&item&&a.targetRev===d.count&&this.eligible(d)){
        this.world.removeRigidBody(this.toys.get(item.slotId));
        this.toys.delete(item.slotId);
        this.claimed.push(item.slotId);
        d.since=this.tick;d.count++;d.hint=undefined;
        this.event(d,'grab');
      }
    }
  }
  step(inputs){
    if(this.end)return;
    this.tick++;
    for(const o of this.props)if(!o.removed&&o.flick===this.tick)this.flick(o);
    for(const d of this.dogs)this.move(d,inputs[d.index]??[]);
    this.world.step();
    for(const d of this.dogs){
      d.pitch+=clamp((elevation(d,this.toys,this.props)-d.pitch)*.16,.043);
      this.interact(d,inputs[d.index]??[]);
    }
    if(this.tick%15===0)for(const o of this.props)if(!o.removed)this.checkProp(o);
    const {mode,seconds,finds}=this.settings;
    this.end=result(mode,this.dogs.map(d=>d.count),finds,seconds>0&&this.tick>=seconds*60);
    if(this.end)this.end.rows=this.dogs.map(d=>({count:d.count,finish:d.count===finds?d.since:null,
      missing:mode==='pack'?d.queue.slice(d.count).map(t=>t.itemId):[]}));
  }
  frame(){
    const dogs=this.dogs.map(d=>({
      pose:[...xyz(d.body.translation()),round(d.yaw),round(d.pitch),round(d.speed),round(d.vy)],snap:d.snap,air:d.ground<this.tick,
      card:{item:d.queue[d.count]?.itemId,count:d.count,grab:this.eligible(d),sniff:d.sniff,bark:d.bark,
        hint:d.sniff-this.tick>108?d.hint:undefined,mark:d.bark-this.tick>60?d.mark:undefined}
    }));
    const props=this.props.filter(o=>!o.removed).map(({id,body,snap})=>{
      const q=body.rotation();
      return {id,snap,pose:[...xyz(body.translation()),...xyz(q),round(q.w)]};
    });
    return {tick:this.tick,dogs,props,claimed:this.claimed,events:this.events.splice(0),end:this.end};
  }
  dispose(){this.world.free();}
}
