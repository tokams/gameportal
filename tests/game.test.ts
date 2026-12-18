import {test} from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {games} from '../server/registry.ts';
import {createPortal} from '../server/main.ts';
import {setup,inbox} from './fixtures.ts';
import {Deck,pool,normalize,mask} from '../games/draw-and-guess/server/words.ts';
import {categories,difficulties,defaults,settings} from '../games/draw-and-guess/server/settings.ts';

test('bilingual pack validation, every filter, exhaustion and strict matching',()=>{
  for(const adult of [false,true]){
    const all=pool({...defaults,adult});
    assert.equal(all.length,adult?48:341);
    for(const category of ['mixed',...categories]) for(const difficulty of ['mixed',...difficulties]){
      const rows=pool(settings.parse({...defaults,adult,category,difficulty}));
      assert.ok(rows.length>=2);
      assert.ok(rows.every(p=>p.adultOnly===adult && (category==='mixed'||p.category===category) && (difficulty==='mixed'||p.difficulty===difficulty)));
      for(const locale of ['en','pl'] as const) {
        const deck=new Deck(rows);
        const batch=rows.map(()=>deck.draw(locale).answer);
        assert.equal(new Set(batch).size,rows.length);
        const next=deck.draw(locale);
        assert.ok(next.reshuffled);
        assert.ok(next.answer!==batch.at(-1));
      }
    }
  }
  assert.throws(()=>new Deck(pool(defaults).slice(0,1)));
  assert.equal(normalize(' STÓŁ ','pl'),normalize('sto\u0301ł','pl'));
  for(const word of ['stol','TABLE']) assert.notEqual(normalize('STÓŁ','pl'),normalize(word,'pl'));
  assert.equal(normalize('French   Revolution','en'),'french revolution');
  assert.equal(normalize('Rewolucja francuska','pl'),'rewolucja francuska');
  assert.equal(normalize('it’s','en'),"it's");
  assert.equal(mask('sto\u0301ł','pl'),'____');
  assert.equal(mask('French Revolution','en'),'______ __________');
  assert.equal(mask('TABLE','en'),'_____');
});

test('adult mode stays private, unanimous and bound to current roster',()=>{
  const {send,tv,join,guest}=setup(games);
  const a=join(0),b=join(1);
  send(tv,'select',{game:games[0].id});
  assert.deepEqual(tv.view().settings,defaults);
  send(a,'apply',{settings:{...defaults,adult:true}});
  assert.equal(tv.view().settings.adult,false);
  send(tv,'apply',{settings:{...defaults,adult:true}});
  assert.equal(guest().view().adult,true);
  send(a,'consent',{accept:true});
  send(tv,'start');
  assert.equal(tv.view().phase,'lobby');
  assert.equal(tv.view().canStart,false);
  assert.equal(b.view().consent,false);
  send(b,'consent',{accept:false});
  assert.equal(tv.view().settings.adult,false);
  send(tv,'apply',{settings:{...defaults,adult:true}});
  for(const p of [a,b])send(p,'consent',{accept:true});
  assert.equal(tv.view().canStart,true);
  const c=join(2);
  assert.equal(tv.view().canStart,false);
  assert.equal(a.view().consent,false);
  for(const p of [a,b,c])send(p,'consent',{accept:true});
  send(tv,'start');
  const artist=[a,b,c].find(p=>p.view().role==='artist')!;
  assert.ok(pool({...defaults,adult:true}).some(r=>r.text.en.toUpperCase()===artist.view().answer));
  assert.ok([a,b,c].filter(p=>p!==artist).every(p=>!p.view().answer));
  assert.equal(tv.view().answer,undefined);
  send(tv,'requestExit');
  send(tv,'confirmExit');
  send(tv,'games');
  send(tv,'select',{game:games[0].id});
  assert.equal(tv.view().settings.adult,false);
});

function match(size=2,hints=false){
  const group=setup(games);
  const {send,tv,join}=group;
  const players=Array.from({length:size},(_,i)=>join(i));
  send(tv,'select',{game:games[0].id});
  send(tv,'apply',{settings:{...defaults,hints}});
  send(tv,'start');
  function roles(){
    const artist=players.find(p=>p.view().role==='artist')!;
    return {artist,others:players.filter(p=>p!==artist)};
  }
  function play(p:typeof tv,type:string,more:object,now:number){
    send(p,'game',{match:p.view().match,input:{type,round:p.view().round,...more}},now);
  }
  return {...group,players,roles,play};
}
test('host loss lets play finish and holds the next offer until recovery',()=>{
  const {tv,room,roles,play}=match(2);
  const {artist}=roles();
  play(artist,'accept',{offer:artist.view().offer},20);
  room.tick(3020);
  room.disconnect(tv.peer,80000);
  assert.equal(artist.view().phase,'play');
  room.tick(93020);
  assert.equal(artist.view().phase,'result');
  room.tick(100000);
  assert.equal(artist.view().phase,'result');
  room.resume(tv.key(),tv.peer,100001);
  assert.equal(tv.view().phase,'offer');
  assert.equal(tv.view().round,2);
});

test('private offers survive disconnect and swap, wrong roles and stale accepts have no effect',()=>{
  const {room,roles,tv,play}=match(3);
  const {artist,others:[a,b]}=roles();
  let offer=artist.view().offer;
  for(let i=0;i<3;i++){
    play(artist,'swap',{offer},20+i);
    offer=artist.latest().offer;
  }
  const answer=artist.latest().answer;
  play(artist,'accept',{offer:1},25);
  play(a,'accept',{offer},26);
  assert.equal(tv.view().phase,'offer');
  room.disconnect(artist.peer,30);
  assert.equal(tv.view().phase,'paused');
  const resumed=inbox();
  room.resume(artist.key(),resumed.peer,500);
  assert.equal(resumed.view().answer,answer);
  assert.equal(resumed.view().offer,offer);
  play(resumed,'accept',{offer},501);
  play(resumed,'accept',{offer},800);
  play(a,'guess',{attempt:1,text:answer},900);
  room.tick(3501);
  assert.equal(tv.view().phase,'play');
  for(const p of [tv,a,b]) for(const k of ['answer','mask','length','offer','text']) assert.ok(!(k in p.view()));
  const stroke={seq:1,delta:{op:'stroke',size:6,color:'black',points:[[0,0],[1,1]]}};
  play(a,'ink',stroke,3502);
  assert.equal(tv.latest().type,'view');
  play(resumed,'ink',stroke,3503);
  assert.equal(tv.latest().type,'ink');
  for(const p of [a,b])play(p,'guess',{attempt:1,text:answer},3504);
  play(b,'guess',{attempt:2,text:'late'},3505);
  assert.equal(b.latest().phase,'result');
  assert.equal(tv.view().winner,a.view().players.find((p:{id:string})=>p.id===a.view().self).name);
  assert.equal(tv.view().board.strokes.length,1);
  assert.equal(tv.view().solved,undefined);
  room.tick(9504);
  assert.equal(tv.view().round,2);
  assert.equal(tv.view().phase,'offer');
});

test('artist rotation, four turns, shared ties, timeout and replay for 2, 7 and 8 seats',()=>{
  for(const size of [2,7,8]){
    const {tv,roles,players,room,play,send}=match(size,true);
    const order=[];
    let now=20;
    for(let r=1;r<=4;r++){
      const {artist}=roles();
      order.push(artist.view().self);
      play(artist,'accept',{offer:artist.view().offer},now);
      room.tick(now+=3000);
      assert.equal(tv.view().mask,mask(artist.view().answer,'en'));
      room.tick(now+=90000);
      assert.equal(tv.view().phase,'result');
      assert.equal(tv.view().winner,undefined);
      room.tick(now+=6000);
    }
    assert.equal(new Set(order).size,Math.min(size,4));
    for(let i=1;i<4;i++)assert.notEqual(order[i-1],order[i]);
    assert.ok(tv.view().ranking.every((p:{rank:number})=>p.rank===1));
    const previous=tv.view().match;
    send(tv,'start',{},now+1);
    assert.notEqual(tv.view().match,previous);
    assert.equal(tv.view().players.length,players.length);
    assert.equal(tv.view().round,1);
  }
});

test('optional loss continues, required loss freezes and resumes or expires to lobby',()=>{
  const {room,tv,roles,play}=match(3);
  const {artist,others:[a,b]}=roles();
  play(artist,'accept',{offer:artist.view().offer},10);
  room.tick(3010);
  room.disconnect(a.peer,4000);
  assert.equal(tv.view().phase,'play');
  room.disconnect(b.peer,5010);
  assert.equal(tv.view().phase,'paused');
  room.resume(b.key(),b.peer,10000);
  assert.equal(tv.view().phase,'countdown');
  room.tick(13000);
  assert.equal(tv.view().remaining,88000);
  room.disconnect(artist.peer,14000);
  room.tick(74000);
  assert.equal(tv.view().phase,'lobby');
  assert.equal(tv.view().players.length,1);
});

test('only the host can pause for exit, cancel preserves the board and deadline, confirm keeps the room',()=>{
  const {room,tv,roles,play,send}=match(3);
  const {artist,others:[a,b]}=roles();
  const code=room.code!;
  const {match:id}=tv.view();
  assert.equal(tv.view().code,undefined);
  const answer=artist.view().answer;
  play(artist,'accept',{offer:artist.view().offer},10);
  room.tick(3010);
  const delta={op:'stroke',size:6,color:'black',points:[[0,0],[1,1]]};
  play(artist,'ink',{seq:1,delta},3200);
  send(a,'requestExit',{},4000);
  send(tv,'lobby',{},4100);
  send(tv,'confirmExit',{},4200);
  assert.equal(tv.view().phase,'play');
  send(tv,'requestExit',{},5010);
  send(a,'confirmExit',{},5100);
  play(a,'guess',{attempt:1,text:answer},6000);
  play(artist,'ink',{seq:2,delta},7000);
  room.disconnect(b.peer,8000);
  room.tick(120000);
  for(const p of [tv,a,artist]) assert.equal(p.view().phase,'confirmExit');
  send(tv,'cancelExit',{},125010);
  assert.equal(tv.view().remaining,88000);
  assert.equal(tv.view().board.strokes.length,1);
  assert.equal(artist.view().answer,answer);
  assert.equal(room.resume(b.key(),b.peer,125500),undefined);
  room.disconnect(artist.peer,126010);
  assert.equal(tv.view().phase,'paused');
  room.resume(artist.key(),artist.peer,127010);
  room.tick(130010);
  assert.equal(tv.view().remaining,87000);
  assert.equal(artist.view().answer,answer);
  assert.equal(tv.view().match,id);
  const newcomer=inbox();
  assert.equal(room.resolve({code},newcomer.peer,130011),undefined);
  assert.equal(newcomer.view().phase,'waiting');
  for(const key of ['answer','match','board','players','code']) assert.ok(!(key in newcomer.view()));
  send(newcomer,'join',{name:'New',avatar:5},130012);
  assert.equal(newcomer.latest().key,'closed');
  send(tv,'requestExit',{},131010);
  send(tv,'confirmExit',{},132010);
  assert.equal(tv.view().code,code);
  assert.equal(tv.view().players.length,3);
  assert.equal(a.view().phase,'lobby');
  assert.equal(newcomer.view().phase,'join');
  send(newcomer,'join',{name:'New',avatar:5},132011);
  assert.equal(tv.view().players.length,4);
});

test('five code misses throttle new sockets from that address without blocking QR joins', async t => {
  const origin = 'https://gameportal.hereme.no';
  const server = createPortal(origin,'test',games).listen(0,'127.0.0.1');
  t.after(() => { server.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'ws://127.0.0.1:'+address.port+'/socket';
  function first(input: object, type = 'session') {
    const ws = new WebSocket(url, {origin});
    t.after(() => ws.terminate());
    return new Promise<Record<string,string>>((resolve,reject) => {
      ws.on('error', reject);
      ws.on('open', () => ws.send(JSON.stringify(input)));
      ws.on('message', raw => {
        const packet = JSON.parse(raw.toString());
        if (packet.type === type) resolve(packet);
      });
      ws.on('close', (_, reason) => resolve({error:reason.toString()}));
    });
  }
  const view = await first({type:'create',locale:'pl'}, 'view');
  assert.match(view.code, /^\d{6}$/);
  const wrong = view.code === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) {
    assert.match((await first({type:'code',device:'a'.repeat(32),code:wrong})).error, /badCode/);
  }
  assert.match((await first({type:'code',device:'a'.repeat(32),code:view.code})).error, /throttle/);
  const [room,key] = new URL(view.link).hash.slice(1).split('.');
  assert.equal((await first({type:'resolve',room,key},'view')).locale,'pl');
});

test('socket refuses foreign origins and never serves the word list', async t => {
  const server = createPortal('https://gameportal.hereme.no','test',games).listen(0,'127.0.0.1');
  t.after(() => { server.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const host = '127.0.0.1:'+address.port;
  const ws = new WebSocket('ws://'+host+'/socket',{origin:'https://hereme.no'});
  await new Promise<void>(resolve => ws.on('error', error => {
    assert.match(error.message,/403/);
    resolve();
  }));
  for(const file of ['family.json','adult.json','games/draw-and-guess/server/words/adult.json','server-only/adult.json']){
    assert.equal((await fetch('http://'+host+'/'+file)).status,404);
  }
});
