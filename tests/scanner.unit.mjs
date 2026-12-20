import test from 'node:test'
import assert from 'node:assert/strict'
import {readInvite,readCode,scanner} from '../public/scanner.js'
const origin='https://gameportal.invalid',room='aB_-'.repeat(4),key='7C_-'.repeat(8),url=origin+'/join#'+room+'.'+key
test('exact invitation, preserving mixed case',()=>assert.deepEqual(readInvite(url,origin),{room,key}))
test('reject wrong origin, path, scheme, malformed fragments and other QR data',()=>{
 for(const raw of [url+'x',url.slice(0,-1),url+'\n',url.replace('https','http'),url.replace('invalid','invalid.other'),url.replace('join','join/'),url.replace('join','join?q=1'),url.replace('aB','%20'),url.replace('#','#.'),'123456','javascript:void(0)',null])assert.equal(readInvite(raw,origin),null)
})
test('six digits separate from TV pairing',()=>{for(const c of ['001002','001 002'])assert.equal(readCode(c),'001002');for(const c of ['12345678','1234567','12 3456','001  002','12a456'])assert.equal(readCode(c),null)})
const flush=()=>new Promise(r=>setTimeout(r,12))
function fixture(overrides={}){
 let ended=0,got=0,calls=0,state=[]
 const media={getTracks:()=>[{stop:()=>ended++,addEventListener(){}}]},video={play:async()=>{},pause(){}}
 const engine=scanner({video,origin,interval:1,request:async c=>{assert.equal(c.audio,false);return media},getDecoder:async()=>async()=>{calls++;return [url]},onState:s=>state.push(s),onInvite:v=>{assert.equal(ended,1);assert.equal(video.srcObject,null);got++},...overrides})
 return {...engine,media,state,stats:()=>[ended,got,calls]}
}
test('all tracks stopped before one handoff',async()=>{const s=fixture();await s.start();await flush();assert.deepEqual(s.stats(),[1,1,1])})
test('late grant after manual input closes immediately',async()=>{let grant;const s=fixture({request:()=>new Promise(r=>grant=r)});const pending=s.start();s.stop();grant(s.media);await pending;assert.deepEqual(s.stats(),[1,0,0])})
test('stop ignores delayed detection',async()=>{let finish;const s=fixture({getDecoder:async()=>()=>new Promise(r=>finish=r)});await s.start();s.stop();finish([url]);await flush();assert.deepEqual(s.stats(),[1,0,0])})
test('permission denied produces manual state',async()=>{const s=fixture({request:async()=>{throw {name:'NotAllowedError'}}});await s.start();assert.deepEqual(s.state,['pending','denied'])})
test('multiple codes never auto-join',async()=>{const s=fixture({getDecoder:async()=>async()=>[url,url]});await s.start();await flush();s.stop();assert.ok(s.state.includes('multiple'));assert.equal(s.stats()[1],0)})
test('failed playback closes stream',async()=>{const s=fixture({video:{play:async()=>{throw Error()},pause(){}}});await s.start();assert.equal(s.state.at(-1),'tap');assert.equal(s.stats()[0],1)})
