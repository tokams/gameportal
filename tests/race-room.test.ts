import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Voice} from '../server/voice.ts';
import {raceGame,RaceMatch} from '../games/race/server.ts';
import {RaceLobby,defaults} from '../games/race/lobby.ts';
import {decodeWorld} from '../public/fjord-run/world.js';
import {itinerary,islandPilot} from '../public/fjord-run/navigation.js';
import {setup,inbox} from './fixtures.ts';

const members=[1,1,1,2,3,3].map((room,slot)=>({room,slot,avatar:slot,online:true,id:'p'+slot,name:'Driver '+slot}));
const screens=[1,2,3].map(number=>({number,online:true}));
const host={host:true,display:1},guest={host:false,display:2};
const phone=(i:number)=>({host:false,player:'p'+i});

test('only the host configures Race and every phone has an independent garage and local seat',()=>{
  const l=new RaceLobby();
  l.sync(members,screens);
  assert.equal(l.drivers.length,5);
  assert.equal(l.bots,3);
  assert.equal(l.ready,false);
  assert.equal(l.change(guest,{op:'step',key:'laps',dir:1}),false);
  assert.equal(l.change(guest,{op:'name',name:'Gdańsk'}),true);
  assert.equal(l.change(phone(0),{op:'role',id:'p1'}),false);
  assert.equal(l.change(host,{op:'role',id:'p2'}),false);
  assert.equal(l.change(host,{op:'role',id:'p1'}),true);
  assert.equal(l.change(phone(2),{op:'role',id:'p2'}),true);
  for(const e of l.drivers)l.change({host:false,player:e.id},{op:'ready'});
  assert.ok(l.ready);
  assert.equal(l.change(phone(0),{op:'equip',build:{...defaults(0),paint:8}}),false);
  assert.equal(l.change(phone(0),{op:'equip',build:{...defaults(0),body:'arrow'}}),true);
  assert.equal(l.ready,false);
  assert.equal(l.grid()[0].build.kmh,102);
  assert.equal(l.grid().length,8);
  l.change(host,{op:'step',key:'mode',dir:-1});
  assert.equal(l.settings.mode,'roam');
  assert.equal('laps' in l.options,false);
  assert.equal(l.change(host,{op:'step',key:'opponents',dir:1}),false);
  assert.equal(l.bots,0);
  l.change(host,{op:'step',key:'mode',dir:-1});
  assert.equal(l.settings.track,'seaSky');
  assert.equal(l.settings.laps,1);
});

test('displays acknowledge only their own match and a failed load reopens the room',async t=>{
  const {room,send,tv,join}=setup([raceGame]);
  t.after(()=>room.shutdown());
  const a=join(0);
  send(tv,'select',{game:'race'});
  send(a,'configure',{input:{op:'ready'}});
  send(tv,'start');
  const {match}=tv.view();
  assert.ok(match);
  send(a,'configure',{input:{op:'equip',build:defaults(4)}});
  assert.equal(tv.view().setup.entries[0].build.paint,0);
  room.dispatch(a.peer,{type:'displayGame',match,input:{op:'loaded'}},100);
  room.dispatch(tv.peer,{type:'displayGame',match:match+'x',input:{op:'loaded'}},200);
  assert.deepEqual(tv.view().loaded,[]);
  room.dispatch(tv.peer,{type:'displayGame',match,input:{op:'failed'}},300);
  room.tick(400);
  assert.equal(tv.view().phase,'lobby');
  assert.equal(tv.view().setup.failure,'loadFailed');
  assert.equal(a.view().setup.entries[0].ready,false);
});

test('a driver loses the microphone grant while TV playback and spectator uplinks stay connected',()=>{
  const voice=new Voice({online:true,send(){},open(){},close(){}},'race');
  const a=inbox(),b=inbox(),p=inbox(),q=inbox();
  const displays=[{number:1,peer:a.peer},{number:2,peer:b.peer}];
  const phones=[p,q].map(({peer},i)=>({room:displays[i],peer,player:members[i]}));
  voice.sync(displays,phones,0);
  const id=p.latest().routes[0].id,downlink=a.latest().routes[0].id;
  voice.input(p.peer,{type:'voice',id,seq:1,op:'select'},1);
  voice.sync(displays,phones,2,id=>id!=='p0');
  assert.equal(p.latest().listenOnly,true);
  assert.deepEqual(p.latest().routes,[]);
  assert.equal(a.latest().routes[0].id,downlink);
  assert.ok(q.latest().routes[0].id);
  assert.deepEqual(b.latest().speakers,[]);
  voice.sync(displays,phones,3);
  assert.equal(p.latest().listenOnly,false);
  assert.notEqual(p.latest().routes[0].id,id);
});

test('one physical race waits for all TVs, handles stale inputs, finishes drivers separately and ranks them', {timeout:60000},async t=>{
  const bytes=gunzipSync(readFileSync(new URL('../public/fjord-run/island-solvik.gz',import.meta.url)));
  const w=decodeWorld(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  const course=itinerary(w,w.routes[0]);
  const lobby=new RaceLobby();
  lobby.sync(members.slice(0,3),screens);
  for(const id of [0,1])lobby.change(phone(id),{op:'ready'});
  for(const key of ['laps','laps','opponents'])lobby.change(host,{op:'step',key,dir:-1});
  const match=new RaceMatch(lobby,0);
  t.after(()=>match.dispose());
  match.displayAction(1,{op:'loaded'});
  match.displayAction(2,{op:'loaded'});
  while(!match.publicView(0).frame){
    assert.notEqual(match.advance(4000),'expired');
    await setImmediate();
  }
  assert.equal(match.publicView(4000).phase,'loading');
  match.displayAction(3,{op:'loaded'});
  match.advance(4000);
  assert.equal(match.publicView(4000).clock,-3000);
  assert.equal(match.canSpeak('p2'),true);
  assert.equal(match.canSpeak('p0'),false);
  match.handleAction('p1',{op:'input',gas:true,brake:false,steer:0,live:true},4000);
  let watched=false;
  for(let tick=0;tick<14000 && !match.finished;tick+=6){
    const now=7000+tick*1000/60+.01;
    match.advance(now);
    while(!match.finished && match.publicView(now).frame!.tick<tick){
      await setImmediate();
      assert.notEqual(match.advance(now),'expired');
    }
    const state=match.publicView(now),frame=state.frame!;
    if(tick===120)assert.ok(Math.abs((frame.cars[1] as {speed:number}).speed)<.3);
    if(frame.finished.includes(0) && !frame.finished.includes(1) && !watched){
      watched=true;
      assert.equal(match.canSpeak('p0'),true);
      assert.equal(match.canSpeak('p1'),false);
      assert.equal(match.handleAction('p0',{op:'follow',dir:1},now),'changed');
      assert.equal(match.playerView('p0',now).follow.p0,1);
    }
    for(const [i,car] of frame.cars.entries()){
      if(frame.finished.includes(i) || (i===1 && tick<720))continue;
      const input=islandPilot({...car,yawRate:0,build:state.grid[i].build},[],course,.68);
      match.handleAction('p'+i,{op:'input',gas:input.throttle>.5,steer:input.steer,brake:input.brake,live:true},now);
    }
  }
  assert.ok(watched);
  assert.equal(match.finished,true);
  assert.deepEqual(match.publicView(0).frame!.order,[0,1]);
  assert.ok(match.publicView(0).rows!.every(row=>'time' in row && typeof row.time==='number'));
  assert.ok(lobby.ready);
  lobby.reopen(true);
  assert.equal(lobby.settings.track,'orchardRun');
  assert.equal(lobby.ready,false);
});

test('the room preserves the grid on rematch and unlocks the map and garage after results',{timeout:60000},async t=>{
  const {tv,room,join,send}=setup([raceGame]);
  t.after(()=>room.shutdown());
  const p=join(0);
  send(tv,'select',{game:'race'});
  const bytes=gunzipSync(readFileSync(new URL('../public/fjord-run/island-solvik.gz',import.meta.url)));
  const w=decodeWorld(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  const course=itinerary(w,w.routes[0]);
  for(const key of ['laps','laps','opponents'])send(tv,'configure',{input:{op:'step',key,dir:-1}});
  send(p,'configure',{input:{op:'equip',build:{...defaults(0),helmet:5}}});
  send(p,'configure',{input:{op:'ready'}});
  let now=100;
  async function race(){
    send(tv,'start',{},now);
    const {match,grid}=tv.view();
    assert.equal(grid[0].build.helmet,5);
    room.dispatch(tv.peer,{type:'displayGame',match,input:{op:'loaded'}},now);
    now+=4000;
    while(tv.view().phase==='loading'){
      room.stream(now);
      await setImmediate();
    }
    assert.equal(tv.view().phase,'countdown');
    now+=3000;
    for(let n=0;n<2400 && tv.view().phase!=='scores';n++){
      room.stream(now);
      while(tv.latest().type!=='raceFrame' && tv.view().phase!=='scores'){
        await setImmediate();
        room.stream(now);
        assert.ok(tv.view().match);
      }
      if(tv.view().phase==='scores')break;
      const frame=tv.packets.pop()!.frame;
      const input=islandPilot({...frame.cars[0],yawRate:0,build:grid[0].build},[],course,.68);
      send(p,'game',{match,input:{op:'input',gas:input.throttle>.5,brake:input.brake,steer:input.steer,live:true}},now);
      now+=100;
    }
    assert.equal(tv.view().phase,'scores');
    assert.equal(tv.view().canStart,true);
    assert.equal(tv.view().rows[0].time,p.view().rows[0].time);
    return match;
  }
  const first=await race(),second=await race();
  assert.notEqual(first,second);
  send(tv,'nextTrack',{},now);
  assert.equal(tv.view().setup.settings.track,'orchardRun');
  assert.equal(tv.view().setup.focus,'track');
  assert.equal(p.view().setup.entries[0].ready,false);
  assert.equal(p.view().setup.entries[0].build.helmet,5);
  assert.equal(tv.view().match,undefined);
});
