import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rush} from '../games/category-rush/server.ts';
import {Dictionary} from '../games/category-rush/server/dictionary.ts';
import {drawRounds,match,normalize} from '../games/category-rush/server/bank.ts';
const prompts=new Dictionary(':memory:').active;
import type {Locale} from '../server/module.ts';
import {games} from '../server/registry.ts';
import {setup,inbox} from './fixtures.ts';

function race(locale:Locale='en',rounds=1,size=2) {
  const group=setup(games);
  const {tv,join,send}=group;
  const players=Array.from({length:size},(_,i)=>join(i));
  send(tv,'language',{locale});
  send(tv,'select',{game:rush.id});
  send(tv,'apply',{settings:{rounds,seconds:15}});
  send(tv,'start',{},10);
  function answers(display=tv) {
    const {category,letter}=display.view();
    const prompt=prompts[locale].find(p=>p.category===category && p.letter===letter);
    assert.ok(prompt);
    return [...prompt.exact.values()].map(c=>c.display);
  }
  function submit(who:typeof tv,text:string,now:number,attempt=1,round=tv.view().round,match=tv.view().match) {
    send(who,'game',{match,input:{type:'answer',round,attempt,text}},now);
  }
  return {...group,players,answers,submit};
}

test('only playable localized prompts and valid settings can be drawn',()=>{
  assert.deepEqual(rush.defaults,{rounds:10,seconds:30,classicSeconds:10,mode:'rush',spelling:'normal'});
  for(const seconds of [15,30,45]) rush.settings.parse({rounds:24,seconds});
  for(const settings of [{rounds:0},{rounds:25},{rounds:1.5},{seconds:14},{seconds:'30'},{extra:true}])
    assert.equal(rush.settings.safeParse({...rush.defaults,...settings}).success,false);
  for(const locale of ['en','pl'] as const) {
    const deck=drawRounds(prompts[locale],24);
    for(const start of [0,7,14]) {
      assert.equal(new Set(deck.slice(start,start+7).map(p=>p.category)).size,7);
    }
    for(let i=1;i<deck.length;i++) {
      assert.notEqual(deck[i].category,deck[i-1].category);
      assert.notEqual(deck[i].letter,deck[i-1].letter);
    }
    for(const prompt of prompts[locale]) {
      assert.ok(prompt.groups.size>=3);
      if(locale==='en') assert.match(prompt.letter,/^[A-Z]$/);
      for(const word of prompt.exact.keys()) {
        assert.equal(word[0].toLocaleUpperCase(locale),prompt.letter);
        assert.ok(match(prompt,word,'strict').answer);
      }
    }
    const countries=prompts[locale].find(p=>p.category==='country' && p.letter==='P')!.exact;
    assert.equal(countries.has('polska'),locale==='pl');
    assert.equal(countries.has('poland'),locale==='en');
  }
  assert.equal(normalize('  ŁO\u0301DZ\u0301  '),'lodz');
  const city=prompts.pl.find(p=>p.category==='city' && p.letter==='L')!;
  for(const word of ['łódź','lodz','łodz','lódź']) assert.equal(match(city,word,'strict').answer,'Łódź');
  assert.equal(match(city,'Warszawa','relaxed').decision,'initial');
  assert.equal(match(prompts.pl.find(p=>p.category==='animal' && p.letter==='Z')!,'Zyrafa','strict').group,'zyrafa');
});

test('the first valid submission wins once, even when eight phones answer simultaneously',()=>{
  for(const locale of ['en','pl'] as const) {
    const {tv,room,players,answers,submit}=race(locale,1,8);
    for(const client of [tv,...players]) {
      assert.equal(client.view().phase,'countdown');
      for(const key of ['letter','category','answer','answers']) assert.ok(!(key in client.view()));
    }
    room.tick(3010);
    const [correct,other]=answers();
    for(const client of [tv,...players]) {
      assert.equal(client.view().phase,'play');
      assert.equal(client.view().letter,tv.view().letter);
      assert.equal(client.view().category,tv.view().category);
      for(const key of ['answer','answers','example']) assert.ok(!(key in client.view()));
    }
    assert.equal(tv.view().attempt,undefined);
    const before=tv.packets.length;
    submit(tv,correct,3011);
    submit(players[0],correct,3011,0);
    submit(players[0],correct,3011,1,2);
    submit(players[0],tv.view().letter+'zzzzzzz',3012);
    assert.equal(players[0].latest().type,'feedback');
    assert.equal(players[0].latest().key,'rush.unknown');
    assert.equal(players[0].latest().attempt,1);
    assert.equal(players[1].latest().type,'view');
    submit(players[0],correct,3013,1);
    for(let i=2;i<=5;i++) submit(players[0],'123',3014,i);
    assert.equal(players[0].latest().key,'rush.initial');
    submit(players[0],correct,3015,6);
    assert.equal(players[0].latest().key,'rush.slow');
    assert.equal(tv.packets.length,before);
    submit(players[7],'  '+correct.toLocaleLowerCase(locale).normalize('NFD')+'  ',3020);
    for(const p of players) submit(p,other,3020,7);
    assert.equal(tv.view().phase,'result');
    assert.equal(tv.view().winner,'P7');
    assert.equal(tv.view().answer,correct);
    assert.deepEqual(tv.view().ranking.map((p:{score:number})=>p.score),[1,0,0,0,0,0,0,0]);
  }
});

test('no repeated draws, late submissions score zero, tied ranks and replay isolation',()=>{
  const {tv,room,players:[a,b],answers,submit,send}=race('pl',24);
  const old=tv.view().match;
  const seen=new Set<string>();
  let now=10;
  for(let round=1;round<=24;round++) {
    room.tick(now+=3000);
    assert.equal(tv.view().round,round);
    assert.equal(tv.view().phase,'play');
    seen.add(tv.view().category+':'+tv.view().letter);
    const words=answers();
    if(round>1) submit(a,words[0],now,1,round-1);
    if(round<=2) {
      submit(round===1?a:b,normalize(words[0]),++now);
    }
    else {
      submit(a,words[0],now+=15000);
      assert.equal(tv.view().winner,undefined);
      assert.ok(words.includes(tv.view().answer));
    }
    assert.equal(tv.view().phase,'result');
    room.tick(now+=4000);
  }
  assert.equal(seen.size,24);
  assert.equal(tv.view().phase,'scores');
  for(const p of tv.view().ranking) assert.deepEqual([p.rank,p.score],[1,1]);
  send(tv,'start',{},++now);
  assert.notEqual(tv.view().match,old);
  room.tick(now+=3000);
  submit(b,answers()[0],now,1,1,old);
  assert.equal(tv.view().phase,'play');
  submit(a,answers()[0],now);
  assert.deepEqual(tv.view().ranking.map((p:{score:number})=>p.score),[1,0]);
});

test('pause freezes the clock for exit, missing display or too few players, then expires to the lobby',()=>{
  const {tv,room,players:[a,b,c],send,submit,answers}=race('en',1,3);
  const code=room.code;
  room.tick(3010);
  const word=answers()[0];
  submit(a,'zzz',3100);
  room.disconnect(a.peer,3500);
  assert.equal(tv.view().phase,'play');
  room.disconnect(b.peer,4010);
  assert.equal(tv.view().phase,'paused');
  submit(c,word,4100,1,1);
  const back=inbox();
  room.resume(a.key(),back.peer,24010);
  assert.equal(back.view().attempt,1);
  assert.equal(tv.view().remaining,14000);
  send(tv,'requestExit',{},25010);
  submit(c,word,26010,1,1);
  send(tv,'cancelExit',{},65010);
  assert.equal(tv.view().remaining,13000);
  room.disconnect(tv.peer,66010);
  assert.equal(c.view().phase,'paused');
  const display=inbox();
  room.resume(tv.key(),display.peer,97010);
  assert.equal(display.view().remaining,12000);
  assert.ok(answers(display).includes(word));
  room.disconnect(c.peer,98010);
  room.tick(158010);
  assert.equal(display.view().phase,'lobby');
  assert.equal(display.view().code,code);
});
