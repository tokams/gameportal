import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,example,first,names} from './finale-fixture.ts';
import {setup,inbox} from './fixtures.ts';
import {settle,finaleRules,type Round} from '../games/category-rush/server/highlights.ts';
import {Finale,feature} from '../games/category-rush/server/finale.ts';
import {catalog} from '../server/catalog.ts';
import {categories} from '../games/category-rush/server/categories.ts';
import {awardIcon,icon} from '../public/rush-icons.js';

test('each award and playable category has its own illustration across locales',()=>{
  for(const labels of Object.values(catalog('rush'))) {
    const keys=Object.keys(labels).filter(k=>k.startsWith('award_'));
    const art=[...categories.map(icon),...keys.map(k=>awardIcon(k.slice(6)))];
    assert.equal(new Set(art).size,categories.length+keys.length);
  }
});

function seats(n:number) {
  return names.slice(0,n).map((name,slot)=>({id:name,name,slot,avatar:slot,online:true}));
}
function play() {
  const {room,tv,guest,send}=setup([fixture]);
  const phones=names.slice(0,4).map((name,avatar)=>{
    const p=guest();
    send(p,'join',{name,avatar});
    return p;
  });
  send(tv,'language',{locale:'pl'});
  send(tv,'select',{game:fixture.id});
  send(tv,'apply',{settings:{rounds:5,mode:'classic'}});
  send(tv,'start');
  const match=tv.view().match,rows:number[][]=[];
  let now=10;
  const command=(type:string)=>send(tv,'displayGame',{match,input:{type}},now);
  for(const [i,answers] of example.entries()) {
    room.tick(now+=3000);
    const answer=(index:number,text:string,ms:number,attempt:number)=>send(phones[index],'game',
      {match,input:{type:'answer',round:i+1,attempt,text}},now+ms);
    if(!i) answer(0,'Wiedeń',100,1);
    answer(first[i],answers[first[i]],500,1);
    for(const [j,text] of answers.slice(0,4).entries()) if(j!==first[i] && text) answer(j,text,700+j*100,2);
    room.tick(now+=10000);
    rows.push(tv.view().awards.map((a:{points:number})=>a.points));
    if(i===4) {
      command('skipFinale');
      room.tick(now+=120000);
      assert.equal(tv.view().phase,'result');
    }
    for(const p of phones)send(p,'game',{match,input:{type:'roundReady',round:i+1,ready:true}},++now);
  }
  return {room,tv,phones,match,send,rows,command,tick(ms:number){room.tick(now+=ms)},now:()=>now};
}

test('Five Polish rounds keep every original point, reveal low to high and crown Ola by one',()=>{
  const {tv,phones,rows,tick,room,now,send,match}=play();
  assert.deepEqual(rows,[[5,5,10,12],[5,12,5,10],[12,0,10,10],[7,5,10,10],[12,10,0,0]]);
  const order=[],scenes:string[]=[],pages:string[]=[],stats:string[]=[],beats:string[]=[];
  assert.equal(tv.view().beat,'intro');
  for(const type of ['games','lobby','start','requestExit'])send(tv,type,{},now());
  assert.equal(tv.view().beat,'intro');
  let rev=0;
  while(tv.view().phase==='finale') {
    const v=tv.view();
    assert.equal(v.revision,++rev);
    beats.push(v.beat);
    assert.ok(rev<60);
    assert.equal(v.ranking!==undefined,v.beat==='move'||v.beat==='change');
    if(['stats','award','collection'].includes(v.beat)) {
      assert.equal(v.revealed,undefined);
      assert.equal(v.breakdown,undefined);
      assert.equal(phones.some(p=>p.view().spot),false);
      for(const p of phones) assert.ok(p.view().stats?.every((s:{id:string})=>s.id===p.view().self)??true);
      for(const a of v.collection??(v.award?[v.award]:[])) assert.equal('points' in a,false);
    }
    if(v.beat==='stats') stats.push(...v.stats.map((s:{id:string})=>s.id));
    if(v.beat==='collection') pages.push(...v.collection.map((a:{key:string})=>a.key));
    if(v.beat==='change') {
      assert.deepEqual(v.before.map((p:{score:number})=>p.score),[42,41,35,32]);
      assert.deepEqual(v.ranking.map((p:{score:number})=>p.score),[46,45,35,33]);
      pages.push(...v.decisions.map((a:{key:string})=>a.key));
    }
    if(v.beat==='count') {
      assert.equal(v.roster.length,order.length);
      assert.ok(v.revealed.every((p:{rank:number})=>p.rank>v.rank));
      assert.equal(phones.filter(p=>p.view().spot).length,order.length);
      tick(v.duration-1);
      assert.equal(tv.view().beat,'count');
      tick(1);
      const next=tv.view();
      assert.equal(next.beat,'reveal');
      const id=next.revealed.find((p:{rank:number})=>p.rank===v.rank).id;
      order.push([v.target,next.roster.find((p:{id:string})=>p.id===id).name]);
      continue;
    }
    if(v.beat==='award') {
      scenes.push(v.award.key);
      if(v.award.key==='twins') {
        assert.deepEqual(v.award.leaders[0].samples.map((s:{word:string})=>s.word),['Wrocław','lekarz']);
        assert.deepEqual(v.award.leaders[0].samples[0].typed,['Wroclaw','Wrocław']);
        assert.equal(phones[2].view().shown.length,0);
      }
    }
    if(v.beat==='add')assert.deepEqual(v.breakdown.map((p:{score:number})=>p.score),[42,41,35,32]);
    tick(v.duration);
  }
  assert.deepEqual(order,[[32,'Maja'],[35,'Jan'],[41,'Ola'],[42,'Kuba']]);
  assert.equal(scenes[0],'twins');
  assert.ok(scenes.length<=6);
  for(const k of ['uniqueWords','firsts','hot'])assert.ok(scenes.includes(k));
  const final=tv.view();
  assert.deepEqual(stats,final.stats.map((s:{id:string})=>s.id));
  assert.deepEqual([...scenes,...pages].sort(),final.awards.map((a:{key:string})=>a.key).sort());
  assert.ok(beats.lastIndexOf('stats')<beats.indexOf('award'));
  assert.ok(beats.lastIndexOf('collection')<beats.indexOf('count'));
  assert.deepEqual(beats.slice(-5),['podium','breakdown','add','move','change']);
  assert.deepEqual(final.ranking.map((p:any)=>[p.before,p.bonus,p.score,p.rank,p.movement]),
    [[41,5,46,1,1],[42,3,45,2,-1],[35,0,35,3,0],[32,1,33,4,0]]);
  assert.deepEqual(final.ranking[0].bonuses.map((b:{key:string})=>b.key).sort(),['firsts','hot','twins']);
  for(const k of ['revision','whisker','climb','spellingPair'])assert.ok(final.awards.some((a:{key:string})=>a.key===k));
  assert.equal(phones[0].view().stats.length,1);
  tick(120000);
  send(tv,'sync',{},now());
  assert.deepEqual(tv.view().ranking,final.ranking);
  room.disconnect(phones[0].peer,now());
  send(tv,'displayGame',{match,input:{type:'skipFinale'}},now());
  assert.deepEqual(tv.view().ranking,final.ranking);
});

test('Losing the display pauses the same beat and only the host can skip to the frozen scores',()=>{
  const {tv,room,command,phones,send,match,now,tick}=play();
  tick(finaleRules.timing.intro+250);
  assert.equal(tv.view().beat,'stats');
  const view=tv.view();
  send(phones[0],'displayGame',{match,input:{type:'skipFinale'}},now());
  assert.equal(tv.view().beat,'stats');
  room.disconnect(tv.peer,now());
  tick(12000);
  const back=inbox();
  assert.equal(room.resume(tv.key(),back.peer,now()),undefined);
  assert.equal(back.view().revision,view.revision);
  assert.equal(back.view().elapsed,250);
  room.disconnect(phones[0].peer,now());
  command('skipFinale');
  assert.equal(back.view().phase,'finale');
  for(let i=0;i<2;i++)send(back,'displayGame',{match,input:{type:'skipFinale'}},now());
  assert.deepEqual(back.view().ranking.map((p:{score:number})=>p.score),[46,45,35,33]);
});

function round(points:number[],winner=-1,times:number[]=[],category='city'):Round {
  return {category,limit:10000,example:'London',letter:'L',first:names[winner],
    entries:points.map((score,i)=>score?{id:names[i],points:score,word:'Łódź-Śródmieście',typed:'Lodz',spelling:'lodz',
      group:1,size:points.filter(Boolean).length,sequence:i,ms:times[i]??500+i*100,reason:'duplicate'}:
      {id:names[i],points:0,reason:i%2?'blank':'incorrect'})};
}

test('Three matching people form exactly three pairs, ties and two-person titles never pay',()=>{
  const three=round([5,5,5]);
  const result=settle(seats(3),[three,three],'classic');
  const twins=result.awards.find(a=>a.key==='twins')!;
  assert.deepEqual(twins.leaders.map(l=>l.ids),[['Ola','Maja'],['Ola','Jan'],['Maja','Jan']]);
  assert.equal(twins.points,0);
  assert.ok(twins.shared);
  assert.deepEqual(result.standings.map(p=>p.rank),[1,1,1]);
  assert.ok(result.standings.every(p=>!p.bonus));
  assert.equal(result.awards.find(a=>a.key==='trio')!.leaders.length,1);
  assert.equal(result.awards.find(a=>a.key==='longest')!.leaders[0].value,15);
  assert.equal(settle(seats(2),[three,three],'classic').awards.find(a=>a.key==='twins')!.points,0);
  const bad=round([0,0,0,0]);
  const none=settle(seats(4),[bad,bad],'classic');
  assert.ok(!none.awards.some(a=>a.key==='twins'));
  assert.ok(none.standings.every(p=>!p.score));
  assert.equal(none.awards.find(a=>a.key==='tough')!.leaders[0].word,'London');
});

test('Rush compares unrounded winning times and grants one award per sole leader, including a podium climb',()=>{
  const history=[0,1,0,2,3,3].map((winner,i)=>round(names.slice(0,4).map((_,j)=>Number(j===winner)),winner,
    Array(4).fill([650.45,900,9950,700,650.44,950][i]),i%2?'city':'animal'));
  const result=settle(seats(4),history,'rush');
  assert.deepEqual(result.standings.map(p=>[p.id,p.bonus]),[['Kuba',2],['Ola',0],['Maja',0],['Jan',0]]);
  assert.ok(result.awards.some(a=>a.key==='alternating'));
  assert.equal(result.awards.find(a=>a.key==='buzzer')!.leaders[0].value,50);
  assert.ok(!result.awards.some(a=>a.key==='twins'));
  assert.deepEqual(feature(result.awards,'a'),feature(result.awards,'a'));
  assert.equal(settle(seats(4),[history[0]],'rush').standings[0].bonus,0);
  const climb=settle(seats(4),[0,1,2,0,1,2,0,3,3].map((i)=>round([0,1,2,3].map(j=>Number(i===j)),i,Array(4).fill(700-i))),'rush');
  assert.deepEqual(climb.standings.map(p=>p.score),[4,3,2,2]);
});

test('A fourth-place speed and streak leader can join the podium without breaking a tie',()=>{
  const winners=[0,1,2,0,1,2,0,1,2,0,3,3];
  const history=winners.map((id,i)=>round([0,1,2,3].map(j=>Number(id===j)),id,Array(4).fill(1000-i)));
  const result=settle(seats(4),history,'rush');
  assert.equal(result.before[3].rank,4);
  assert.deepEqual(result.standings.map(p=>[p.rank,p.movement]),[[1,0],[1,3],[3,-1],[3,-1]]);
  const tied=settle(seats(4),history.map(r=>({...r,entries:r.entries.map(x=>({...x,ms:10}))})),'rush');
  const speed=tied.awards.find(a=>a.key==='fastWin')!;
  assert.equal(speed.leaders.length,4);
  assert.equal(speed.points,0);
  assert.equal(tied.standings[0].id,'Ola');
});

test('A single-round eight-way tie counts once and scenes stop before the unchanged final result',()=>{
  const result=settle(seats(8),[round(Array(8).fill(5))],'classic');
  const f=new Finale(result,0,'test',['L']);
  let start=0;
  while(!f.finished) {
    const beat=f.view(start);
    assert.ok('beat' in beat);
    if(beat.beat==='count') break;
    start+=beat.duration;
    f.advance(start);
  }
  const count=f.view(start);
  assert.ok('target' in count && count.target===5);
  assert.deepEqual(count.roster,[]);
  assert.ok(count.duration-count.countMs!>=1000);
  const reveal=start+count.duration;
  f.advance(reveal);
  const landing=f.view(reveal);
  assert.ok('revealed' in landing && landing.revealed.length===8);
  assert.ok(landing.duration>=4000);
  assert.equal(f.advance(start+90000),true);
  assert.ok(f.finished);
  assert.equal(result.standings.every(p=>p.bonus===0),true);
  for(const labels of Object.values(catalog('rush'))) {
    assert.equal(Object.keys(labels).filter(k=>k.startsWith('award_')).length,56);
    assert.equal(Object.keys(labels).filter(k=>k.startsWith('proof_')).length,56);
  }
});
