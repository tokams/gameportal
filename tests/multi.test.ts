import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import WebSocket from 'ws';
import {createPortal} from '../server/main.ts';
import {Room,action} from '../server/room.ts';
import {games} from '../server/registry.ts';
import {inbox} from './fixtures.ts';
import {Voice,mediaIdentity} from '../server/voice.ts';

test('each site challenges its own media forwarder and rejects foreign origins and invalid proofs', {timeout:5000},async t=>{
  const dev='https://dev-gameportal.hereme.no',prod='https://gameportal.hereme.no';
  const devKey=mediaIdentity(dev),prodKey=mediaIdentity(prod);
  assert.ok(devKey && prodKey && !devKey.equals(prodKey));
  assert.equal(mediaIdentity('https://example.org'),undefined);
  for(const [origin,foreign] of [[dev,prod],[prod,dev]]){
    const server=createPortal(origin,'test',games).listen(0,'127.0.0.1');
    t.after(()=>{server.close()});
    await once(server,'listening');
    const address=server.address();
    assert.ok(address && typeof address!=='string');
    const url='ws://127.0.0.1:'+address.port+'/media';
    await assert.rejects(once(new WebSocket(url,{origin:foreign}),'open'),/403/);
    const socket=new WebSocket(url,{origin});
    t.after(()=>socket.terminate());
    const [packet]=await once(socket,'message');
    assert.match(JSON.parse(packet.toString()).challenge,/^[a-f0-9-]{36}$/);
    socket.send(JSON.stringify({signature:Buffer.alloc(64).toString('base64')}));
    assert.equal((await once(socket,'close'))[0],1008);
  }
});

type Client=ReturnType<typeof inbox>;
function network(){
  const pairs=new Map();
  let digits=100000,now=1;
  function create(){
    const tv=inbox();
    const room=new Room('https://example.org',tv.peer,now,()=>String(++digits),'en',games,pairs);
    return {tv,room};
  }
  const {tv,room}=create();
  function send(who:Client,type:string,fields:object={},session=room){
    session.dispatch(who.peer,action.parse({type,rev:who.view().rev,...fields}),++now);
  }
  function pair(){
    const remote=create();
    send(tv,'inviteTV');
    const {code}=tv.view().pairing;
    send(remote.tv,'pair',{code},remote.room);
    const {phrase,request}=tv.view().pairing;
    assert.ok(phrase);
    assert.equal(remote.tv.view().pairing.phrase,phrase);
    assert.equal(remote.tv.view().rooms.length,1);
    return {remote,code,request,count:0};
  }
  function link(){
    const {remote,request,count}=pair();
    send(remote.tv,'confirmTV',{request,count},remote.room);
    assert.equal(remote.room.closed,false);
    send(tv,'approveTV',{request,count});
    send(remote.tv,'confirmTV',{request,count},remote.room);
    assert.ok(remote.room.closed);
    return remote.tv;
  }
  function join(d:Client,id:number,qr=false){
    const p=inbox();
    assert.equal(room.resolve(qr?{key:d.view().link.split('.').at(-1)}:{code:d.view().code},p.peer,++now),undefined);
    assert.equal(p.view().localRoom,d.view().localRoom);
    send(p,'join',{name:'Name'+id,avatar:id});
    return p;
  }
  return {room,tv,create,send,link,join,pair};
}

test('Category Rush preserves a round after guest departure while two players remain',()=>{
  const {room,tv,send,link,join}=network();
  const guest=link(),other=link();
  join(tv,0);
  join(guest,1);
  join(other,2);
  send(tv,'select',{game:'category-rush'});
  send(tv,'start');
  const match=tv.view().match;
  assert.ok(match);
  assert.equal(guest.view().match,match);
  assert.equal(guest.view().host,false);
  send(tv,'removeTV',{room:2,count:1});
  room.tick(4000);
  assert.equal(other.view().match,match);
  assert.equal(other.view().phase,'play');
  assert.deepEqual(other.view().ranking.map((p:{name:string})=>p.name),['Name0','Name2']);
  room.dispatch(tv.peer,action.parse({type:'removeTV',room:3,count:1,rev:tv.view().rev}),4001);
  assert.equal(tv.view().phase,'lobby');
});

test('approval is bound to one request, cancellation and expiry preserve both sessions',()=>{
  const {room,tv,pair,send,create}=network();
  const {remote,request,code,count}=pair();
  const old=remote.tv.view().link;
  send(tv,'cancelTV',{request,count});
  assert.equal(remote.tv.view().link,old);
  send(remote.tv,'pair',{code},remote.room);
  assert.equal(remote.tv.latest().key,'badCode');
  const second=pair();
  send(tv,'approveTV',{request,count});
  assert.equal(second.remote.tv.view().pairing.approved,false);
  const another=create();
  send(another.tv,'pair',{code:second.code},another.room);
  assert.equal(another.tv.latest().key,'badCode');
  room.tick(300100);
  assert.equal(second.remote.tv.view().pairing,undefined);
  assert.ok(!room.closed && !second.remote.room.closed);
});

test('stable TV and seat membership, room-specific invitations, guest permissions and last seat',()=>{
  const {room,tv,link,join,send}=network();
  const b=link(),c=link(),d=link();
  const first=join(tv,0);
  join(tv,1);join(tv,2);join(b,3,true);join(b,4);const last=join(c,5,true);
  for(const screen of [tv,b,c,d]) assert.equal(screen.view().players.length,6);
  send(b,'select',{game:games[0].id});
  send(c,'reset');
  send(c,'end');
  assert.equal(tv.view().phase,'browse');
  const before=c.view().link;
  const old=b.view().code;
  send(tv,'removeTV',{room:2,count:1});
  assert.equal(tv.latest().key,'stale');
  send(tv,'removeTV',{room:2,count:2});
  assert.equal(room.resolve({code:old},inbox().peer,100),'badCode');
  const e=link();
  assert.equal(e.view().localRoom,5);
  assert.equal(c.view().link,before);
  assert.equal(last.view().players.at(-1).slot,5);
  assert.equal(first.view().localRoom,1);
  join(e,3);join(e,4);join(c,6);
  const pending=inbox();
  room.resolve({code:c.view().code},pending.peer,101);
  join(tv,7);
  send(pending,'join',{avatar:8,name:'Late'});
  assert.equal(pending.latest().key,'closed');
  for(const screen of [tv,c,d,e]) assert.equal(screen.view().code,undefined);
  const f=link();
  assert.equal(f.view().players.length,8);
  room.disconnect(c.peer,200);
  const restored=inbox();
  assert.equal(room.resume(c.packets.findLast(p=>p.type==='session')!.key,restored.peer,300),undefined);
  assert.equal(restored.view().localRoom,3);
  room.disconnect(restored.peer,400);
  room.tick(60400);
  assert.equal(last.latest().reason,'ended');
  assert.ok(tv.view().code);
  room.disconnect(tv.peer,60500);
  room.tick(120500);
  assert.equal(e.latest().reason,'ended');
});

test('independent voice grants, interrupted presses, confirmed transfer, off during override and expiry',()=>{
  const packets:any[]=[];
  const voice=new Voice({online:true,send:p=>packets.push(p),open(){},close(){}},'s');
  const displays=[1,2,3].map(number=>({peer:inbox().peer,number}));
  const phones=[inbox(),inbox(),inbox(),inbox()];
  const members=phones.map(({peer},i)=>({peer,room:displays[i===3?1:0],player:{id:String(i),name:'P'+i}}));
  let seq=0;
  const sync=()=>voice.sync(displays,members,seq);
  sync();
  const route=(i:number)=>phones[i].latest().routes[0];
  const issue=(i:number,op:'select'|'press'|'release'|'off',press?:string,previous?:string)=>{
    voice.input(phones[i].peer,{type:'voice',id:route(i).id,op,press,previous,seq:++seq},seq);
    sync();
  };
  issue(0,'select');issue(3,'select');
  const a=randomUUID(),b=randomUUID();
  issue(1,'press',a);issue(2,'press',b);issue(1,'release',a);
  assert.equal(route(0).speaker.id,'2');
  issue(1,'select');
  assert.equal(route(0).selected.id,'0');
  issue(1,'select',undefined,'0');
  assert.equal(route(0).speaker.id,'2');
  issue(2,'release',b);
  assert.equal(route(0).speaker.id,'1');
  issue(0,'press',randomUUID());
  issue(1,'off');
  issue(0,'release',route(0).press);
  assert.equal(route(0).speaker,undefined);
  assert.equal(route(3).speaker.id,'3');
  voice.sync(displays,members,5000);
  assert.equal(route(3).speaker,undefined);
  assert.equal(packets.at(-1).id,'');
  voice.sync(displays.slice(0,1),members.slice(0,3),6000);
  assert.equal(phones[0].latest().routes.length,0);
});
