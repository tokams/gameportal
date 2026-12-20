// This module never navigates or submits a seat. Pass an origin from trusted app configuration.
// Returns only validated inputs for the existing session entry points.
export function readInvite(raw,origin){
  if(typeof raw!=='string'||typeof origin!=='string'||!origin.startsWith('https://'))return null
  const prefix=origin+'/join#'
  if(!raw.startsWith(prefix)||raw.length!==prefix.length+49)return null
  const m=/^([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{32})$/.exec(raw.slice(prefix.length))
  return m?{room:m[1],key:m[2]}:null
}
export function readCode(text){
  return typeof text==='string'&&/^[0-9]{3} ?[0-9]{3}$/.test(text)?text.replace(' ',''):null
}
// browser sizer and detector. loadFallback returns jsQR. Use a same-origin lazy import.
export async function decoder(loadFallback){
  let detector,fallback
  try{
    if((await globalThis.BarcodeDetector?.getSupportedFormats())?.includes('qr_code'))
      detector=new BarcodeDetector({formats:['qr_code']})
  }catch(error){console.warn('Native QR detection unavailable',error.name)}
  if(!detector)fallback=await loadFallback()
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  return async video=>{
    if(video.readyState<2||!video.videoWidth)return []
    const n=Math.min(video.videoWidth,video.videoHeight),s=Math.min(n,800)
    if(canvas.width!==s)canvas.width=canvas.height=s
    ctx.drawImage(video,(video.videoWidth-n)/2,(video.videoHeight-n)/2,n,n,0,0,s,s)
    if(detector){
      try{return (await detector.detect(canvas)).map(r=>r.rawValue)}
      catch(error){console.warn('Native QR detection failed',error.name);detector=null;fallback=await loadFallback()}
    }
    const hit=fallback(ctx.getImageData(0,0,s,s).data,s,s,{inversionAttempts:'dontInvert'})
    if(!hit)return []
    // jsQR reports a single symbol. Mask its quadrilateral and check for ambiguity.
    const p=hit.location
    ctx.beginPath()
    for(const point of [p.topLeftCorner,p.topRightCorner,p.bottomRightCorner,p.bottomLeftCorner])
      ctx.lineTo(point.x,point.y)
    ctx.closePath()
    ctx.fillStyle='white'
    ctx.fill()
    const second=fallback(ctx.getImageData(0,0,s,s).data,s,s,{inversionAttempts:'dontInvert'})
    return second?[hit.data,second.data]:[hit.data]
  }
}
const release=s=>s?.getTracks().forEach(t=>t.stop())
export function scanner({video,origin,getDecoder,onState,onInvite,
  request=c=>navigator.mediaDevices.getUserMedia(c),interval=165}){
  let epoch=0,timer,stream
  function stop(){
    epoch++;clearTimeout(timer)
    release(stream);stream=null;video.pause();video.srcObject=null
  }
  async function start(){
    stop()
    const run=epoch
    function fail(reason){if(epoch===run){stop();onState(reason)}}
    onState('pending')
    let next
    try{next=await request({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}})}
    catch(e){return fail(e.name==='NotAllowedError'?'denied':e.name==='NotReadableError'?'busy':'unavailable')}
    if(epoch!==run)return release(next)
    stream=next
    for(const track of stream.getTracks())track.addEventListener('ended',()=>fail('unavailable'),{once:true})
    video.muted=true;video.playsInline=true;video.srcObject=stream
    try{await video.play()}catch{return fail('tap')}
    if(epoch!==run)return
    let decode
    try{decode=await getDecoder()}catch{return fail('unsupported')}
    if(epoch!==run)return
    onState('scanning')
    let prior=''
    async function tick(){
      if(epoch!==run)return
      let raw
      try{raw=await decode(video)}catch{return fail('unsupported')}
      if(epoch!==run)return
      const valid=raw.map(v=>readInvite(v,origin)).filter(Boolean)
      if(valid.length===1){stop();onInvite(valid[0]);return}
      const code=valid.length>1?'multiple':raw.length?'wrong':'scanning'
      if(code!==prior)onState(code)
      prior=code
      if(epoch===run)timer=setTimeout(tick,interval)
    }
    tick()
  }
  return {start,stop}
}
