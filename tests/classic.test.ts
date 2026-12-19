import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classic,categoryRush,rush} from '../games/category-rush/server.ts';
import {Dictionary} from '../games/category-rush/server/dictionary.ts';
import {drawRounds,match,distance,normalize} from '../games/category-rush/server/bank.ts';
import {inbox,setup} from './fixtures.ts';
import {action,Room} from '../server/room.ts';

const d=new Dictionary(':memory:');
const w=d.active.pl.find(p=>p.category==='city'&&p.letter==='W')!;
const warsaw='Warszawa',other='Wrocław',wrong='Kraków';
test('Classic groups canonical accepted answers and counts correct players across all scoring cases',()=>{
  const cases:[string[],number[]][]=[
    [[warsaw,other,'Wroclaw',''],[10,5,5,0]],
    [[warsaw,warsaw,warsaw,''],[5,5,5,0]],
    [[warsaw,wrong,'',''],[15,0,0,0]],
    [[warsaw,other,'',''],[10,10,0,0]],
    [[wrong,'',' ',''],[0,0,0,0]],
    [[warsaw,'Warszwaa'],[5,5]],
    [[warsaw,'WARSZAWA',other,'Wroclaw',wrong,'','Wiedeń','  '],[5,5,5,5,0,0,10,0]]
  ];
  for(const [texts,expected] of cases) {
    const rows=classic(w,texts,'normal',d.reject.bind(d));
    assert.deepEqual(rows.map(r=>r.points),expected);
    assert.ok(rows.every(r=>r.points || !('answer' in r)));
  }
  assert.equal(match(w,'Warszwaa','strict').answer,undefined);
  assert.equal(match(w,'Warszwaa','normal').distance,1);
  assert.equal(match(w,'Warszawa','relaxed').group,'warszawa');
  assert.equal(match(w,'Wrocław','strict').answer,other);
  assert.equal(match(w,'Warszawa'.slice(1),'relaxed').decision,'initial');
  assert.equal(match(w,'Wzzzzzzzzzz','relaxed').decision,'unknown');
  assert.equal(match(w,'wolo','normal').decision,'ambiguous');
  assert.equal(distance('ca','abc',2),2);
  assert.equal(normalize('  ŁÓDŹ   Żółć–ĄĆĘŃŚŹ  '),'lodz zolc-acensz');
  assert.equal(match(d.active.pl.find(p=>p.category==='city'&&p.letter==='L')!,'Ldoz','relaxed').answer,undefined);
});

test('Classic preserves confirmed spelling alongside the match and distinguishes misses from blanks',()=>{
  const [exact,fuzzy,unknown,ambiguous,initial,blank]=classic(w,
    ['Wroclaw','Warszwaa','Wzzzzzzz','wolo',wrong,'   '],'normal',d.reject.bind(d));
  assert.deepEqual([exact.typed,exact.answer],['Wroclaw',other]);
  assert.deepEqual([fuzzy.typed,fuzzy.answer],['Warszwaa',warsaw]);
  assert.deepEqual([unknown.typed,ambiguous.typed,initial.typed],['Wzzzzzzz','wolo',wrong]);
  for(const miss of [unknown,ambiguous,initial]) {
    assert.equal(miss.reason,'incorrect');
    assert.equal(miss.answer,undefined);
    assert.equal(miss.points,0);
  }
  assert.deepEqual(blank,{reason:'blank',points:0});
});

test('all and single category selection use published coverage and cycle before repeats',()=>{
  const {tv,send}=setup([rush]);
  send(tv,'select',{game:rush.id});
  assert.equal(tv.view().options.categories.length,20);
  assert.equal(tv.view().options.playable.length,7);
  for(const categories of [[],['band'],['city','city']]) {
    send(tv,'apply',{settings:{rounds:1,categories}});
    assert.equal(tv.latest().key,'rush.selection');
  }
  const pool=d.active.pl.filter(p=>p.category==='city');
  const deck=drawRounds(pool,24);
  assert.equal(new Set(deck.slice(0,pool.length)).size,pool.length);
  assert.ok(deck.every((p,i)=>p.category==='city' && p!==deck[i-1]));
});

for(const locale of ['pl','en'] as const) test('Classic on two linked TVs and eight phones · '+locale,()=>{
  const pairs=new Map();
  const tv=inbox(),remote=inbox();
  const game=categoryRush(()=>d);
  const room=new Room('https://example.org',tv.peer,0,()=> '123456',locale,[game],pairs);
  const guest=new Room('https://example.org',remote.peer,0,()=> '654321',locale,[game],pairs);
  const dispatch=(client:typeof tv,type:string,fields:object,now=1)=>room.dispatch(client.peer,
    action.parse({type,rev:client.view().rev,...fields}),now);
  dispatch(tv,'inviteTV',{request:crypto.randomUUID()});
  guest.dispatch(remote.peer,action.parse({type:'pair',code:tv.view().pairing.code,rosterRev:remote.view().rosterRev,rev:remote.view().rev}),2);
  const phones=Array.from({length:8},(_,i)=>{
    const phone=inbox();
    room.resolve({code:(i%2?remote:tv).view().code},phone.peer,3);
    dispatch(phone,'join',{name:'P'+i,avatar:i},4);
    return phone;
  });
  dispatch(tv,'select',{game:rush.id},5);
  dispatch(tv,'apply',{settings:{rounds:1,mode:'classic',categories:['city']}},6);
  dispatch(tv,'start',{},10);
  room.tick(3009);
  assert.equal(remote.view().phase,'countdown');
  room.tick(3010);
  const {category,letter,match:matchId}=tv.view();
  const prompt=d.active[locale].find(p=>p.category===category&&p.letter===letter)!;
  const [first,second,third]=[...prompt.exact.values()].map(c=>c.display);
  function send(i:number,text:string,now:number,attempt=1,round=1){
    room.dispatch(phones[i].peer,action.parse({type:'game',match:matchId,input:{type:'answer',round,attempt,text}}),now);
  }
  for(const client of [tv,remote,...phones]) assert.equal(client.view().remaining,10000);
  const texts=[second,first,second,second,third,'<unverified>',first,first];
  texts.forEach((text,i)=>{
    send(i,text,3100);
    for(const client of [tv,remote]) {
      assert.equal(client.view().answered,i+1);
      assert.deepEqual(client.view().submissions[i],{id:phones[i].view().self,sent:true,fastAt:90});
      assert.ok(!JSON.stringify(client.view().submissions).includes(text));
    }
  });
  send(0,first,3110,3);
  send(0,third,3120,2);
  send(0,third,3121,4,2);
  send(0,third.repeat(200),3122,5);
  for(const client of [tv,remote,...phones]) {
    assert.equal(client.view().phase,'play');
    for(const key of ['typed','answer','awards','ranking','winner','group','points']) assert.ok(!(key in client.view()));
    if(client===tv||client===remote) assert.equal(client.view().confirmed,undefined);
    else assert.equal(client.view().confirmed,client===phones[0]?first:texts[phones.indexOf(client)]);
  }
  room.disconnect(phones[0].peer,4010);
  const back=inbox();
  room.resume(phones[0].key(),back.peer,5010);
  assert.equal(back.view().confirmed,first);
  assert.equal(back.view().attempt,3);
  room.disconnect(phones[1].peer,5100);
  dispatch(tv,'requestExit',{},6010);
  dispatch(tv,'cancelExit',{},16010);
  assert.equal(remote.view().remaining,7000);
  room.tick(23009);
  assert.equal(tv.view().phase,'play');
  send(4,first,23010,2);
  room.tick(23010);
  const awards=tv.view().awards;
  assert.deepEqual(awards,remote.view().awards);
  assert.equal(awards.length,8);
  assert.equal(awards.find((a:{name:string})=>a.name==='P0').typed,first);
  assert.equal(awards[5].typed,'<unverified>');
  assert.equal(awards[5].reason,'incorrect');
  assert.equal(awards[5].answer,undefined);
  assert.deepEqual(phones[5].view().awards,[awards[5]]);
  assert.deepEqual(awards.map((a:{points:number})=>a.points),[5,7,5,5,10,0,5,5]);
  assert.equal(phones[4].view().awards.length,1);
  assert.equal(phones[4].view().awards[0].answer,third);
  room.tick(143010);
  assert.deepEqual(tv.view().awards,awards);
  assert.equal(tv.view().remaining,undefined);
  for(const phone of [back,...phones.slice(2)]) room.dispatch(phone.peer,
    action.parse({type:'game',match:matchId,input:{type:'roundReady',round:1,ready:true}}),143011);
  assert.equal(tv.view().awards,undefined);
  assert.equal(tv.view().phase,'finale');
  room.tick(263011);
  assert.deepEqual(tv.view().ranking.map((r:{rank:number})=>r.rank),[1,2,3,3,3,3,3,8]);
});

function cityRound(n=3) {
  const {tv,room,send,join}=setup([categoryRush(()=>({active:{...d.active,pl:[w]},reject:d.reject.bind(d)}))]);
  const phones=Array.from({length:n},(_,i)=>join(i));
  send(tv,'language',{locale:'pl'});
  send(tv,'select',{game:'category-rush'});
  send(tv,'apply',{settings:{rounds:2,mode:'classic'}});
  send(tv,'start');
  room.tick(3010);
  const save=(i:number,text:string,ms:number,attempt=1)=>send(phones[i],'game',
    {match:tv.view().match,input:{type:'answer',round:tv.view().round,attempt,text}},3010+ms);
  return {tv,room,phones,send,save};
}

test('first nonblank receipt alone flashes through 2000 ms of active time, even for a miss',()=>{
  const {tv,room,phones,send,save}=cityRound(4);
  save(0,'  ',100);
  send(tv,'requestExit',{},3510);
  send(tv,'cancelExit',{},13510);
  save(0,'Oslo',11000,2);
  save(1,other,12000);
  save(2,wrong,12001);
  assert.deepEqual(tv.view().submissions.map((s:{fastAt?:number})=>s.fastAt),[1000,2000,undefined,undefined]);
  save(0,other,12100,3);
  assert.equal(tv.view().submissions[0].fastAt,1000);
  save(0,' ',12101,4);
  assert.equal(tv.view().answered,2);
  save(0,warsaw,12102,5);
  assert.equal(tv.view().submissions[0].fastAt,undefined);
  send(tv,'sync',{},16660);
  assert.ok(tv.view().submissions.every((s:{fastAt?:number})=>s.fastAt===undefined));
  room.tick(23010);
  assert.deepEqual(phones.map(p=>p.view().awards[0].points),[10,12,0,0]);
});

test('eight-player W round groups canonical spellings, prioritizes correct receipts and freezes the settlement',()=>{
  const {tv,room,phones,save,send}=cityRound(8);
  save(6,'Oslo',920);
  save(0,'Wroclaw',1820);
  save(2,warsaw,3100);
  save(4,'Wilno',4000);
  save(1,other,4900);
  save(3,warsaw,6300);
  save(5,'Wiedeń',7600);
  room.tick(13010);
  const rows=tv.view().awards;
  assert.deepEqual(phones.map(p=>p.view().awards[0].points),[7,5,5,5,10,10,0,0]);
  assert.deepEqual([rows[0].typed,rows[0].answer,rows[0].base,rows[0].bonus,rows[0].size],['Wroclaw',other,5,2,2]);
  assert.equal(rows[0].group,rows[1].group);
  assert.notEqual(rows[0].group,rows[2].group);
  save(7,warsaw,10001);
  for(const p of phones) send(p,'game',{match:tv.view().match,input:{type:'roundReady',ready:true,round:1}},13012);
  room.tick(16012);
  save(0,wrong,14000);
  save(1,' ',14001);
  room.tick(26012);
  assert.equal(tv.view().answer,w.example);
  for(const [i,p] of phones.entries()) {
    const [award]=p.view().awards;
    assert.deepEqual([award.points,award.bonus,award.score],[0,0,rows[i].score]);
  }
});

test('NFC resends retain priority, edits and reversions reset it, and ties use receipt order',()=>{
  for(const edit of ['same','different','revert','tie','sole','clear']) {
    const {tv,room,save}=cityRound();
    save(1,'Wiedeń',edit==='sole'?7000:1000);
    if(edit!=='sole') save(0,warsaw,edit==='tie'?1000:3000);
    if(edit==='same') save(1,'  Wiedeń  '.normalize('NFD'),4000,2);
    if(edit==='different'||edit==='revert') save(1,other,4000,2);
    if(edit==='revert') save(1,'Wiedeń',5000,3);
    if(edit==='clear') save(1,'  ',4000,2);
    room.tick(13010);
    const [a,b]=tv.view().awards;
    assert.deepEqual([a.points,b.points],edit==='sole'?[0,17]:edit==='clear'?[17,0]:
      ['same','tie'].includes(edit)?[10,12]:[12,10],edit);
  }
});

test('rate limits, stale attempts, oversize and deadline saves cannot replace the accepted receipt',()=>{
  const {tv,room,phones,save}=cityRound();
  for(let i=1;i<=5;i++) save(0,warsaw,1000+i,i);
  save(1,other,1010);
  save(0,wrong,1020,6);
  assert.equal(phones[0].latest().key,'rush.slow');
  save(0,wrong,2020,6);
  save(0,wrong.repeat(50),3000,7);
  save(0,wrong,10000,8);
  room.tick(13011);
  const [a]=tv.view().awards;
  assert.deepEqual([a.typed,a.elapsed,a.points],[warsaw,1001,12]);
});
