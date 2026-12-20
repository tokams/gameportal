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
 const track={stop:()=>ended++,addEventListener(){}}
 const media={getTracks:()=>[track],getVideoTracks:()=>[track]},video={play:async()=>{},pause(){}}
 const engine=scanner({video,origin,onZoom(){},interval:1,request:async c=>{assert.equal(c.audio,false);return media},getDecoder:async()=>async()=>{calls++;return [url]},onState:s=>state.push(s),onInvite:v=>{assert.equal(ended,1);assert.equal(video.srcObject,null);got++},...overrides})
 return {...engine,media,track,state,stats:()=>[ended,got,calls]}
}
test('all tracks stopped before one handoff',async()=>{const s=fixture();await s.start();await flush();assert.deepEqual(s.stats(),[1,1,1])})
test('late grant after manual submission closes immediately',async()=>{let grant;const s=fixture({request:()=>new Promise(r=>grant=r)});const pending=s.start();s.stop();grant(s.media);await pending;assert.deepEqual(s.stats(),[1,0,0])})
test('stop ignores delayed detection',async()=>{let finish;const s=fixture({getDecoder:async()=>()=>new Promise(r=>finish=r)});await s.start();s.stop();finish([url]);await flush();assert.deepEqual(s.stats(),[1,0,0])})
test('permission denied produces manual state',async()=>{const s=fixture({request:async()=>{throw {name:'NotAllowedError'}}});await s.start();assert.deepEqual(s.state,['pending','denied'])})
test('multiple codes never auto-join',async()=>{const s=fixture({getDecoder:async()=>async()=>[url,url]});await s.start();await flush();s.stop();assert.ok(s.state.includes('multiple'));assert.equal(s.stats()[1],0)})
test('failed playback closes stream',async()=>{const s=fixture({video:{play:async()=>{throw Error()},pause(){}}});await s.start();assert.equal(s.state.at(-1),'tap');assert.equal(s.stats()[0],1)})

test('changing zoom discards the previous detection and scans the new crop on the same stream',async()=>{
 const first=Promise.withResolvers(),next=Promise.withResolvers(),crops=[]
 const s=fixture({getDecoder:async()=>async(video,crop)=>{
  crops.push(crop)
  if(crops.length===1)return first.promise
  next.resolve()
  return []
 }})
 await s.start()
 assert.throws(()=>s.setZoom(0),RangeError)
 s.setZoom(2)
 s.setZoom(4)
 first.resolve([url])
 await next.promise
 assert.deepEqual(crops,[1,4])
 assert.deepEqual(s.stats().slice(0,2),[0,0])
 s.stop()
})
test('camera magnification and the remaining crop combine to match the preview',async()=>{
 let native=1.5
 const settings=[],preview=[],scans=[]
 const s=fixture({interval:10000,onZoom:(level,crop)=>preview.push([level,crop]),
  getDecoder:async()=>async(video,crop)=>{scans.push(native*crop);return []}})
 Object.assign(s.track,{
  getCapabilities:()=>({zoom:{min:1,max:4,step:.5}}),
  getSettings:()=>({zoom:native}),
  async applyConstraints({advanced:[{zoom}]}){settings.push(zoom);native=zoom}
 })
 await s.start()
 for(const level of [2,4,1]){
  s.setZoom(level)
  await new Promise(r=>setImmediate(r))
 }
 s.stop()
 assert.deepEqual(settings,[3,4,1.5])
 assert.deepEqual(preview,[[1,1],[2,1],[4,1.5],[1,1]])
 assert.deepEqual(scans,[1.5,3,6,1.5])
})
test('an ignored camera constraint still gives the requested digital zoom',async()=>{
 const crops=[]
 const s=fixture({interval:10000,getDecoder:async()=>async(video,crop)=>{crops.push(crop);return []}})
 Object.assign(s.track,{
  getCapabilities:()=>({zoom:{min:1,max:5,step:1}}),
  getSettings:()=>({zoom:1}),
  async applyConstraints(){}
 })
 await s.start()
 s.setZoom(3)
 await new Promise(r=>setImmediate(r))
 s.stop()
 assert.deepEqual(crops,[1,3])
})
test('stopping while camera zoom is pending cancels the preview update and scan',async()=>{
 const pending=Promise.withResolvers(),levels=[],scans=[]
 const s=fixture({onZoom:level=>levels.push(level),
  getDecoder:async()=>async(video,crop)=>{scans.push(crop);return []}})
 Object.assign(s.track,{
  getCapabilities:()=>({zoom:{min:1,max:4,step:1}}),
  getSettings:()=>({zoom:1}),
  applyConstraints:()=>pending.promise
 })
 await s.start()
 s.setZoom(2)
 s.stop()
 pending.resolve()
 await new Promise(r=>setImmediate(r))
 assert.deepEqual(levels,[1])
 assert.deepEqual(scans,[1])
 assert.equal(s.stats()[0],1)
})

test('typing holds the stream, rejects an in-flight invitation and resumes with a fresh frame',async()=>{
 const pending=Promise.withResolvers()
 let frames=0
 const s=fixture({getDecoder:async()=>()=>++frames===1?pending.promise:[url]})
 await s.start()
 s.setReading(false)
 pending.resolve([url])
 await flush()
 assert.equal(frames,1)
 assert.deepEqual(s.stats().slice(0,2),[0,0])
 s.setReading(true)
 await new Promise(r=>setImmediate(r))
 assert.equal(frames,2)
 assert.deepEqual(s.stats().slice(0,2),[1,1])
})
