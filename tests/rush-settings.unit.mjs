import test from 'node:test'
import assert from 'node:assert/strict'
import {optionsFor,buildApply} from '../public/rush-settings.js'
const v={host:true,game:'category-rush',phase:'lobby',settings:{mode:'rush',rounds:10,seconds:30,classicSeconds:10,spelling:'normal'},options:{playable:['country','city'],categories:['city','country','movie'],spelling:['normal','relaxed','strict']}}
test('four rows, all available selected by default, locked items separate',()=>{
 const r=optionsFor(v).rows;assert.equal(r.length,4);assert.deepEqual(r[1].values,[15,30,45]);assert.equal(r[3].selected,2);assert.equal(r[3].total,2);assert.equal(r[3].items[2].disabled,true)
})
test('timers survive both mode changes and omit default categories',()=>{
 let next=v
 for(const [k,val] of [['time',45],['mode','classic'],['time',15],['mode','rush']])next={...v,...buildApply(next,k,val)}
 assert.deepEqual(next.settings,{...v.settings,seconds:45,classicSeconds:15})
 assert.equal(v.settings.seconds,30)
})
test('clock, spelling and round limits',()=>{
 for(const [k,val] of [['time',10],['time',60],['rounds',0],['rounds',25],['rounds',1.2],['spelling','x']])assert.throws(()=>buildApply(v,k,val))
 for(const n of [1,24])assert.equal(buildApply(v,'rounds',n).settings.rounds,n)
})
test('empty, duplicate and locked selections fail',()=>{
 for(const a of [[],['city','city'],['movie']])assert.throws(()=>buildApply(v,'categories',a))
 assert.deepEqual(buildApply(v,'categories',['country','city']).settings.categories,['city','country'])
})
test('guest, wrong game and match rejected',()=>{
 for(const d of [{host:false},{game:'race'},{match:'m'}])assert.throws(()=>buildApply({...v,...d},'mode','classic'))
})
