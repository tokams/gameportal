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
  return async (video,crop=1)=>{
    if(video.readyState<2||!video.videoWidth)return []
    // Match the centered, square object-fit:cover preview at every orientation.
    const side=Math.min(video.videoWidth,video.videoHeight),n=side/crop,s=Math.min(side,800)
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
export const zoomLevels=Object.freeze([1,2,3,4])

// Camera zoom is optional. Only crop the part of the requested magnification
// the existing video track didn't supply, including ignored advanced constraints.
function cameraZoom(track){
  const range=track.getCapabilities?.().zoom,base=track.getSettings?.().zoom
  if(!(base>0 && range?.max>base))return level=>level
  return async level=>{
    const target=base*level,{min,max,step}=range
    const limit=Math.min(target,max)
    const zoom=step>0?min+Math.floor((limit-min)/step+1e-7)*step:limit
    try{await track.applyConstraints({advanced:[{zoom:level===1?base:zoom}]})}
    catch(error){
      if(!['NotAllowedError','NotSupportedError','OverconstrainedError'].includes(error.name))throw error
      console.warn('Camera zoom unavailable',error.name)
    }
    const applied=track.getSettings().zoom
    if(!(applied>0 && applied<=target+1e-6))throw Error('Camera did not return to the requested field of view')
    return Math.max(1,target/applied)
  }
}
const release=s=>s?.getTracks().forEach(t=>t.stop())
export function scanner({video,origin,getDecoder,onState,onInvite,onZoom,
  request=c=>navigator.mediaDevices.getUserMedia(c),interval=165}){
  let epoch=0,timer,stream,refresh,reading=true,level=1
  function setReading(enabled){
    if(reading===enabled)return
    reading=enabled
    refresh?.()
  }
  function setZoom(value){
    if(!zoomLevels.includes(value))throw RangeError('Invalid scanner zoom')
    if(!refresh||value===level)return
    level=value
    refresh()
  }
  function stop(){
    epoch++;clearTimeout(timer);timer=refresh=null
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
    level=1
    let crop=1
    onZoom(level,crop)
    video.muted=true;video.playsInline=true;video.srcObject=stream
    try{await video.play()}catch{return fail('tap')}
    if(epoch!==run)return
    let decode
    try{decode=await getDecoder()}catch{return fail('unsupported')}
    if(epoch!==run)return
    const adjust=cameraZoom(stream.getVideoTracks()[0])
    let prior='scanning',revision=0,applied=1,busy=false
    // A tap or edit invalidates any outstanding detection. Finish it before
    // sampling again so two camera adjustments or reads can never overlap.
    refresh=()=>{
      revision++
      clearTimeout(timer)
      if(!busy)tick()
    }
    onState('scanning')
    async function tick(){
      if(epoch!==run||!reading)return
      const frame=revision
      busy=true
      await sample(frame)
      busy=false
      if(epoch!==run||!reading)return
      if(frame!==revision)return tick()
      timer=setTimeout(tick,interval)
    }
    async function sample(frame){
      if(level!==applied){
        const target=level
        try{crop=await adjust(target)}
        catch(error){
          if(epoch===run)console.warn('Camera zoom failed',error.name)
          return fail('unavailable')
        }
        if(epoch!==run)return
        applied=target
        onZoom(target,crop)
        if(frame!==revision)return
      }
      let raw
      try{raw=await decode(video,crop)}catch{return fail('unsupported')}
      if(epoch!==run||frame!==revision)return
      const valid=raw.map(v=>readInvite(v,origin)).filter(Boolean)
      if(valid.length===1){stop();onInvite(valid[0]);return}
      const code=valid.length>1?'multiple':raw.length?'wrong':'scanning'
      if(code!==prior)onState(code)
      prior=code
    }
    tick()
  }
  return {start,stop,setZoom,setReading}
}
