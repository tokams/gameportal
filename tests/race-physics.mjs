import assert from 'node:assert/strict';
import {test} from 'node:test';
import R from '@dimforge/rapier3d-compat';
import {buildRoad,project,Progress} from '../public/fjord-run/road.js';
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

test('four independent contacts accelerate on flat ground and distinguish drag from grip',t=>{
  const flat={surfaces:{asphalt:[[[-50,0,50],[50,0,50],[50,0,-50],[-50,0,-50]]]}};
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
  run(100);
  race.release();
  const rejoined=run(225);
  assert.ok(Math.abs(rejoined.x)<3 && rejoined.speed>10 && !rejoined.recovery);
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
