import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../server/registry.ts';
import {setup,inbox} from './fixtures.ts';

function practice() {
  const context=setup(games);
  const {join,send,tv}=context;
  const a=join(0),b=join(1);
  const {link,code}=tv.view();
  send(tv,'select',{game:'dont-press-it'});
  assert.equal(tv.view().capacity,2);
  assert.equal(tv.view().link,undefined);
  send(tv,'start');
  let seq=0;
  const play=(peer:typeof a,type:string,step?:number,now=11)=>
    send(peer,'game',{match:tv.view().match,input:step===undefined?{type}:{type,step,seq:++seq}},now);
  return {...context,a,b,play,link,code};
}

test('private repairs lock once, accept both orders, and reset on replay',()=>{
  const {tv,a,b,play,send}=practice();
  for(const switchFirst of [false,true]) {
    assert.equal(tv.view().repairs,0);
    assert.equal(tv.view().dial,undefined);
    assert.equal(a.view().control,'chicken');
    assert.equal(a.view().dial,undefined);
    assert.equal(b.view().dial,4);
    play(b,'disconnect');
    play(a,'turn',1);
    play(b,'set');
    assert.equal(b.latest().key,'retry');
    assert.equal(a.latest().type,'view');
    assert.equal(b.view().dial,4);
    assert.equal(tv.view().repairs,0);
    if(switchFirst) {
      play(a,'disconnect');
      play(a,'disconnect');
      assert.equal(a.view().locked,true);
      assert.equal(b.view().checked,true);
      assert.equal(tv.view().repairs,1);
    }
    for(let i=0;i<3;i++) play(b,'turn',1);
    play(b,'set');
    if(!switchFirst) {
      play(b,'turn',-1);
      assert.equal(b.view().dial,7);
      assert.equal(b.view().locked,true);
      assert.equal(a.view().checked,true);
      assert.equal(tv.view().repairs,1);
      play(a,'disconnect');
    }
    assert.equal(tv.view().phase,'scores');
    assert.equal(tv.view().repairs,2);
    send(tv,'start');
  }
});

test('disconnect pauses repairs, restores the seat, then expires back into the same lobby',()=>{
  const {tv,a,b,play,room,send,code,link}=practice();
  play(b,'turn',1);
  play(a,'disconnect');
  room.disconnect(a.peer,20);
  assert.equal(tv.view().phase,'paused');
  play(b,'turn',1,21);
  const back=inbox();
  assert.equal(room.resume(a.key(),back.peer,59999),undefined);
  assert.equal(tv.view().repairs,1);
  assert.equal(b.view().dial,5);
  assert.equal(back.view().locked,true);
  room.disconnect(b.peer,60000);
  room.tick(120000);
  assert.equal(tv.view().phase,'lobby');
  assert.equal(tv.view().code,code);
  assert.equal(tv.view().link,link);
  assert.equal(tv.view().players.length,1);
  send(tv,'games',{},120001);
  assert.equal(tv.view().players[0].slot,0);
});
