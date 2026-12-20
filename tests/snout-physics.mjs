import {test} from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import {Hunt,home,result,scent} from '../games/snout-scouts/hunt.mjs';
import {deal} from '../games/snout-scouts/houses/sunpatch/deal.mjs';
await R.init();
const routes = {
  'kitchen-1': [[3.8,5.25]],
  'kitchen-2': [[1.95,4.94],[.97,4.73]],
  'kitchen-3': [[.68,2.9],[.68,1.67],[.93,.58]],
  'kitchen-4': [[4.47,2.02],[4.47,.70]],
  'dining-1': [[6.63,3.70]],
  'dining-2': [[8.15,4.94],[9.13,4.72]],
  'dining-3': [[8.10,1.12],[9.07,1.12]],
  'dining-4': [[7.95,1.74],[6.65,1.74],[6.65,1.09]],
  'study-1': [[11.95,5.34]],
  'study-2': [[13.75,4.61]],
  'study-3': [[12.23,.98],[11.18,.98]],
  'study-4': [[13.15,1.66],[14.4,1.66],[14.4,.62]],
  'lounge-1': [[2.55,10.27]],
  'lounge-2': [[4.99,8.22],[4.99,7.21]],
  'lounge-3': [[2.20,7.98],[.89,7.98]],
  'lounge-4': [[4.47,9.96],[4.5,11.3]],
  'hall-1': [[7.3,10.4]],
  'hall-2': [[8.8,11.45]],
  'hall-3': [[8.1,7.1],[9.12,6.88]],
  'hall-4': [[8,7.56],[6.66,7.56]],
  'bedroom-1': [[12.2,6.81]],
  'bedroom-2': [[11.08,9.87],[11.08,10.87]],
  'bedroom-3': [[13.85,7.03],[14.83,7.03]],
  'bedroom-4': [[13.15,11.14],[14.43,11.14]]
};
const settings={mode:'pack',seconds:180,finds:3};
function input(h,drive=0,turn=0){
  return {op:'input',drive,turn,live:true,at:h.tick+1};
}
function aim(h,d,item){
  const p=d.body.translation(),yaw=Math.atan2(item.x-p.x,p.z-item.z);
  for(let i=0;i<120;i++){
    const diff=yaw-d.yaw;
    const turn=Math.max(-1,Math.min(1,Math.atan2(Math.sin(diff),Math.cos(diff))*5));
    h.step([[input(h,0,turn)]]);
  }
}
function place(d,[x,z],y=0){d.body.setTranslation({x,y:y+.28,z},true);}
function target(h,slot){return {itemId:h.bindings[slot],slotId:slot};}
function run(h,n){for(let i=0;i<n;i++)h.step([]);}

for(const s of home.slots)test('Reach and collect '+s.id+' with a real shuffled binding',t=>{
  const h=new Hunt(settings,1,42);
  t.after(()=>h.dispose());
  const [d]=h.dogs;
  const [start,...steps]=routes[s.id];
  d.queue[0]=target(h,s.id);
  place(d,start);
  run(h,5);
  for(const [x,z] of steps){
    const p=d.body.translation(),dx=(x-p.x)/1.36,dz=(z-p.z)/1.36;
    assert.ok(Math.hypot(dx,dz)<=1);
    aim(h,d,{x,z});
    for(let i=0;i<45;i++){
      const drive=i>=3&&i<27?Math.hypot(dx,dz):0;
      h.step([[input(h,drive),...(!i?[{key:'jump'}]:[])]]);
    }
    const q=d.body.translation();
    assert.ok(Math.hypot(x-q.x,z-q.z)<.04,JSON.stringify(q));
  }
  const item=h.toys.get(s.id).translation();
  const cover=h.props.find(o=>o.slot===s.id);
  if(cover){
    aim(h,d,item);
    assert.equal(h.eligible(d),false);
    aim(h,d,cover.body.translation());
    h.step([[{key:'nudge'}]]);
    assert.ok(cover.next>h.tick);
    run(h,158);
  }
  aim(h,d,item);
  assert.equal(h.eligible(d),true);
  h.step([[{key:'grab',targetRev:1}]]);
  assert.equal(d.count,0);
  h.step([[{key:'grab',targetRev:0},{key:'grab',targetRev:0}]]);
  assert.equal(d.count,1);
  assert.deepEqual(h.claimed,[s.id]);
  assert.equal(h.toys.has(s.id),false);
});

test('last-tick finds precede timeout and cannot be repeated after a tied win',t=>{
  const h=new Hunt({...settings,mode:'versus',finds:1},2,41);
  t.after(()=>h.dispose());
  for(const [i,slot] of ['hall-1','kitchen-1'].entries()){
    const dog=h.dogs[i];
    dog.queue=[target(h,slot)];
    place(dog,routes[slot][0]);
    dog.yaw=i===0?-Math.PI/2:Math.PI/2;dog.pitch=-.42;
  }
  run(h,4);
  h.tick=10799;
  const actions=h.dogs.map(()=>[{key:'grab',targetRev:0}]);
  h.step(actions);h.step(actions);
  assert.equal(h.tick,10800);
  assert.deepEqual(h.end.winners,[0,1]);
  assert.equal(h.end.complete,true);
  assert.deepEqual(result('versus',[2,2,1],3,true).winners,[0,1]);
  assert.deepEqual(result('versus',[0,0],1,true).winners,[]);
  assert.equal(result('pack',[3,2],3,false),null);
  assert.equal(result('pack',[3,3],3,true).complete,true);
});

test('a table blocks grabs, held motion expires, recovery is deliberate and cannot reset progress',t=>{
  const h=new Hunt(settings,1,43);
  t.after(()=>h.dispose());
  const [d]=h.dogs;
  d.queue[0]=target(h,'dining-4');
  place(d,[6.65,.77]);run(h,3);
  const cover=h.props.find(p=>p.slot==='dining-4');
  cover.body.setTranslation({x:8,y:.5,z:4},true);
  aim(h,d,h.toys.get('dining-4').translation());
  assert.equal(h.eligible(d),false);
  h.step([[{key:'jump'}]]);run(h,12);
  assert.ok(d.body.translation().y<.43);
  place(d,[8,9]);run(h,10);
  h.step([[input(h,1)]]);
  run(h,30);
  assert.ok(d.speed<.001);
  h.step([[{key:'recover'},input(h)]]);run(h,62);
  assert.equal(d.snap,0);
  h.step([[{key:'recover'},input(h)]]);
  for(let i=0;i<60;i++)h.step([[input(h)]]);
  assert.equal(d.snap,1);
  assert.equal(d.count,0);
});

test('all effort tiers deal without replacement, and a wall never gives a hot scent',()=>{
  for(let seed=0;seed<128;seed++){
    const queues=deal(home,seed);
    assert.equal(new Set(queues.flat().map(e=>e.itemId)).size,24);
    for(const q of queues)assert.equal(new Set(q.map(e=>e.room)).size,3);
  }
  assert.notEqual(scent({x:6.1,y:.28,z:.5},{x:5.8,y:0,z:.5,room:'kitchen'}),'hot');
});

test('analog drive, independent turning, braking and auto pitch follow real motion',t=>{
  const h=new Hunt(settings,1,1),[d]=h.dogs;
  t.after(()=>h.dispose());
  const at=d.body.translation();
  for(let i=0;i<10;i++)h.step([[input(h,0,1)]]);
  assert.ok(d.yaw>.3&&d.yaw<.5);
  assert.ok(Math.abs(d.body.translation().x-at.x)<.002);
  for(let i=0;i<8;i++)h.step([[input(h,.3,0)]]);
  assert.ok(d.speed>.9&&d.speed<1.1);
  const yaw=d.yaw;
  for(let i=0;i<10;i++)h.step([[input(h,1,-.5)]]);
  assert.ok(d.speed>3&&d.yaw<yaw);
  h.step([[input(h)]]);
  assert.ok(d.speed>1&&d.speed<3.4);
  run(h,9);
  const p=d.body.translation();
  for(let i=0;i<10;i++)h.step([[input(h,-.5)]]);
  assert.ok(d.body.translation().z>p.z);
  run(h,40);
  place(d,[.68,2.9]);aim(h,d,{x:.68,z:1.67});
  assert.ok(d.pitch>0);
  place(d,routes['kitchen-1'][0]);
  aim(h,d,h.toys.get('kitchen-1').translation());
  assert.ok(d.pitch<-.25);
});

test('paws plant at ground speed in walk and run, then lift for the return',async()=>{
  const {paw}=await import('../public/snout/gait.js');
  for(const [stride,duty] of [[.475,.55],[.785,.34]]){
    const [a]=paw(.1,stride,duty,.05),[b,y]=paw(.2,stride,duty,.05);
    assert.ok(Math.abs(b-a-stride*.1)<1e-6);
    assert.equal(y,0);
    assert.ok(paw((1+duty)/2,stride,duty,.05)[1]>.04);
    assert.deepEqual(paw(-.25,stride,duty,.05),paw(.75,stride,duty,.05));
  }
});
