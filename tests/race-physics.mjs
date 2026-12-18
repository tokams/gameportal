import assert from 'node:assert/strict';
import {test} from 'node:test';
import R from '@dimforge/rapier3d-compat';
import {buildRoad,buildStraight,project,Progress} from '../public/fjord-run/road.js';
import {equipment,bodyNames,tyreNames,axles} from '../public/fjord-run/equipment.js';
import {course,deltaAngle,line,total} from '../public/fjord-run/track.js';
import {createVehicles,dt} from '../public/fjord-run/vehicle.js';
import {presets} from '../public/fjord-run/tune.js';
import {Simulation} from '../public/fjord-run/simulation.js';
import {Playground} from '../public/fjord-run/playground.js';
import {Race} from '../public/fjord-run/race.js';

await R.init();
const coast={steer:0,throttle:0},gas={steer:0,throttle:1};
const trial=buildRoad(true),circuit=buildRoad(false);
function world(t,grid,road=circuit,tune=presets.B) {
  const sim=createVehicles(R,road,tune,grid);
  t.after(()=>sim.dispose());
  return sim;
}

const flat={surfaces:{asphalt:[[[-50,0,50],[50,0,50],[50,0,-2000],[-50,0,-2000]]]}};

test('stock drive reaches and holds 100 km/h on asphalt while external momentum can exceed it',t=>{
  const w=world(t,[{x:0,y:0,z:0,rot:0},{x:6,y:0,z:0,rot:0,speed:32}],flat);
  const [,fast]=w.step([gas,gas]);
  assert.ok(fast.speed>30 && fast.speed<32);
  let car;
  for(let i=1;i<=900;i++){
    [car]=w.step([gas,gas]);
    assert.ok(car.speed*3.6<100.1);
    if(i>=780) assert.ok(car.speed*3.6>99.9);
  }
  assert.ok(w.step([coast,coast])[0].speed<car.speed);
});

test('both drivers reach 100 km/h on the sprint straight with each playground preset',t=>{
  const sim=new Simulation(R,true,buildStraight());
  t.after(()=>sim.dispose());
  const keys=new Set(['KeyW']);
  for(const tune of Object.values(presets)){
    sim.tune=tune;
    sim.reset(true,2);
    const peaks=[0,0];
    for(let i=0;i<650;i++){
      sim.step(keys,2);
      for(const car of sim.current) peaks[car.id]=Math.max(peaks[car.id],car.speed*3.6);
    }
    for(const peak of peaks) assert.equal(Math.round(peak),100);
  }
});

test('all nine builds sustain their target and stock retains its published launch',t=>{
  const builds=bodyNames.flatMap(body=>tyreNames.map(tyre=>equipment(body,tyre)));
  const w=world(t,builds.map((build,i)=>({x:6*i-24,y:0,z:0,rot:0,build})),flat);
  const sums=builds.map(()=>0),inputs=builds.map(()=>gas);
  let cars;
  for(let tick=1;tick<=3600;tick++){
    cars=w.step(inputs);
    if(tick===60) {
      assert.ok(Math.abs(cars[4].speed*3.6-20.81)<.05);
      assert.ok(cars[0].pos.z<cars[4].pos.z && cars[4].pos.z<cars[8].pos.z);
    }
    if(tick>3300) cars.forEach((c,i)=>{
      assert.equal(c.grounded,4);
      sums[i]+=c.speed*3.6;
    });
  }
  assert.ok(cars[8].pos.z<cars[0].pos.z);
  sums.forEach((sum,i)=>assert.ok(Math.abs(sum/300-(97+2*Math.floor(i/3)+i%3))<.5));
  const start=cars[4].pos.z;
  for(let i=0;i<240;i++)cars=w.step(builds.map(()=>({steer:0,throttle:0,brake:true})));
  assert.ok(Math.abs(cars[4].speed)<.05 && start-cars[4].pos.z<40);
});

test('signed wheel angles launch, coast, stop and reverse independently',t=>{
  const w=world(t,[{x:0,y:0,z:0,rot:0},{x:4,y:0,z:0,rot:0,speed:-3}],flat);
  const initial=w.read()[1];
  assert.deepEqual(initial.rates,axles.map(a=>3/a.radius));
  let [car]=w.step([gas,coast]);
  assert.ok(car.angles.every(n=>n<0) && car.rates.every(n=>n<0));
  for(let i=0;i<55;i++) [car]=w.step([gas,coast]);
  const before=car.angles;
  [car]=w.step([coast,coast]);
  assert.ok(car.angles.every((a,i)=>a<before[i]));
  for(let i=0;i<25;i++) [car]=w.step([{...gas,steer:1},coast]);
  assert.ok(car.steer>0 && Math.abs(car.rates[0]-car.rates[1])>.1);
  for(let i=0;i<150;i++) [car]=w.step([{...coast,brake:true},coast]);
  assert.ok(car.rates.every(n=>Math.abs(n)<.01));
  [car]=w.step([{...coast,reverse:true},coast]);
  assert.ok(car.rates.every(n=>n>0));
});

test('slick wheelspin is bounded, airborne wheels decay without chassis drive',t=>{
  const ice=world(t,[{x:0,y:0,z:0,rot:0}],{surfaces:{slick:flat.surfaces.asphalt}});
  const air=world(t,[{x:0,y:4,z:0,rot:0,speed:5}],flat);
  for(let i=0;i<20;i++){
    const [a]=air.step([gas]);
    assert.equal(a.grounded,0);
    assert.ok(Math.abs(a.velocity.z+5)<.001 && a.rates[0]<0 && -a.rates[0]<5/axles[0].radius);
  }
  let b;
  for(let i=0;i<8;i++) [b]=ice.step([gas]);
  const extra=-b.rates[0]*axles[0].radius-b.speed;
  assert.ok(extra>1 && extra<3.1);
});

test('four independent contacts accelerate on flat ground and distinguish drag from grip',t=>{
  const sim=world(t,[{x:0,y:0,z:0,rot:0}],flat);
  let car;
  for(let i=0;i<60;i++) [car]=sim.step([gas]);
  assert.equal(car.grounded,4);
  assert.ok(car.speed>4 && car.pos.z< -2 && Math.abs(car.pos.y)<.01);
  const onGrass=tune=>{
    const w=world(t,[{...line(40,-9),speed:14}],trial,{...presets.B,...tune});
    let b;
    for(let i=0;i<25;i++) [b]=w.step([{...coast,steer:1}]);
    assert.deepEqual(b.contacts,Array(4).fill('grass'));
    return b;
  };
  const base=onGrass({});
  assert.ok(onGrass({grassDrag:1}).speed>base.speed);
  assert.ok(onGrass({grassGrip:.2}).yawRate<base.yawRate);
  const edge=world(t,[line(40,-6.55),line(100)],trial);
  const [mixed,slick]=edge.step([coast,coast]);
  assert.equal(mixed.contacts.filter(x=>x==='grass').length,2);
  assert.equal(mixed.contacts.filter(x=>x==='asphalt').length,2);
  assert.deepEqual(slick.contacts,Array(4).fill('slick'));
});

test('miss the bend, brake, reverse on fresh press, rejoin and retry without saved storage',t=>{
  const sim=new Simulation(R,true);
  t.after(()=>sim.dispose());
  const race=new Playground(sim,()=>{throw new DOMException('Blocked','SecurityError');});
  assert.equal(race.status,'sessionOnly');
  const grid=structuredClone(race.racers);
  let ticks=0;
  function run(n){
    for(let i=0;i<n;i++) {
      race.advance(++ticks*1000/60);
      assert.ok(Math.abs(deltaAngle(sim.current[0].heading,sim.previous[0].heading))<.08);
    }
    return sim.current[0];
  }
  assert.ok(run(168).x< -8);
  race.press('ArrowDown');
  const stopped=run(175);
  assert.ok(Math.abs(stopped.speed)<.05 && stopped.x< -14);
  race.release('ArrowDown');
  run(4);
  race.press('ArrowDown');
  assert.ok(run(50).speed< -4);
  race.press('ArrowLeft');
  // The faster approach carries us farther into the runoff. Turn back
  // toward the track, then check the crossing instead of a specific tick.
  for(let i=0;i<180 && sim.current[0].yaw<Math.PI/2;i++) run(1);
  race.release();
  let rejoined;
  for(let i=0;i<300;i++){
    rejoined=run(1);
    assert.equal(rejoined.recovery,0);
    if(Math.abs(rejoined.x)<3) break;
  }
  assert.deepEqual(rejoined.contacts,Array(4).fill('asphalt'));
  assert.ok(Math.abs(rejoined.x)<3 && rejoined.speed>10);
  race.press('ArrowRight');
  for(const key of ['ArrowUp','KeyR','KeyR']) {
    race.press(key);
    assert.equal(race.keys.size,0);
    assert.deepEqual(structuredClone(race.racers),grid);
    assert.equal(race.clock,0);
    run(12);
  }
  race.press('KeyC');
  race.press('Digit2');
  race.press('KeyA');
  run(10);
  assert.equal(race.baseline,'C');
  assert.ok(sim.current[1].steer<0);
  race.interrupt();
  assert.equal(race.phase,'menu');
  assert.equal(race.keys.size,0);
});

test('only rear grip varies across presets and changes lateral slip',t=>{
  const slip=Object.values(presets).map(tune=>{
    assert.deepEqual({...tune,rear:1},presets.B);
    const w=world(t,[{...line(0),speed:16}],trial,tune);
    let car;
    for(let i=0;i<80;i++) [car]=w.step([{...gas,steer:i>30?1:0}]);
    return Math.abs(car.sideSpeed);
  });
  assert.ok(slip[0]<slip[1] && slip[1]<slip[2]);
});

test('solid walls retain glancing speed, offset impacts rotate and separate both bodies',t=>{
  function hit(angle) {
    const p=line(10);
    const w=world(t,[{...p,rot:p.rot+angle,speed:36}]);
    let peak=0,car;
    for(let i=0;i<50;i++){
      [car]=w.step([coast]);
      peak=Math.max(peak,project(car.pos).x);
    }
    assert.ok(peak>7.3 && peak<8);
    return car.speed;
  }
  assert.ok(hit(Math.PI/2)<0);
  assert.ok(hit(.55)>18);
  for(const speed of [16,36]){
    const w=world(t,[{...line(16),speed},line(23,.86)]);
    let peak=0,a,b;
    for(let i=0;i<52;i++){
      [a,b]=w.step([coast,coast]);
      peak=Math.max(peak,Math.abs(b.yawRate));
      for(const c of [a,b]) assert.ok(Math.hypot(c.velocity.x,c.velocity.y,c.velocity.z)<speed+1);
    }
    assert.ok(peak>1 && Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)>2);
    assert.ok(project(b.pos).s>26);
  }
});

test('the ramp launches into gravity and suspension settles on landing',t=>{
  for(const speed of [3,16,28]){
    const w=world(t,[{...line(117,-1.4),speed}],trial);
    let prior,air=0,height=0,car;
    for(let i=0;i<210;i++){
      [car]=w.step([gas]);
      if(!car.grounded) {
        air++;
        height=Math.max(height,project(car.pos).height);
        if(prior && !prior.grounded && project(car.pos).height>1.95)
          assert.ok(Math.abs(car.velocity.y-prior.velocity.y+dt*presets.B.gravity)<.01);
      }
      prior=car;
    }
    assert.ok(air>20 && height>2);
    assert.equal(car.grounded,4);
    assert.ok(Math.abs(project(car.pos).height)<.1);
  }
});

test('finish requires every directional gate and recovery uses the last safe pose',t=>{
  const p=new Progress(0);
  function cross(s) {p.update(line(s-.5));p.update(line(s+.5));}
  p.update(line(-1));
  cross(0);
  for(const s of course.gates.slice(1))cross(s);
  cross(total);
  assert.equal(p.laps,0);
  for(const s of course.gates)cross(s);
  cross(total);
  assert.equal(p.laps,1);
  const sim=new Simulation(R,true);
  t.after(()=>sim.dispose());
  sim.reset();
  sim.progress[0]=p;
  const below=line(100);
  sim.world.recover(0,{...below,y:below.y-5});
  sim.step(new Set(),1);
  const car=sim.current[0];
  assert.equal(car.laps,1);
  assert.ok(car.recovery>0 && Math.abs(car.speed)<.01 && Math.abs(car.x)<.05);
  assert.deepEqual(sim.frame(.5)[0].pos,{...car.pos});
});

test('all eight cars stay active and replay identically for one and two cameras',t=>{
  const sim=new Simulation(R,false);
  t.after(()=>sim.dispose());
  const race=new Race(sim);
  const snapshots=[];
  for(const panes of [1,2]){
    race.cameras=panes;
    race.reset();
    race.advance(0);
    for(let i=1;i<=340;i++){
      race.advance(i*100);
      assert.equal(race.racers.length,8);
      assert.ok(race.racers.every(car=>car.speed>10 && !car.recovery && Math.abs(car.x)<6));
      if(i%10===0){
        if(panes===1) snapshots.push(race.racers);
        else assert.deepEqual(race.racers,snapshots.shift());
      }
    }
    assert.ok(race.racers.every(car=>car.s>480));
  }
});

test('the benchmark records a full stall separately from discarded simulation time',()=>{
  const race=new Race();
  race.press('Enter');
  race.press('Enter');
  for(let now=0;now<=4000;now+=100) race.advance(now);
  const before=race.clock;
  race.advance(5000);
  assert.deepEqual(race.intervals,[1000]);
  assert.equal(race.dropped,750);
  assert.ok(Math.abs(race.clock-before-.25)<dt);
  race.interrupt();
  assert.equal(race.phase,'menu');
  assert.equal(race.dropped,0);
  assert.deepEqual(race.intervals,[]);
});
