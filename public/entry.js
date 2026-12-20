// Synchronous disposal belongs to the phone entry screen. Call this ONCE per fresh mount.
// Use a trusted, configured HTTPS origin (normally location.origin). No redirect to scanned text.
import {scanner,decoder,readCode} from './scanner.js'
export function mountEntry({video,form,input,scanButton,origin,loadFallback,setState,
  submitCode,resolveInvite,auto=true,doc=document,win=window}){
  const abort=new AbortController(), opts={signal:abort.signal}
  let active=true,scanning=false
  function stop(){scanning=false;engine.stop()}
  function destroy(){active=false;abort.abort();stop()}
  function commit(fn,arg){if(active){destroy();fn(arg)}}
  function status(value){
    scanning=['pending','scanning','multiple','wrong'].includes(value)
    setState(value)
  }
  const engine=scanner({video,origin,getDecoder:()=>decoder(loadFallback),
    onState:status,onInvite:data=>commit(resolveInvite,data)})
  function start(){
    if(!active||scanning||doc.hidden)return
    if(!win.isSecureContext||!win.navigator?.mediaDevices?.getUserMedia)return status('unavailable')
    engine.start()
  }
  function manual(){if(active){stop();status('manual')}}
  function hide(){if(active&&scanning){stop();status('paused')}}
  input.addEventListener('focus',manual,opts)
  input.addEventListener('input',()=>{if(scanning)manual()},opts)
  form.addEventListener('submit',e=>{
    e.preventDefault();stop()
    const code=readCode(input.value)
    if(!code)return status('invalid')
    commit(submitCode,code)
  },opts)
  scanButton.addEventListener('click',start,opts) // type=button
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)hide()},opts)
  win.addEventListener('pagehide',hide,opts)
  win.addEventListener('popstate',hide,opts)
  if(auto&&!doc.hidden)start()
  else status(auto?'paused':'manual')
  return {destroy,manual,start}
}
