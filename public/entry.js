// Synchronous disposal belongs to the phone entry screen. Call this ONCE per fresh mount.
// Use a trusted, configured HTTPS origin (normally location.origin). No redirect to scanned text.
import {scanner,decoder,readCode} from './scanner.js'
export function mountEntry({video,zoomGroup,form,input,scanButton,origin,loadFallback,setState,
  submitCode,resolveInvite,auto=true,doc=document,win=window}){
  const abort=new AbortController(), opts={signal:abort.signal}
  let active=true,state,live=false,editing=false
  function destroy(){active=false;abort.abort();engine.stop()}
  function commit(fn,arg){if(active){destroy();fn(arg)}}
  function render(){
    zoomGroup.hidden=!live||state==='pending'||editing
    setState(state,live,editing)
  }
  function status(value){
    state=value
    live=['pending','scanning','multiple','wrong'].includes(value)
    render()
  }
  const engine=scanner({video,origin,getDecoder:()=>decoder(loadFallback),
    onZoom(level,crop){
      video.style.transform=crop===1?'':`scale(${crop})`
      for(const button of zoomGroup.querySelectorAll('[data-zoom]'))
        button.setAttribute('aria-pressed',String(Number(button.dataset.zoom)===level))
    },
    onState:status,onInvite:data=>commit(resolveInvite,data)})
  function start(){
    if(!active||live||doc.hidden)return
    if(!win.isSecureContext||!win.navigator?.mediaDevices?.getUserMedia)return status('unavailable')
    if(editing)input.blur()
    engine.start()
  }
  function hide(){
    if(!active||!live)return
    engine.stop()
    if(editing)input.blur()
    status('paused')
  }
  function edit(value){
    if(editing===value)return
    editing=value
    engine.setReading(!editing)
    render()
  }
  // Dismissing a phone keyboard with Back can leave the input focused.
  // Only finish an edit on a return from a keyboard-sized height change.
  const viewport=win.visualViewport??win
  const height=()=>win.visualViewport?.height??win.innerHeight
  let fullHeight,keyboard=false
  input.addEventListener('focus',()=>{
    fullHeight=height()
    keyboard=false
    edit(true)
  },opts)
  input.addEventListener('blur',()=>edit(false),opts)
  viewport.addEventListener('resize',()=>{
    if(!editing)return
    const covered=fullHeight-height()
    if(covered>100)keyboard=true
    if(keyboard&&covered<60)input.blur()
  },opts)
  // Keep the Join button under the pointer through the click.
  form.addEventListener('mousedown',e=>{
    if(editing&&e.target.closest('button[type=submit]'))e.preventDefault()
  },opts)
  form.addEventListener('submit',e=>{
    e.preventDefault()
    const code=readCode(input.value)
    if(!code)return
    commit(submitCode,code)
  },opts)
  zoomGroup.addEventListener('click',event=>{
    const button=event.target.closest('[data-zoom]')
    if(button)engine.setZoom(Number(button.dataset.zoom))
  },opts)
  scanButton.addEventListener('click',start,opts) // type=button
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)hide()},opts)
  win.addEventListener('pagehide',hide,opts)
  win.addEventListener('popstate',hide,opts)
  if(auto&&!doc.hidden)start()
  else status(auto?'paused':'manual')
  return {destroy,start}
}
