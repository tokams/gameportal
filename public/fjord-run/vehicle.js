// The only Rapier adapter. +Y is up, the visible nose faces -Z. The body origin
// is the contact plane at rest, with a separate low centre of mass.
import {clamp} from './track.js';

export const dt=1/60;
const topSpeed=100/3.6; // 100 km/h in metres per second
const sin=Math.sin, cos=Math.cos;
const wheels=[[-.801,-.785],[.801,-.785],[-.844,.795],[.844,.795]];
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
  const cars=[];
  try {
    for(const [surface,quads] of Object.entries(road.surfaces)) {
      if(!quads.length) continue;
      const indices=[];
      for(let i=0;i<quads.length*4;i+=4) indices.push(i,i+1,i+2,i,i+2,i+3);
      const desc=R.ColliderDesc.trimesh(new Float32Array(quads.flat(2)),new Uint32Array(indices),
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
      world.createCollider(R.ColliderDesc.roundCuboid(.9,.19,.99,.11)
        .setTranslation(0,.44,0).setDensity(0).setFriction(.32).setRestitution(tune.kartBounce),body);
      cars.push(chassis(body));
    }
  } catch(error) {
    world.free();
    throw error;
  }

  const ray=new R.Ray(vec(0,0,0),vec(0,-1,0));
  function chassis(body) {
    return {body,steer:0,grounded:0,slip:0,contacts:[],compression:[0,0,0,0]};
  }
  function drive(car,input) {
    const {body}=car;
    body.resetForces(true);
    body.resetTorques(true);
    const origin=body.translation(),q=body.rotation();
    const {right,up,forward}=axes(q);
    const speed=dot(body.linvel(),forward);
    // Govern engine thrust through the tires. A downhill or an impact can
    // still carry the chassis faster, and airborne wheels supply no force.
    const forceToLimit=tune.mass*(topSpeed-speed)/dt;
    const target=input.steer*tune.angle/(1+Math.abs(speed)*tune.sensitivity);
    const change=(input.steer?tune.steerRate:tune.returnRate)*dt;
    car.steer+=clamp(target-car.steer,-change,change);
    const angle=car.steer*Math.PI/180;
    car.grounded=car.slip=0;
    for(let i=0;i<wheels.length;i++) {
      const [x,z]=wheels[i];
      ray.origin=add(origin,rotate(q,vec(x,.55,z)));
      ray.dir=scale(up,-1);
      // A ray can see the ground but never the chassis, another kart or a wall.
      const hit=world.castRayAndGetNormal(ray,.55+tune.travel/2,true,R.QueryFilterFlags.ONLY_FIXED,
        undefined,undefined,undefined,c=>surfaces.get(c.handle)!=='wall');
      const offset=hit ? .55-hit.timeOfImpact : -tune.travel/2;
      car.compression[i]=clamp(offset,-tune.travel/2,tune.travel/2);
      car.contacts[i]=null;
      if(!hit || dot(hit.normal,up)<.45) continue;
      const point=ray.pointAt(hit.timeOfImpact),normal=hit.normal;
      const velocity=body.velocityAtPoint(point);
      const vertical=dot(velocity,normal);
      const damping=vertical<0?tune.compression:tune.rebound;
      const rest=tune.mass*tune.gravity/4;
      const load=clamp(rest+tune.spring*car.compression[i]-damping*vertical,0,rest*7);
      if(!load) continue;
      const surface=surfaces.get(hit.collider.handle);
      car.contacts[i]=surface;
      car.grounded++;
      const grip=surface==='grass'?tune.grassGrip:surface==='slick'?tune.slickGrip:1;
      const drag=tune.drag*(surface==='grass'?tune.grassDrag:1);
      // Resolve both tire forces in the local ground tangent plane. Using
      // each hub's velocity captures yaw even at zero centre speed.
      const direction=i<2?add(scale(forward,cos(angle)),scale(right,sin(angle))):forward;
      const lateral=cross(direction,normal);
      const side=scale(lateral,1/Math.hypot(lateral.x,lateral.y,lateral.z));
      const along=cross(normal,side);
      const slip=dot(velocity,side),v=dot(velocity,along);
      car.slip=Math.max(car.slip,Math.abs(slip));
      const tire=i<2?tune.front:tune.rear;
      const cornering=clamp(-slip*tune.mass*4,-1.55*load,1.55*load)*tire*grip;
      const resistance=v*Math.abs(v)*drag+v*6;
      let traction=Math.min(input.throttle*tune.engine,Math.max(0,forceToLimit+resistance));
      if(input.reverse) traction=-tune.engine*clamp((tune.reverse+speed)/1.2,-1,1);
      if(input.brake) traction=clamp((along.y*tune.gravity-v*25)*tune.mass,-tune.brake,tune.brake);
      const driveForce=clamp((traction-resistance)/4,-load*grip*1.5,load*grip*1.5);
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
      cars[id]=chassis(body);
      return read(cars[id]);
    },
    step(inputs) {
      for(let i=0;i<cars.length;i++) drive(cars[i],inputs[i]);
      world.step();
      return cars.map(read);
    },
    dispose:()=>world.free(),
  };
}
