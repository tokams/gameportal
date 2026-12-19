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
import {LocalRace} from '../public/fjord-run/local-race.js';
import {Circuit} from '../public/fjord-run/events.js';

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

test('a centred side impact and sustained dry wall contact do not spin the tread',t=>{
  const side=world(t,[{x:0,y:0,z:0,rot:0},{x:-3.4,y:0,z:0,rot:Math.PI/2,speed:11}],flat);
  const wall=world(t,[{x:0,y:0,z:0,rot:0}],{surfaces:{...flat.surfaces,
    wall:[[[-10,0,-3],[10,0,-3],[10,4,-3],[-10,4,-3]]]}});
  let car;
  for(let i=0;i<12;i++) [car]=side.step([coast,coast]);
  assert.ok(car.sideSpeed>5 && Math.abs(car.speed)<.01);
  assert.ok(car.angles.every(n=>n===0));
  for(let i=0;i<240;i++) [car]=wall.step([gas]);
  assert.ok(Math.abs(car.speed)<.01 && car.rates.every(n=>Math.abs(n)<.01));
});

function local(t,mode,count=2){
  const race=new LocalRace(R,mode);
  t.after(()=>race.sim.dispose());
  if(count===2)race.press('ArrowRight');
  for(let id=0;id<count;id++){
    assert.equal(race.editor,id);
    race.choose(race.rows.findIndex(([name])=>name==='ready'));
  }
  return race;
}
function ticks(race,n) {
  for(let i=0;i<n;i++)race.tick();
}

test('sprint locks the grid, measures each launch from its own input, brakes and swaps only builds',t=>{
  const race=local(t,'sprint');
  race.seats[0].build=equipment('sprintBody','grip');
  race.seats[1].build=equipment('arrow','speedTyres');
  race.start();
  const {sim}=race,grid=structuredClone(sim.current);
  const [a,b]=race.event.rows;
  race.press('ArrowUp');
  ticks(race,180);
  assert.equal(race.lights,'go');
  assert.equal(race.clock,0);
  assert.deepEqual(structuredClone(sim.current),grid);
  ticks(race,30);
  assert.ok(sim.current[0].speed>2);
  assert.equal(a.reaction,0);
  assert.equal(b.reaction,null);
  assert.ok(Math.abs(sim.current[1].speed)<.001 && sim.current[1].angles.every(a=>a===0));
  race.press('KeyW');
  ticks(race,600);
  assert.equal(b.reaction,.5);
  assert.ok(a.time>10 && a.time<10.3 && b.time===null);
  assert.ok(a.speed>96 && a.speed<97 && sim.current[0].speed*3.6<a.speed);
  const first=structuredClone(a);
  ticks(race,280);
  assert.deepEqual(a,first);
  assert.equal(race.phase,'results');
  assert.ok(b.time>10.7 && b.time<11 && b.speed>102);
  assert.ok(a.sixty<b.sixty && b.sixty<3.8 && a.ninety<b.ninety);
  for(const car of sim.current)assert.ok(Math.abs(car.speed)<.05 && car.s>220 && car.s<260);
  race.press('ArrowRight');
  race.press('Enter');
  assert.deepEqual(race.seats.map(s=>[s.build.kmh,s.auto]),[[103,true],[97,false]]);
  assert.equal(race.lights,3);
  assert.ok(sim.current.every((c,i)=>c.build===race.seats[i].build && c.angles.every(x=>x===0)));
  assert.equal(race.keys.size,0);
  assert.ok(race.event.rows.every(r=>r.time===null && r.reaction===null));
});

test('an off-road sprint is DNF without invented splits and retries from rest',t=>{
  const race=local(t,'sprint',1);
  race.press('ArrowLeft');
  ticks(race,400);
  assert.equal(race.phase,'results');
  const [row]=race.event.rows;
  assert.ok(row.dnf && row.time===null && row.sixty===null && row.ninety===null);
  race.press('Enter');
  race.press('ArrowRight');
  ticks(race,201);
  race.press('KeyR');
  assert.equal(race.lights,3);
  assert.equal(race.event.rows[0].dnf,false);
  assert.equal(race.sim.current[0].s,0);
});

test('two control owners share one clock and pausing clears held input without catching up',t=>{
  const race=local(t,'quick');
  const {sim}=race;
  race.press('ArrowRight');
  race.press('KeyA');
  race.press('KeyW');
  ticks(race,186);
  assert.ok(sim.current[0].steer>0 && sim.current[1].steer<0);
  assert.equal(race.clock,.1);
  const pose=sim.frame(.5);
  assert.deepEqual(sim.frame(.5),pose);
  race.interrupt();
  assert.equal(race.keys.size,0);
  race.advance(10000);
  race.press('Enter');
  race.advance(30000);
  assert.equal(race.clock,.1);
  assert.equal(race.sim.input(1,race.keys,false).throttle,0);
  race.press('ArrowUp');
  ticks(race,1);
  assert.ok(race.clock>.1);
});

test('30 and 60 Hz frames and a second view leave wheel motion and countdown identical',t=>{
  const solo=local(t,'sprint',1),split=local(t,'sprint',2);
  for(const [race,hz] of [[solo,30],[split,60]]){
    for(let i=0;i<=hz*5;i++)race.advance(i*1000/hz);
    assert.equal(race.clock,2);
    assert.equal(race.views.length,race.count);
  }
  assert.deepEqual(solo.sim.current[0].angles,split.sim.current[0].angles);
  assert.deepEqual(solo.sim.current[0].pos,split.sim.current[0].pos);
});

test('a fall into traffic resets only that driver on a clear lane and keeps the clock running',t=>{
  const race=local(t,'quick');
  ticks(race,180);
  const {sim}=race;
  const {pose}=sim.progress[0].safe;
  sim.world.recover(1,pose);
  sim.world.recover(0,{...pose,y:pose.y-6});
  race.press('ArrowRight');
  race.press('KeyW');
  race.tick();
  const [a,b]=sim.current;
  assert.ok(a.recovery>0 && !b.recovery && race.clock===dt);
  assert.ok(Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)>3);
  assert.ok(!race.keys.has('ArrowRight') && race.keys.has('KeyW'));
  assert.deepEqual(sim.previous[0],a);
  assert.ok(a.angles.every(v=>!v) && !a.steer && a.heading===a.yaw);
  assert.equal(sim.progress[0].next,-1);
});

test('a grid start, bounded gates and three forward crossings are required',()=>{
  const p=new Progress(-3,0,true);
  p.update(line(-.5));
  p.update(line(.5,8.5));
  p.update(line(-.5));
  assert.equal(p.next,-1);
  assert.equal(p.update(line(.5)).crossing.start,true);
  assert.equal(p.laps,0);
  p.update(line(-.5));
  assert.equal(p.next,0);
  p.update(line(course.gates[1]));
  assert.ok(p.distance<=course.gates[0]);
  for(let lap=1;lap<=3;lap++){
    for(const s of [...course.gates,0]){
      p.update(line(s-.4));
      p.update(line(s+.4));
    }
    assert.equal(p.laps,lap);
  }
});

test('finishes in the same step sort by crossing fraction then grid ID and stay frozen',t=>{
  const {event,sim}=local(t,'quick');
  for(const [id,fraction] of [.8,.2,.2].entries()){
    const car=sim.current[id];
    const p=sim.progress[id];
    for(let i=0;i<3;i++)for(const s of [0,...course.gates]){
      p.update(line(s-.5));p.update(line(s+.5));
    }
    p.update(line(-fraction));
    car.crossing=p.update(line(1-fraction)).crossing;
    car.laps=p.laps;
    event.rows[id].lapStart=60;
  }
  event.score(95);
  assert.deepEqual(event.finished,[1,2,0]);
  const rows=structuredClone(event.rows.slice(0,3));
  assert.equal(rows[0].rank,3);
  assert.ok(rows[0].time>rows[1].time && rows[0].time<95+dt);
  assert.ok(rows[1].best>35 && rows[1].best<35+dt);
  assert.ok(!event.score(120));
  assert.deepEqual(event.rows.slice(0,3),rows);
  assert.ok(event.score(125));
});

test('only the finished seat spectates, grace waits for P2 and rematch rebuilds the grid',t=>{
  const race=local(t,'quick');
  const {sim,event}=race;
  ticks(race,180);
  function approach(id) {
    const p=sim.progress[id];
    for(let i=0;i<3;i++)for(const s of [0,...course.gates]){
      p.update(line(s-.5));p.update(line(s+.5));
    }
    const pose=line(-.08,id?2:-2);
    sim.world.recover(id,pose);
    p.update(pose);
    event.rows[id].lapStart=0;
  }
  approach(0);
  ticks(race,18);
  assert.equal(sim.current[0].active,false);
  assert.equal(race.remaining,null);
  const target=race.follow[0];
  race.press('ArrowRight');
  assert.ok(race.follow[0]!==target && sim.current[race.follow[0]].active);
  assert.equal(race.follow[1],1);
  race.press('KeyW');
  approach(1);
  ticks(race,18);
  assert.ok(event.rows[1].time>event.rows[0].time);
  assert.equal(race.remaining,30);
  race.press('Enter');
  assert.equal(race.phase,'results');
  assert.equal(event.order.length,8);
  assert.equal(event.rows.filter(r=>r.time===null).length,6);
  race.press('Enter');
  assert.equal(race.lights,3);
  assert.deepEqual(race.follow,[0,1]);
  assert.equal(race.remaining,null);
  assert.equal(race.event.finished.length,0);
  assert.ok(sim.current.every(c=>c.active && !c.laps && !c.speed && !c.steer && c.s<0 && c.angles.every(a=>!a)));
  assert.deepEqual(sim.previous,sim.current);
});

test('all eight race drivers complete three laps without a reset',t=>{
  const sim=new Simulation(R,false);
  t.after(()=>sim.dispose());
  const event=new Circuit(sim,[]),keys=new Set();
  let done=false;
  for(let i=0;!done && i<60*150;i++){
    done=event.step(keys,i*dt);
    assert.ok(sim.current.every(c=>!c.recovery));
  }
  assert.ok(done && new Set(event.finished).size===8);
  assert.ok(sim.current.every(c=>c.laps===3 && !c.active));
  const order=event.order.map(id=>event.rows[id]);
  assert.ok(order.every((row,i)=>row.rank===i+1 && row.best>0 && (!i || row.time>=order[i-1].time)));
});
