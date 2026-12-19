// The only Rapier adapter. +Y is up, the visible nose faces -Z. The body origin
// is the contact plane at rest, with a separate low centre of mass.
import {clamp} from './track.js';
import {materials,tunedMaterials} from './materials.js';
import {axles,stock} from './equipment.js';

export const dt=1/60;
const sin=Math.sin, cos=Math.cos;
const mix=(a,b,k)=>a+(b-a)*k;

// Total motor demand before surface traction. Preserve B's low gears and
// balance stock dry drag at the selected build's cruising speed.
function motor(v,build) {
  const {target,sustaining,launch}=build;
  let force;
  if(v<=10) force=1550*(1-v/36);
  else if(v<=16) force=mix(1550*(1-10/36),1560,(v-10)/6);
  else if(v<=23) force=mix(1560,1900,(v-16)/7);
  else if(v<=target) force=mix(1900,sustaining,(v-23)/(target-23));
  else force=sustaining*Math.max(0,1-(v-target)/3);
  return force*(1+launch/100*clamp((80-v*3.6)/20,0,1));
}

// Visual state only. Signed forward motion rotates both sides about -X.
function roll(wheel,radius,v,demand,limit,first) {
  if(v===null) {
    wheel.rate*=.995;
    wheel.excess=0;
    wheel.landing=4;
  } else {
    const unmet=demand-clamp(demand,-limit,limit);
    const spin=clamp(unmet/55,-3,3);
    if(first && Math.abs(v)<.5) wheel.excess=.6*clamp(demand/380,-1,1);
    wheel.excess=mix(wheel.excess,spin,.26);
    if(Math.abs(wheel.excess)<.01) wheel.excess=0;
    const rate=-((Math.abs(v)<.035?0:v)+wheel.excess)/radius;
    wheel.rate=mix(wheel.rate,rate,wheel.landing?1/wheel.landing--:1);
  }
  wheel.angle+=wheel.rate*dt;
}
const vec=(x,y,z)=>({x,y,z});
const add=(a,b)=>vec(a.x+b.x,a.y+b.y,a.z+b.z);
const scale=(v,k)=>vec(v.x*k,v.y*k,v.z*k);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const cross=(a,b)=>vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
export function rotate(q,v) {
  const t=scale(cross(q,v),2);
  return add(v,add(scale(t,q.w),cross(q,t)));
}
function orientation(yaw,slope) {
  const a=-yaw/2,b=Math.atan(slope)/2;
  return {x:cos(a)*sin(b),y:sin(a)*cos(b),z:-sin(a)*sin(b),w:cos(a)*cos(b)};
}
export function axes(q) {
  return {right:rotate(q,vec(1,0,0)),up:rotate(q,vec(0,1,0)),forward:rotate(q,vec(0,0,-1))};
}

export function createVehicles(R,road,tune,grid) {
  const world=new R.World(vec(0,-tune.gravity,0));
  world.timestep=dt;
  const surfaces=new Map();
  const profiles=road.profiles??(road.terrain?materials:tunedMaterials(tune));
  const cars=[];
  try {
    if(road.terrain) {
      const {size,cell,heights}=road.terrain,n=size/cell;
      const field=R.ColliderDesc.heightfield(n,n,heights,vec(size,1,size))
        .setTranslation(size/2,0,size/2).setFriction(.3);
      surfaces.set(world.createCollider(field).handle,'terrain');
    }
    const meshes=Object.entries(road.surfaces);
    if(road.course)meshes.push(['wall',road.course.barriers]);
    for(const [surface,quads] of meshes) {
      if(!quads.length) continue;
      const vertices=quads instanceof Float32Array?quads:Float32Array.from(quads.flat(2));
      const indices=new Uint32Array(vertices.length/2);
      for(let i=0,j=0;i<vertices.length/3;i+=4) {
        indices[j++]=i;indices[j++]=i+1;indices[j++]=i+2;
        indices[j++]=i;indices[j++]=i+2;indices[j++]=i+3;
      }
      const desc=R.ColliderDesc.trimesh(vertices,indices,
        R.TriMeshFlags.FIX_INTERNAL_EDGES);
      // Select the static material's value against a kart; kart pairs average.
      const bounce=surface==='wall'?tune.wallBounce:0;
      desc.setFriction(.3).setRestitution(bounce).setRestitutionCombineRule(
        bounce>tune.kartBounce?R.CoefficientCombineRule.Max:R.CoefficientCombineRule.Min);
      surfaces.set(world.createCollider(desc).handle,surface);
    }
    world.step(); // populate the static broad phase before the first wheel query
    for (const spawn of grid) {
      const {x,y,z,rot,slope=0,speed=0}=spawn;
      const q=orientation(rot,slope),v=scale(axes(q).forward,speed);
      const m=tune.mass;
      const body=world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(x,y,z).setRotation(q).setLinvel(v.x,v.y,v.z).setCanSleep(false)
        .setAdditionalMassProperties(m,vec(0,tune.center,0),vec(.55*m,.8*m,.57*m),{x:0,y:0,z:0,w:1}));
      const chassisShape=R.ColliderDesc.roundCuboid(.9,.19,.99,.11)
        .setTranslation(0,.44,0).setDensity(0).setFriction(.32).setRestitution(tune.kartBounce);
      if(road.collisions===false)chassisShape.setCollisionGroups(0x00020001);
      world.createCollider(chassisShape,body);
      cars.push(chassis(body,spawn.build??stock,speed));
    }
  } catch(error) {
    world.free();
    throw error;
  }

  const ray=new R.Ray(vec(0,0,0),vec(0,-1,0));
  function chassis(body,build,speed=0) {
    const wheels=axles.map(({radius})=>({rate:-speed/radius,angle:0,excess:0,landing:0}));
    return {body,build,wheels,powered:false,active:true,steer:0,grounded:0,slip:0,contacts:[],compression:[0,0,0,0]};
  }
  function drive(car,input) {
    const {body}=car;
    body.resetForces(true);
    body.resetTorques(true);
    const origin=body.translation(),q=body.rotation();
    const {right,up,forward}=axes(q);
    const speed=dot(body.linvel(),forward);
    const power=input.reverse?-tune.engine*clamp((tune.reverse+speed)/1.2,-1,1)
      :input.throttle*motor(Math.max(0,speed),car.build)*tune.engine/1550;
    const powered=!input.brake && power!==0;
    const first=powered && !car.powered;
    car.powered=powered;
    const target=input.steer*tune.angle/(1+Math.abs(speed)*tune.sensitivity);
    const change=(input.steer?tune.steerRate:tune.returnRate)*dt;
    car.steer+=clamp(target-car.steer,-change,change);
    const angle=car.steer*Math.PI/180;
    car.grounded=car.slip=0;
    for(let i=0;i<axles.length;i++) {
      const {x:offsetX,z,radius}=axles[i],x=i%2?offsetX:-offsetX;
      const wheel=car.wheels[i];
      ray.origin=add(origin,rotate(q,vec(x,.55,z)));
      ray.dir=scale(up,-1);
      // A ray can see the ground but never the chassis, another kart or a wall.
      const hit=world.castRayAndGetNormal(ray,.55+tune.travel/2,true,R.QueryFilterFlags.ONLY_FIXED,
        undefined,undefined,undefined,c=>surfaces.get(c.handle)!=='wall');
      const offset=hit ? .55-hit.timeOfImpact : -tune.travel/2;
      car.compression[i]=clamp(offset,-tune.travel/2,tune.travel/2);
      car.contacts[i]=null;
      if(!hit || dot(hit.normal,up)<.45) {
        roll(wheel,radius,null);
        continue;
      }
      const point=ray.pointAt(hit.timeOfImpact),normal=hit.normal;
      const velocity=body.velocityAtPoint(point);
      const vertical=dot(velocity,normal);
      const damping=vertical<0?tune.compression:tune.rebound;
      const rest=tune.mass*tune.gravity/4;
      const load=clamp(rest+tune.spring*car.compression[i]-damping*vertical,0,rest*7);
      if(!load) {
        roll(wheel,radius,null);
        continue;
      }
      const key=surfaces.get(hit.collider.handle);
      const surface=key==='terrain'?road.materialAt(point.x,point.z):key;
      car.contacts[i]=surface;
      car.grounded++;
      const profile=profiles[surface];
      const drag=tune.drag*profile.rolling;
      // Resolve both tire forces in the local ground tangent plane. Using
      // each hub's velocity captures yaw even at zero centre speed.
      const direction=i<2?add(scale(forward,cos(angle)),scale(right,sin(angle))):forward;
      const lateral=cross(direction,normal);
      const side=scale(lateral,1/Math.hypot(lateral.x,lateral.y,lateral.z));
      const along=cross(normal,side);
      const slip=dot(velocity,side),v=dot(velocity,along);
      car.slip=Math.max(car.slip,Math.abs(slip));
      const tire=(i<2?tune.front:tune.rear)*(1+car.build.grip/100);
      const cornering=clamp(-slip*tune.mass*4,-1.55*load,1.55*load)*tire*profile.lateral;
      const resistance=v*Math.abs(v)*drag+v*6*(road.terrain?profile.rolling:1);
      const limit=load*profile.traction*1.5;
      let traction=power;
      if(input.brake){
        const maximum=tune.brake*profile.braking*Number(input.brake);
        traction=clamp((along.y*tune.gravity-v*25)*tune.mass,-maximum,maximum);
      }
      const driveForce=clamp((traction-resistance)/4,-limit,limit);
      roll(wheel,radius,v+(first?driveForce*4*dt/tune.mass:0),powered?power/4:0,limit,first);
      const force=add(scale(normal,load),add(scale(side,cornering),scale(along,driveForce)));
      body.addForceAtPoint(force,point,true);
    }
    if(car.grounded) body.addTorque(scale(up,-dot(body.angvel(),up)*tune.mass*tune.yawDamping),true);
  }
  function read(car) {
    const {body}=car;
    const q=body.rotation(),{forward,right}=axes(q),v=body.linvel();
    return {
      pos:body.translation(),q,velocity:v,yaw:Math.atan2(forward.x,-forward.z),
      yawRate:-body.angvel().y,speed:dot(v,forward),sideSpeed:dot(v,right),
      steer:car.steer,compression:[...car.compression],contacts:[...car.contacts],
      build:car.build,active:car.active,angles:car.wheels.map(w=>w.angle),rates:car.wheels.map(w=>w.rate),
      grounded:car.grounded,slip:car.slip,
    };
  }
  return {
    read:()=>cars.map(read),
    recover(id,pose) {
      const {body}=cars[id];
      body.setTranslation(pose,true);
      body.setRotation(orientation(pose.rot,pose.slope),true);
      body.setLinvel(vec(0,0,0),true);
      body.setAngvel(vec(0,0,0),true);
      body.resetForces(true);
      body.resetTorques(true);
      cars[id]=chassis(body,cars[id].build);
      return read(cars[id]);
    },
    retire(id) {
      cars[id].active=false;
      cars[id].body.setEnabled(false);
    },
    step(inputs) {
      for(let i=0;i<cars.length;i++) if(cars[i].active) drive(cars[i],inputs[i]);
      world.step();
      return cars.map(read);
    },
    dispose:()=>world.free(),
  };
}
