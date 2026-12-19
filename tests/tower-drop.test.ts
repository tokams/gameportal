import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {tower} from '../games/tower-drop/server.ts';
import {setup,inbox} from './fixtures.ts';

function session(count=2){
  const fixture=setup([tower]);
  const {send,tv,join,room}=fixture;
  const phones=Array.from({length:count},(_,i)=>join(i));
  send(tv,'select',{game:tower.id});
  function configure(input:object){send(tv,'configure',{input});}
  const view=tv.view;
  const active=()=>phones[view().p];
  const input=()=>({op:'drop',turnId:view().turnId,inputId:randomUUID()});
  function release(now:number,command:object=input(),sender=active()){
    send(sender,'game',{match:view().match,input:command},now);
  }
  function settle(start:number){
    let at=start;
    while(view().phase==='fall' && at<start+6200)room.stream(at+=50);
    assert.equal(view().phase,'feedback');
    return at;
  }
  return {...fixture,phones,view,configure,active,release,input,settle};
}

test('only the host can configure the tower, and a roster change adjusts an unattainable goal',()=>{
  const {tv,view,configure,send,phones,join,room}=session();
  const mixed={op:'mode',value:'mixed'};
  send(phones[0],'configure',{input:mixed});
  assert.equal(view().settings.mode,'identical');
  configure(mixed);
  configure({op:'limit',step:1});
  assert.equal(view().settings.limit,4);
  join(2);
  assert.equal(view().settings.limit,6);
  assert.equal(view().setup.adjusted,true);
  configure({op:'variant',value:'unknown'});
  assert.equal(tv.latest().key,'error');
  assert.equal(view().settings.variant,'classic');
  send(tv,'start',{},20);
  send(tv,'configure',{input:{op:'limit',step:1}},21);
  assert.equal(view().settings.limit,6);
  room.shutdown();
});

for(const latency of [0,40,100])test('a calibrated press at '+2*latency+' ms RTT scores once and ignores stale inputs',()=>{
  const {tv,view,room,phones,send,active,input,release,settle}=session();
  send(tv,'start',{},100);
  const cmd=input();
  const builder=active();
  Object.defineProperty(builder.peer,'latency',{value:latency});
  const other=phones.find(p=>p!==builder)!;
  release(3000,cmd);
  assert.equal(view().phase,'count');
  room.stream(3100);
  release(3900,cmd,other);
  release(4000,{...cmd,x:0});
  assert.equal(view().phase,'aim');
  const at=4165+latency;
  release(at,cmd);
  release(at+1);
  assert.equal(view().releasedAt,4165);
  const done=settle(at+1);
  assert.equal(view().result.points,100);
  assert.equal(view().rows[0].attempts,1);
  assert.equal(view().poses.length,1);
  assert.ok(!builder.packets.some(p=>p.type==='towerFrame'));
  room.stream(done+1200);
  assert.equal(active(),other);
  release(done+1300,cmd);
  assert.equal(view().phase,'aim');
  room.shutdown();
});

test('a measured in-window press can arrive late, then a timeout leaves the tower alone',()=>{
  const {tv,view,room,send,active,release,settle}=session();
  send(tv,'start',{},100);
  room.stream(3100);
  Object.defineProperty(active().peer,'latency',{value:100});
  release(13180);
  assert.equal(view().phase,'fall');
  const done=settle(13180);
  room.stream(done+1200);
  const {deadline,poses}=view();
  release(deadline);
  assert.equal(view().phase,'aim');
  room.stream(deadline+120);
  assert.equal(view().result.kind,'timeout');
  assert.equal(view().result.points,-25);
  assert.deepEqual(view().poses,poses);
  room.shutdown();
});

test('exit confirmation and an offline builder preserve the swing, then a cut survives resync',()=>{
  const {tv,view,room,send,active,configure,release,settle,phones}=session(3);
  configure({op:'variant',value:'breakaway'});
  send(tv,'start',{},100);
  room.stream(3100);
  const builder=active();
  room.disconnect(builder.peer,3500);
  assert.equal(view().paused,true);
  send(tv,'requestExit',{},3600);
  send(tv,'cancelExit',{},5600);
  assert.equal(view().time,3500);
  const returned=inbox();
  assert.equal(room.resume(builder.key(),returned.peer,6500),undefined);
  assert.equal(view().time,3500);
  assert.equal(view().paused,false);
  phones[view().p]=returned;
  release(7230);
  room.disconnect(returned.peer,7300);
  assert.equal(view().paused,false);
  for(let at=7350;at<=7800;at+=50)room.stream(at);
  send(tv,'sync',{},7800);
  const {fracture,poses}=view();
  assert.ok(fracture && fracture.keptWidth>2.5 && fracture.keptWidth<2.7);
  assert.equal(poses[0].width,fracture.keptWidth);
  send(tv,'requestExit',{},7810);
  send(tv,'cancelExit',{},9810);
  assert.equal(view().fracture.tick,fracture.tick);
  const done=settle(9810);
  assert.equal(view().rows.find((r:Record<string,unknown>)=>r.id===returned.view().self).attempts,1);
  room.stream(done+1200);
  assert.ok(Math.abs(view().width-fracture.keptWidth)<.01);
  room.shutdown();
});

test('60 second seat expiry skips future attempts and reopens setup below two builders',()=>{
  const {tv,room,view,active,send}=session(3);
  send(tv,'start',{},100);
  room.stream(3100);
  const absent=active();
  room.disconnect(absent.peer,3500);
  room.tick(63499);
  assert.equal(view().paused,true);
  room.tick(63500);
  assert.equal(room.resume(absent.key(),inbox().peer,63501),'lost');
  assert.equal(view().paused,false);
  assert.equal(view().rows.at(-1).departed,true);
  assert.equal(view().rows.at(-1).attempts,0);
  assert.equal(view().players.length,2);
  room.disconnect(active().peer,64000);
  room.tick(124000);
  assert.equal(view().phase,'lobby');
  assert.equal(view().canStart,false);
  room.shutdown();
});

test('a settled height ends a mixed match, sharing a win and rotating the replay starter',()=>{
  const {tv,room,send,view,configure,release,settle}=session();
  configure({op:'mode',value:'mixed'});
  configure({op:'limit',step:1});
  send(tv,'start',{},100);
  const first=view();
  room.stream(3100);
  let now=3100;
  for(let i=0;i<6 && view().phase==='aim';i++){
    release(now+1065);
    const done=settle(now+1065);
    assert.equal(view().result.points,100);
    now=done+1200;
    room.stream(now);
  }
  assert.equal(view().phase,'scores');
  assert.equal(view().end,'height');
  assert.deepEqual(view().rows.map((r:{rank:number})=>r.rank),[1,1]);
  assert.ok(view().roof.y>=3.99);
  send(tv,'start',{},now+10);
  assert.notEqual(view().match,first.match);
  assert.equal(view().p,first.next);
  assert.equal(view().phase,'count');
  assert.deepEqual(view().poses,[]);
  assert.equal(view().peak,0);
  assert.equal(view().settings.mode,'mixed');
  room.shutdown();
});
