import {raceGame} from '../games/race/server.ts';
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
function network(modules=games){
  const pairs=new Map();
  let digits=100000,now=1;
  function create(origin='https://example.org'){
    const tv=inbox();
    const room=new Room(origin,tv.peer,now,()=>String(++digits),'en',modules,pairs);
    return {tv,room};
  }
  const {tv,room}=create();
  function send(who:Client,type:string,fields:object={},session=room){
    session.dispatch(who.peer,action.parse({type,...(type==='game'||type==='displayGame'?{}:{rev:who.view().rev}),...fields}),++now);
  }
  function invite(source={tv,room}){
    send(source.tv,'inviteTV',{request:randomUUID()},source.room);
    return source.tv.view().pairing;
  }
  function redeem(remote:ReturnType<typeof create>,code:string,rosterRev=remote.tv.view().rosterRev){
    send(remote.tv,'pair',{code,rosterRev},remote.room);
  }
  function link(){
    const remote=create();
    redeem(remote,invite().code);
    assert.ok(remote.room.closed);
    assert.equal(remote.tv.attached,room);
    return remote.tv;
  }
  function join(d:Client,id:number,qr=false){
    const p=inbox();
    assert.equal(room.resolve(qr?{key:d.view().link.split('.').at(-1)}:{code:d.view().code},p.peer,++now),undefined);
    assert.equal(p.view().localRoom,d.view().rooms.length>1?d.view().localRoom:undefined);
    send(p,'join',{name:'Name'+id,avatar:id});
    return p;
  }
  return {room,tv,create,send,link,join,invite,redeem,advance(ms:number){room.tick(now+=ms)},
    disconnect(who=tv){room.disconnect(who.peer,++now)},
    enter(code:string,who:Client){return room.resolve({code},who.peer,++now)},
    resume(key:string,who:Client){return room.resume(key,who.peer,++now)}};
}

test('Linked displays share one finale but only the host can skip or change the results page',()=>{
  const {tv,link,join,send,advance}=network();
  const other=link(),a=join(tv,0),b=join(other,1);
  send(tv,'select',{game:'category-rush'});
  send(tv,'apply',{settings:{rounds:1,mode:'classic'}});
  send(tv,'start');
  const {match}=tv.view(),skip={match,input:{type:'skipFinale'}};
  advance(3000);advance(10000);
  for(const p of [a,b])send(p,'game',{match,input:{type:'roundReady',round:1,ready:true}});
  send(other,'displayGame',skip);
  assert.equal(tv.view().phase,'finale');
  advance(tv.view().duration);
  assert.equal(other.view().beat,'stats');
  assert.equal(other.view().revision,tv.view().revision);
  assert.equal(other.view().started,tv.view().started);
  send(tv,'displayGame',skip);
  assert.equal(other.view().phase,'scores');
  const stats={match,input:{type:'resultsPage',page:'stats'}};
  send(other,'displayGame',stats);
  assert.equal(other.view().page,'standings');
  send(tv,'displayGame',stats);
  assert.equal(other.view().page,'stats');
  assert.equal(a.view().page,undefined);
});

test('Category Rush restores an offline seat in a full linked room only with host approval',()=>{
  const {tv,link,join,send,advance,disconnect,enter,resume}=network();
  const guest=link(),code=guest.view().code,other=tv.view().code;
  const original=join(guest,0);
  for(let i=1;i<8;i++)join(tv,i);
  send(tv,'select',{game:'category-rush'});
  send(tv,'apply',{settings:{rounds:2,mode:'classic'}});
  send(tv,'start');
  advance(3000);
  const {match,self}=original.view();
  assert.equal(original.view().playerControls,undefined);
  advance(10000);
  send(original,'game',{match,input:{type:'roundReady',round:1,ready:true}});
  disconnect(original);
  assert.equal(guest.view().playerControls.code,code);
  assert.equal(tv.view().playerControls.code,undefined);
  assert.equal(enter(other,inbox()),'fullCode');
  const p=inbox();
  assert.equal(enter(code,p),undefined);
  assert.equal(p.view().players,undefined);
  send(p,'requestSeat',{match,name:'Name1'});
  assert.equal(p.latest().key,'seatUnavailable');
  send(p,'requestSeat',{match,name:'name0'});
  const [request]=tv.view().playerControls.requests;
  assert.equal(request.number,p.view().rejoin.number);
  assert.equal(guest.view().playerControls.requests,undefined);
  const approval={match,request:request.id,accept:true};
  for(const who of [p,guest])send(who,'decideSeat',approval);
  assert.equal(p.view().phase,'waiting');
  send(tv,'decideSeat',approval);
  assert.equal(p.view().self,self);
  assert.deepEqual(p.view().awards,original.view().awards);
  assert.deepEqual(p.view().readyIds,[self]);
  assert.notEqual(p.key(),original.key());
  assert.equal(resume(original.key(),inbox()),'lost');
  assert.equal(guest.view().playerControls.code,undefined);
  assert.deepEqual(tv.view().playerControls.requests,[]);
});

test('Expired, rejected and superseded requests cannot claim a player or override a reconnect',()=>{
  const {tv,join,send,advance,disconnect,enter,resume}=network();
  const code=tv.view().code,original=join(tv,0),p=inbox();
  join(tv,1);join(tv,2);
  send(tv,'select',{game:'category-rush'});
  send(tv,'start');
  const {match}=tv.view();
  disconnect(original);
  assert.equal(enter(code,p),undefined);
  function request(){
    send(p,'requestSeat',{match,name:'Name0'});
    return {match,request:tv.view().playerControls.requests[0].id,accept:true};
  }
  const expired=request();
  advance(45000);
  assert.equal(p.view().rejoin.number,undefined);
  const rejected=request();
  send(tv,'decideSeat',{...rejected,accept:false});
  const pending=request();
  for(const old of [expired,rejected])send(tv,'decideSeat',old);
  assert.equal(p.view().phase,'waiting');
  const back=inbox();
  assert.equal(resume(original.key(),back),undefined);
  send(tv,'decideSeat',pending);
  assert.equal(p.view().rejoin,undefined);
  assert.equal(back.view().self,original.view().self);
  assert.deepEqual(tv.view().playerControls.requests,[]);
});

test('Only the host can kick a current seat, pruning votes and ending below the game minimum',()=>{
  const {tv,link,join,send,advance,disconnect,resume}=network();
  const guest=link(),a=join(tv,0),b=join(tv,1),c=join(guest,2);
  send(tv,'select',{game:'category-rush'});
  send(tv,'apply',{settings:{rounds:1,mode:'classic'}});
  send(tv,'start');
  advance(3000);advance(10000);
  const {match,rosterRev}=tv.view();
  const kick={match,rosterRev,player:c.view().self};
  for(const who of [guest,b])send(who,'removePlayer',kick);
  assert.equal(tv.view().players.length,3);
  send(c,'game',{match,input:{type:'roundReady',round:1,ready:true}});
  disconnect(c);
  const back=inbox();
  assert.equal(resume(c.key(),back),undefined);
  send(tv,'removePlayer',kick);
  assert.equal(tv.latest().key,'stale');
  send(tv,'removePlayer',{...kick,rosterRev:tv.view().rosterRev});
  assert.equal(back.latest().reason,'removed');
  assert.equal(resume(c.key(),inbox()),'lost');
  assert.deepEqual(tv.view().readyIds,[]);
  assert.equal(tv.view().awards.length,2);
  assert.deepEqual(tv.view().playerControls.endsFor,[a.view().self,b.view().self]);
  disconnect(b);
  send(tv,'removePlayer',{match,rosterRev:tv.view().rosterRev,player:b.view().self});
  assert.equal(tv.view().phase,'lobby');
  assert.deepEqual(tv.view().playerControls.endsFor,[]);
  assert.equal(a.view().players.length,1);
});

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

test('removing a linked TV drops departed votes and rows without advancing review',()=>{
  const {room,tv,send,link,join,advance}=network();
  const guest=link(),a=join(tv,0),b=join(tv,1),c=join(guest,2);
  send(tv,'select',{game:'category-rush'});
  send(tv,'apply',{settings:{rounds:1,mode:'classic'}});
  send(tv,'start');
  advance(3000);
  advance(10000);
  const match=tv.view().match;
  for(const p of [a,b,c]) send(p,'game',{match,input:{type:'roundReady',round:1,ready:p!==b}});
  send(tv,'removeTV',{room:2,count:1});
  assert.equal(room.closed,false);
  assert.equal(tv.view().phase,'result');
  assert.equal(tv.view().awards.length,2);
  assert.deepEqual(tv.view().readyIds,[a.view().self]);
});

test('only the host sees an invitation, close, stale cancellation, expiry and host loss',()=>{
  const {room,tv,invite,redeem,send,create,join,link,advance,disconnect}=network();
  const guest=link(),phone=join(tv,0),b=create();
  const old=b.tv.view().link;
  const {request,code}=invite();
  assert.match(code,/^\d{8}$/);
  assert.equal(tv.view().pairing.remaining,300000);
  for(const peer of [phone,guest]){
    send(peer,'sync');
    assert.equal(peer.view().pairing,undefined);
    send(peer,'cancelTV',{request});
    send(peer,'inviteTV',{request:randomUUID()});
    assert.equal(tv.view().pairing.code,code);
  }
  send(tv,'cancelTV',{request});
  redeem(b,code);
  assert.equal(b.tv.latest().key,'badTVCode');
  const second=invite();
  send(tv,'cancelTV',{request});
  assert.equal(tv.view().pairing.code,second.code);
  advance(300000);
  assert.equal(tv.view().pairing,undefined);
  redeem(b,second.code);
  assert.equal(b.tv.latest().key,'badTVCode');
  const third=invite();
  disconnect();
  redeem(b,third.code);
  assert.equal(b.tv.latest().key,'badTVCode');
  assert.equal(b.tv.view().link,old);
  assert.ok(!room.closed && !b.room.closed);
});

test('redemption consumes both invitations, replaces credentials once and preserves the other joiner',()=>{
  const {room,tv,invite,redeem,send,create,join}=network();
  const a=join(tv,0);
  send(tv,'select',{game:'category-rush'});
  send(tv,'language',{locale:'pl'});
  const b=create(),c=create(),foreign=create('https://other.example.org');
  const other=invite(b);
  const {code}=invite();
  for(const d of [{room,tv},foreign]){
    redeem(d,code);
    assert.equal(d.tv.latest().key,'badTVCode');
    assert.ok(!d.room.closed);
  }
  const old=b.tv.key(),otherLink=c.tv.view().link;
  redeem(b,code);
  redeem(c,code);
  assert.equal(c.tv.latest().key,'badTVCode');
  redeem(c,other.code);
  assert.equal(c.tv.latest().key,'badTVCode');
  assert.equal(c.tv.view().link,otherLink);
  assert.ok(!c.room.closed && b.room.closed);
  assert.equal(b.tv.attached,room);
  assert.notEqual(b.tv.packets.findLast(p=>p.type==='session')!.key,old);
  assert.equal(b.tv.view().locale,'pl');
  assert.equal(b.tv.view().game,'category-rush');
  assert.equal(b.tv.view().players[0].id,a.view().self);
  assert.equal(b.tv.view().rooms.length,2);
  assert.equal(tv.view().pairing,undefined);
  assert.notEqual(b.tv.view().code,tv.view().code);
  redeem({room,tv},invite(c).code);
  assert.equal(tv.latest().key,'badTVCode');
  assert.ok(!room.closed);
});

test('equal-count seat replacement invalidates entry and old clients cannot issue or redeem',()=>{
  const {tv,room,create,invite,redeem,send,join}=network();
  const host=create();
  const {code}=invite(host);
  const first=join(tv,0);
  const {rosterRev,rev}=tv.view();
  send(first,'leave');
  const second=join(tv,1);
  assert.equal(tv.view().rev,rev);
  redeem({tv,room},code,rosterRev);
  assert.equal(tv.latest().key,'rosterChanged');
  assert.equal(second.latest().type,'view');
  assert.equal(host.tv.view().pairing.code,code);
  assert.equal(room.closed,false);
  for(const input of [{type:'pair',code},{type:'inviteTV'},...['confirmTV','approveTV'].map(type=>({type,request:randomUUID(),count:1}))])
    assert.equal(action.safeParse({...input,rev}).success,false);
  redeem({tv,room},code);
  assert.equal(second.latest().reason,'ended');
  assert.ok(room.closed);
});

test('simultaneous socket redemptions attach one display and leave the other session usable',{timeout:8000},async t=>{
  const origin='http://127.0.0.1';
  const server=createPortal(origin,'race',games).listen(0,'127.0.0.1');
  t.after(()=>{server.close()});
  await once(server,'listening');
  const address=server.address();
  assert.ok(address && typeof address!=='string');
  const url='ws://127.0.0.1:'+address.port+'/socket';
  async function display(){
    const ws=new WebSocket(url,{origin});
    t.after(()=>ws.terminate());
    const send=(packet:object)=>ws.send(JSON.stringify(packet));
    const receive=(...types:string[])=>new Promise<Record<string,any>>(resolve=>{
      function read(raw:WebSocket.RawData){
        const data=JSON.parse(raw.toString());
        if(!types.includes(data.type)) return;
        ws.off('message',read);
        resolve(data);
      }
      ws.on('message',read);
    });
    await once(ws,'open');
    send({type:'create',locale:'en'});
    const initial=await receive('view');
    return {send,receive,initial};
  }
  const [host,b,c]=await Promise.all([display(),display(),display()]);
  host.send({type:'inviteTV',request:randomUUID(),rev:host.initial.rev});
  const {pairing}=await host.receive('view');
  const joined=host.receive('view');
  const replies=await Promise.all([b,c].map(d=>{
    const {rev,rosterRev}=d.initial;
    d.send({type:'pair',code:pairing.code,rev,rosterRev});
    return d.receive('notice','session');
  }));
  assert.deepEqual(replies.map(p=>p.type).sort(),['notice','session']);
  assert.equal((await joined).rooms.length,2);
  const loser=[b,c][replies.findIndex(p=>p.key==='badTVCode')];
  loser.send({type:'sync',rev:loser.initial.rev});
  assert.equal((await loser.receive('view')).link,loser.initial.link);
});

test('ten TV submissions share a rolling source budget across sockets', {timeout:5000},async t=>{
  const origin='http://127.0.0.1';
  const server=createPortal(origin,'test',games).listen(0,'127.0.0.1');
  t.after(()=>{server.close()});
  await once(server,'listening');
  const address=server.address();
  assert.ok(address && typeof address!=='string');
  for(const attempts of [6,5]){
    const ws=new WebSocket('ws://127.0.0.1:'+address.port+'/socket',{origin});
    t.after(()=>ws.terminate());
    await once(ws,'open');
    const results:string[]=[];
    const done=new Promise<void>(resolve=>ws.on('message',raw=>{
      const data=JSON.parse(raw.toString());
      if(data.type==='view') for(let i=0;i<attempts;i++) ws.send(JSON.stringify({
        type:'pair',code:'00000000',rev:data.rev,rosterRev:data.rosterRev}));
      if(data.type==='notice' && results.push(data.key)===attempts) resolve();
    }));
    ws.send(JSON.stringify({type:'create',locale:'en'}));
    await done;
    assert.deepEqual(results,Array.from({length:attempts},(_,i)=>attempts===5 && i===4?'tvThrottle':'badTVCode'));
  }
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

test('independent voice grants, interrupted presses, conditional transfer, off during override and expiry',()=>{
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

for(const game of [...games,raceGame])test(game.id+' uses the host roster in setup and play',t=>{
  const {room,tv,link,join,send,resume,disconnect}=network([...games,raceGame]);
  t.after(()=>room.shutdown());
  const remote=link(),a=join(tv,0),b=join(remote,1);
  send(tv,'select',{game:game.id});
  assert.equal(tv.view().players[1].room,2);
  const kick=()=>({player:b.view().self,rosterRev:tv.view().rosterRev,match:tv.view().match});
  const prior=kick();
  for(const peer of [a,b,remote])send(peer,'removePlayer',prior);
  assert.equal(tv.view().players.length,2);
  disconnect(b);
  send(tv,'removePlayer',prior);
  assert.equal(tv.latest().key,'stale');
  send(tv,'removePlayer',kick());
  assert.equal(resume(b.key(),inbox()),'lost');
  const c=join(remote,1);
  if(game.id==='race'||game.id==='snout-scouts'){
    for(const p of [a,c])send(p,'configure',{input:game.id==='race'?{op:'ready'}:{op:'ready',value:true}});
  }
  assert.equal(tv.view().canStart,true);
  send(tv,'start');
  const {match,rosterRev,playerControls}=tv.view();
  assert.ok(match);
  assert.ok(playerControls.endsFor.includes(c.view().self));
  const target={player:c.view().self,match,rosterRev};
  for(const peer of [c,remote])send(peer,'removePlayer',target);
  send(tv,'removePlayer',{...target,match:'stale'});
  assert.equal(tv.view().players.length,2);
  send(tv,'removePlayer',target);
  assert.equal(c.latest().reason,'removed');
  assert.equal(resume(c.key(),inbox()),'lost');
  assert.equal(tv.view().phase,'lobby');
  assert.equal(tv.view().players.length,1);
  assert.equal(remote.view().phase,'lobby');
});
