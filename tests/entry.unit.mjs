import test from 'node:test'
import assert from 'node:assert/strict'
import {mountEntry} from '../public/entry.js'
function make(auto=true){
 const win=new EventTarget(),doc=new EventTarget(),input=new EventTarget(),form=new EventTarget(),scanButton=new EventTarget(),states=[],codes=[]
 let asks=0
 win.isSecureContext=true
 win.navigator={mediaDevices:{getUserMedia:async()=>{asks++;throw {name:'NotAllowedError'}}}}
 const video={pause(){}}
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator')
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:win.navigator})
 const e=mountEntry({win,doc,form,input,zoomGroup:new EventTarget(),video,auto,scanButton,origin:'https://gameportal.invalid',setState:v=>states.push(v),submitCode:v=>codes.push(v)})
 if(original)Object.defineProperty(globalThis,'navigator',original)
 else delete globalThis.navigator
 return {win,doc,input,form,states,codes,asks,e}
}
test('fresh entry automatically requests once and falls back',async()=>{const f=make();await new Promise(r=>setImmediate(r));assert.equal(f.asks,1);assert.deepEqual(f.states,['pending','denied']);f.e.destroy()})
test('manual recovery avoids camera and submits once',()=>{const f=make(false);assert.equal(f.asks,0);f.input.value='007 008';for(let i=0;i<2;i++)f.form.dispatchEvent(new Event('submit'));assert.deepEqual(f.codes,['007008'])})
test('hidden page never retries on its own',async()=>{const f=make();f.doc.hidden=true;f.doc.dispatchEvent(new Event('visibilitychange'));f.doc.hidden=false;f.doc.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setImmediate(r));assert.deepEqual(f.states,['pending','paused']);f.e.destroy()})
