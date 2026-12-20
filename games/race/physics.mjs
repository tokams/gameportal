import {parentPort,workerData} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import R from '@dimforge/rapier3d-compat';
import {decodeWorld} from '../../public/fjord-run/world.js';
import {islandRoad} from '../../public/fjord-run/navigation.js';
import {materials} from '../../public/fjord-run/materials.js';
import {Simulation} from '../../public/fjord-run/simulation.js';
import {Circuit,FreeRoam} from '../../public/fjord-run/events.js';

const {settings,grid,count}=workerData;
const bytes=readFileSync(new URL('./island-'+settings.world+'.bin',import.meta.url));
// The island is a standalone file buffer. Share its typed views with the world.
if(bytes.byteOffset!==0||bytes.byteLength!==bytes.buffer.byteLength)throw Error('Expected a dedicated island buffer');
const world=decodeWorld(bytes.buffer);
const road=islandRoad(world,world.routes.find(r=>r.key===settings.track));
if(road.course)road.course.laps=settings.laps;
road.collisions=settings.collisions;
if(settings.weather==='rain')road.profiles=Object.fromEntries(Object.entries(materials).map(([k,m])=>
  [k,{...m,traction:m.traction*.88,lateral:m.lateral*.88,braking:m.braking*.9}]));
await R.init();
const sim=new Simulation(R,false,road),seats=grid.slice(0,count);
const event=road.course?new Circuit(sim,seats,grid.length,{easy:.76,normal:.92,hard:1}[settings.difficulty]):
  new FreeRoam(sim,seats);
let tick=0,done=false;
const held=seats.map(()=>false);
function publish(){
  const cars=sim.current.map(({id,pos,q,velocity,yaw,heading,angles,compression,steer,speed,active,slip,grounded,laps,rank,recovery,station})=>
    ({id,pos,q,velocity,yaw,heading,angles,compression,steer,speed,active,slip,grounded,laps,rank,recovery,station}));
  parentPort.postMessage({tick,cars,rows:event.rows,order:event.order,finished:event.finished??[],done});
}
parentPort.on('message',({target,inputs})=>{
  while(!done && tick<target){
    const controls=seats.map(({build},id)=>{
      const input=inputs[id];
      if(input.reset){sim.driveState[id].reset=true;input.reset=false;}
      if(input.brake && !held[id])sim.driveState[id].reverse=Math.abs(sim.current[id].speed)<.35;
      held[id]=input.brake;
      if(!input.live)return {steer:0,throttle:0,brake:true};
      return sim.control(id,input,build.auto);
    });
    done=event.drive(controls,tick/60);
    tick++;
  }
  publish();
});
publish();
