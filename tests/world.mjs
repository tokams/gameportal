import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import R from '@dimforge/rapier3d-compat';
import {generate,validate} from '../worlds/generate.js';
import {bake} from '../worlds/geometry.js';
import def from '../worlds/solvik.json' with {type:'json'};
import {decodeWorld,ground,nearRoad,lineAt,elevation} from '../public/fjord-run/world.js';
import {islandRoad} from '../public/fjord-run/navigation.js';
import {chunkCache,capacity} from '../public/fjord-run/chunks.js';
import {Simulation} from '../public/fjord-run/simulation.js';
import {Circuit} from '../public/fjord-run/events.js';
import {IslandRace} from '../public/fjord-run/island-race.js';
import {createVehicles} from '../public/fjord-run/vehicle.js';
import {presets} from '../public/fjord-run/tune.js';

const prepared=gunzipSync(readFileSync(new URL('../public/fjord-run/island-solvik.gz',import.meta.url)));
const island=decodeWorld(prepared.buffer.slice(prepared.byteOffset,prepared.byteOffset+prepared.length));
await R.init();

test('compiled island is reproducible and thinning a forest preserves relief and roads',()=>{
  const w=generate(def);
  assert.deepEqual(w.heights,island.heights);
  assert.deepEqual(w.roads,island.roads);
  assert.deepEqual(w.routes,island.routes);
  const {parts,chunks}=bake(w);
  assert.deepEqual(chunks,island.chunks);
  assert.ok(Buffer.concat(parts).equals(island.geometry));
  assert.deepEqual(Float32Array.from(w.surfaces.wall.flat(2)),island.surfaces.wall);
  assert.ok(w.objects.every(p=>{
    const hit=nearRoad(w,p.x,p.z);
    return !hit || Math.sqrt(hit.d2)>(p.width+hit.road.width)/2;
  }));
  const copy=structuredClone(def);
  copy.biomes[1].density=0;
  const cleared=generate(copy);
  assert.ok(cleared.objects.length<w.objects.length);
  assert.deepEqual(cleared.roads,w.roads);
  assert.deepEqual(cleared.heights,w.heights);
  const length=w.roads.reduce((sum,r)=>sum+r.length,0);
  assert.ok(length>=8000 && length<=10000);
  assert.equal(w.routes.length,7);
  assert.equal(w.routes.filter(r=>!r.loop).length,1);
});

test('bad geography fails validation before export',()=>{
  function reject(edit,match) {
    const d=structuredClone(def);
    edit(d);assert.throws(()=>generate(d),match);
  }
  reject(d=>d.nodes.isolated=[50,60,7],/Disconnected/);
  reject(d=>d.routes[0].nodes[1]='summit',/Invalid route/);
  reject(d=>d.nodes.ridge[2]=450,/grade/);
  reject(d=>d.spawns[0].lane=13,/spawn/);
  reject(d=>d.landmarks.push(['pine',700,1510,9]),/Obstructed/);
  reject(d=>d.roads[1].points[1]=[912,829],/intersection|gap/);
  const invalid=structuredClone(island);
  invalid.junctions[0].y++;
  assert.throws(()=>validate(invalid),/Broken junction/);
  invalid.heights[500]=NaN;
  assert.throws(()=>validate(invalid),/Missing collision/);
});

test('every near and far boundary matches its neighbors and the Rapier height samples',()=>{
  const {cell,chunk,geometry,chunks}=island;
  const data=new DataView(geometry.buffer,geometry.byteOffset);
  for(const c of chunks)for(const layer of ['ground','far']) {
    const {count,offset}=c[layer],positions=new Set();
    for(let i=offset;i<offset+count*24;i+=24) {
      const [x,y,z]=[0,4,8].map(k=>data.getFloat32(i+k,true));
      positions.add([x,y,z].join());
    }
    for(let i=0;i<=chunk;i+=cell)for(const [u,v] of [[i,0],[0,i],[i,chunk],[chunk,i]]) {
      const x=c.x+u,z=c.z+v,y=elevation(island,x,z);
      assert.ok(positions.has([x,y,z].join()),layer+' seam at '+x+', '+z);
    }
  }
});

test('the shared cache survives opposing cameras, rapid turns and repeated cross-island trips',()=>{
  const resident=new Set();
  const cache=chunkCache(island,c=>{resident.add(c);return c;},c=>assert.ok(resident.delete(c)));
  for(let tick=0;tick<5000;tick++)for(const direction of [-1,1]) {
    const angle=tick*.09+(direction<0?Math.PI:0);
    const x=1024+direction*(tick%1760-880);
    const z=direction>0?1480:305;
    const visible=cache.prepare({x,z,dx:Math.sin(angle),dz:Math.cos(angle),aspect:1.45,velocity:{x:28*direction,z:0}});
    assert.ok(visible.some(tile=>tile.mesh));
    assert.ok(resident.size<=capacity);
    assert.ok(visible.every(t=>!t.mesh || resident.has(t.mesh)));
  }
  assert.equal(cache.size,capacity);
  cache.dispose();assert.equal(resident.size,0);
});

test('eight distant karts retain ground contact, mixed wheel surfaces and high-speed boundary crossings',t=>{
  const road=islandRoad(island);
  const grid=island.roads.slice(0,8).map(r=>lineAt(r.points,100));
  grid[0]=lineAt(island.roads[0].points,110,7.5);
  grid[1]={...lineAt(island.roads[1].points,55),speed:28};
  grid[2]=lineAt(island.roads[10].points,island.roads[10].length*.82);
  grid[3]=lineAt(island.roads[3].points,island.roads[3].length*.68);
  const bridge=grid[3];
  assert.ok(bridge.y-elevation(island,bridge.x,bridge.z)>1);
  assert.notEqual(ground(island,bridge.x,bridge.z),'asphalt');
  const cars=createVehicles(R,road,presets.B,grid);
  t.after(()=>cars.dispose());
  const inputs=grid.map((_,i)=>({steer:0,throttle:i===1?1:0,brake:i!==1}));
  let bodies=cars.step(inputs);
  assert.ok(bodies.every(c=>c.grounded>=3));
  assert.ok(new Set(bodies[0].contacts).size>=2);
  assert.ok(bodies[3].contacts.every(s=>s==='asphalt'));
  assert.ok(bodies[2].contacts.every(s=>s==='ice'));
  const start=bodies[1].pos.x;
  for(let i=0;i<300;i++) {
    bodies=cars.step(inputs);
    assert.ok(bodies[1].grounded>=3);
  }
  assert.ok(bodies[1].pos.x>start+130);
  assert.ok(bodies.every(c=>c.pos.y>0));
});

test('roaming has no race clock or gates, stays off road and recovers each seat independently',t=>{
  const state=new IslandRace(R,480,island,[island],'roam');
  t.after(()=>state.sim.dispose());
  state.count=2;state.seats[0].auto=false;state.start();
  assert.equal(state.lights,'');
  assert.equal(state.sim.road.course,null);
  const {sim}=state;
  const x=1120,z=560,y=elevation(island,x,z);
  assert.equal(ground(island,x,z),'ice');
  sim.world.recover(0,{x,z,y,rot:0,slope:0});
  for(let i=0;i<300;i++)state.tick();
  assert.equal(sim.current[0].recovery,0);
  assert.ok(Math.abs(sim.current[0].pos.x-x)<2);
  state.press('KeyR');state.tick();
  assert.equal(sim.current[0].recovery,2);
  assert.equal(sim.current[1].recovery,0);
  sim.world.recover(1,{x:45,z:200,y:-2,slope:0,rot:0});
  state.tick();
  assert.equal(sim.current[1].recovery,2);
  assert.ok(sim.current[1].pos.y>0);
  state.press('KeyF');state.tick();
  assert.equal(sim.current[1].recovery,2);
  assert.equal(state.phase,'drive');
  assert.equal(state.remaining,null);
});

test('directional gates reject skips, wrong-way crossings and out-of-height passes',()=>{
  const road=islandRoad(island,island.routes[5]),{line,gates}=road.course;
  const progress=road.navigation(line(-3),{station:-3});
  progress.update(line(1));progress.update(line(-.2));
  assert.equal(progress.next,-1);
  assert.equal(progress.update(line(.1)).crossing.start,true);
  const s=gates[0].s;
  progress.update(line(s+1));progress.update(line(s-.1));
  assert.equal(progress.next,0);
  progress.update({...line(s+.1),y:95});
  assert.equal(progress.next,0);
  for(const gate of gates) {
    progress.update(line(gate.s-.1));
    // A point-to-point finish extends past the final control point.
    progress.update({...gate,x:gate.x+Math.sin(gate.rot)*.1,z:gate.z-Math.cos(gate.rot)*.1});
  }
  assert.equal(progress.laps,1);
});

test('all eight drivers complete every authored itinerary without skipping gates',t=>{
  for(const route of island.routes) {
    const sim=new Simulation(R,false,islandRoad(island,route));
    try {
      const event=new Circuit(sim,[]),keys=new Set();
      let tick=0,recoveries=0;
      for(;tick<60*450;tick++) {
        if(event.step(keys,tick/60))break;
        for(const car of sim.current)if(car.recovery===2)recoveries++;
      }
      t.diagnostic(route.key+' '+(tick/60).toFixed(1)+' s, '+recoveries+' recoveries');
      assert.equal(event.finished.length,8,route.key);
      assert.ok(sim.current.every(c=>c.laps===route.laps));
      assert.ok(event.rows.every(r=>r.time>route.length*route.laps/35));
    }finally{sim.dispose();}
  }
});
