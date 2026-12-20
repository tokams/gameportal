import test from 'node:test';
import assert from 'node:assert/strict';
import {edits} from '../public/settings.js';
import {intent} from '../public/intent.js';
import {buildApply} from '../public/rush-settings.js';

test('touch intent uses the short edge once and respects session and TV intent',()=>{
  const phone={path:'/',touch:true,coarse:true,edge:390,agent:'Android'};
  assert.equal(intent(phone),'controller');
  assert.equal(intent({...phone,edge:768}),'choose');
  for(const patch of [{tv:true},{display:true},{agent:'Android TV'},{coarse:false},{touch:false}])
    assert.equal(intent({...phone,...patch}),'display');
  assert.equal(intent({...phone,edge:900,controller:true}),'controller');
  assert.equal(intent({...phone,display:true,path:'/join'}),'controller');
});

test('rapid changes coalesce across both clocks and wait for the authoritative revision',()=>{
  const sent=[];
  let rejects=0;
  const queue=edits((kind,payload)=>{assert.equal(kind,'apply');sent.push(payload.settings);},()=>rejects++);
  const v={host:true,phase:'lobby',game:'category-rush',rev:12,locale:'pl',
    settings:{mode:'rush',rounds:10,spelling:'normal',seconds:30,classicSeconds:10},
    options:{spelling:['normal'],categories:['city'],playable:['city']}};
  function step(field,value){queue.submit(v,buildApply(queue.project(v),field,value));}
  step('time',45);
  step('mode','classic');
  step('time',15);
  step('time',30);
  queue.receive({...v,rosterRev:3});
  assert.equal(sent.length,1);
  queue.receive({...v,rev:13,settings:sent[0]});
  assert.deepEqual(sent[1],{...v.settings,mode:'classic',seconds:45,classicSeconds:30});
  assert.ok(queue.saving);
  queue.receive({...v,rev:14,settings:sent[1]});
  assert.ok(!queue.saving);
  step('rounds',12);
  step('rounds',13);
  queue.receive({...v,rev:15});
  assert.equal(rejects,1);
  assert.equal(sent.length,3);
  step('rounds',12);
  step('rounds',13);
  queue.receive({...v,game:null});
  assert.equal(sent.length,4);
  assert.ok(!queue.saving);
});
