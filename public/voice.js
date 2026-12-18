// Capture requires a local gesture and a live, matching server grant.
export function voice({phone,action,send,t,notify}) {
  const bar=document.createElement('aside');
  bar.className=phone?'microphone':'listeners';
  bar.hidden=true;
  document.body.append(bar);
  const links=new Map(), muted=new Set();
  let held=false,state,stream,press,selected=false,consent=false,unavailable=false,epoch=0,awaiting=0;
  let context,limiter,volume=1,silent=false,seq=0,heartbeat,lastState=0;
  const local=()=>state?.routes[0];
  const command=(op,extra={})=>{
    if(!local()) return;
    send({type:'voice',id:local().id,op,seq:++seq,...extra});
    if(op!=='beat') awaiting=seq;
  };
  function stop(){
    epoch++;
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;
    clearInterval(heartbeat);
    selected=false;
    press=null;
  }
  function interrupt(){
    consent=false;
    if(stream || press || selected) command('stop');
    stop();
    render();
  }
  function fail(error) {
    console.error('Voice unavailable',error.name);
    unavailable=true;
    interrupt();
  }
  function updateMic(){
    const route=local();
    if(!stream || !route) return;
    if(route.ack>=awaiting){
      if(press && route.press!==press) press=null;
      if(selected && route.selected?.id!==state.self) selected=false;
    }
    if(!selected && !press) return stop();
    stream.getAudioTracks()[0].enabled=route.speaker?.id===state.self &&
      ((!!press && route.press===press) || (selected && route.selected?.id===state.self));
  }
  async function begin(always){
    if(!local() || document.hidden || (!always && press)) return;
    if(!always) held=true;
    const other=local().selected;
    if(always && selected) {
      selected=false;
      command('off');
      updateMic();
      return render();
    }
    if(always && other && other.id!==state.self && !confirm(t('switchMic',{name:other.name}))) return;
    if(!consent && !confirm(t('audience'))) return;
    const attempt=++epoch;
    const id=local().id;
    const first=!consent;
    unavailable=false;
    try {
      if(!stream){
        const acquired=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,autoGainControl:true,noiseSuppression:true},video:false});
        const track=acquired.getAudioTracks()[0];
        track.enabled=false;
        consent=true;
        if(attempt!==epoch || id!==local()?.id || document.hidden || (first && !always)){
          track.stop();
          if(!always) notify('againTalk');
          return;
        }
        stream=acquired;
        track.onended=track.onmute=interrupt;
        const sender=links.get(id)?.sender;
        if(!sender) throw Error('No uplink');
        await sender.replaceTrack(track);
        if(attempt!==epoch || stream!==acquired || (!always && !held)) {
          if(stream===acquired) stop();
          track.stop();
          return;
        }
        heartbeat=setInterval(()=>{
          if(document.hidden || performance.now()-lastState>4500) return interrupt();
          command('beat',{press:press||undefined});
        },950);
      }
      if(always){
        selected=true;
        command('select',{previous:other?.id});
      }else{
        press=crypto.randomUUID();
        command('press',{press});
      }
      render();
    } catch(error){if(attempt===epoch) fail(error)}
  }
  function release(){
    held=false;
    if(!press){
      if(!selected && !stream) epoch++;
      return;
    }
    command('release',{press});
    press=null;
    updateMic();
    render();
  }
  if(phone){
    bar.innerHTML='<button class="talk"></button><button class="always"></button><small role="status"></small>';
    const talk=bar.querySelector('.talk');
    talk.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      e.preventDefault();
      talk.setPointerCapture(e.pointerId);
      begin(false);
    };
    talk.onlostpointercapture=release;
    talk.onpointerup=talk.onpointercancel=release;
    talk.oncontextmenu=e=>e.preventDefault();
    talk.onkeydown=e=>{if(e.key===' ' && !e.repeat) begin(false)};
    talk.onkeyup=e=>{if(e.key===' ') release()};
    bar.querySelector('.always').onclick=()=>begin(true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt()});
    window.addEventListener('pagehide',interrupt);
    window.addEventListener('blur',()=>{if(stream) interrupt()});
  }
  function mix(){
    let active=false;
    for(const route of state?.routes??[]){
      const l=links.get(route.id);
      if(!l?.gain) continue;
      const level=silent || muted.has(route.room)?0:volume;
      l.gain.gain.value=level;
      if(level && route.speaker && context.state==='running') active=true;
    }
    const music=document.querySelector('audio');
    if(music) music.volume=active ? .075 : .25;
  }
  function playback(l,track){
    if(!context){
      context=new AudioContext();
      limiter=context.createDynamicsCompressor();
      limiter.threshold.value=-10;
      limiter.ratio.value=18;
      limiter.connect(context.destination);
      context.onstatechange=render;
    }
    l.element=new Audio();
    l.element.muted=true;
    l.element.srcObject=new MediaStream([track]);
    l.source=context.createMediaStreamSource(l.element.srcObject);
    l.gain=context.createGain();
    l.source.connect(l.gain).connect(limiter);
    render();
  }
  function close(l){
    clearTimeout(l.timeout);
    l.pc?.close();
    l.source?.disconnect();
    l.gain?.disconnect();
    if(l.element) l.element.srcObject=null;
    links.delete(l.id);
  }
  let view;
  function render(next){
    if(next?.type==='view') view=next;
    bar.hidden=!state?.multiple;
    document.body.classList.toggle('withMic',phone && !bar.hidden);
    if(phone){
      const route=local();
      const talk=bar.querySelector('.talk'),always=bar.querySelector('.always');
      talk.textContent=t('talk');
      always.textContent=t('always');
      talk.disabled=always.disabled=!route || !links.get(route.id)?.sender;
      always.setAttribute('aria-pressed',String(selected));
      const live=stream?.getAudioTracks()[0].enabled && links.get(route?.id)?.pc.connectionState==='connected';
      talk.classList.toggle('primary',!!live);
      bar.querySelector('small').textContent=!route || unavailable?t('noMic'):live?t('live'):
        selected && route.speaker?t('pausedMic',{name:route.speaker.name}):t('micOff');
      return;
    }
    mix();
    if(bar.hidden) return;
    const focus=bar.contains(document.activeElement)?document.activeElement.dataset.voice:null;
    const open=bar.querySelector('details')?.open;
    const label=state.routes.filter(r=>r.speaker).map(r=>t('roomLabel',{n:r.room})+' · '+r.speaker.name).join(', ');
    const controls=view?.match?view.rooms.filter(d=>!d.host && (view.host || d.number===view.localRoom)).map(d=>
      '<button data-voice="remove-'+d.number+'">'+(view.host?t('removeTV')+' · '+t('roomLabel',{n:d.number}):t('leaveTV'))+'</button>').join(''):'';
    const blocked=context && context.state!=='running';
    bar.innerHTML='<details'+(open?' open':'')+'><summary data-voice="menu">'+
      (blocked?t('enableSound'):label||t(state.enabled?'voice':'noMic'))+'</summary><div class="scroll">'+
      '<button data-voice="all" aria-pressed="'+silent+'">'+t('muteAll')+'</button>'+
      '<label>'+t('volume')+'<input data-voice="level" type="range" min="0" max="100" value="'+Math.round(volume*100)+'"></label>'+
      state.routes.map(r=>'<button data-voice="'+r.room+'" aria-pressed="'+muted.has(r.room)+'">'+t('muteRoom',{n:r.room})+'</button>').join('')+controls+'</div></details>';
    if(focus) bar.querySelector('[data-voice="'+focus+'"]')?.focus();
    markSpeakers();
  }
  function markSpeakers(){
    for(const el of document.querySelectorAll('.member[data-player]'))
      el.classList.toggle('speaking',state?.speakers?.includes(el.dataset.player)??false);
  }
  if(!phone){
    bar.onclick=e=>{
      if(context?.state==='suspended') context.resume().catch(fail);
      const id=e.target.dataset.voice;
      if(id?.startsWith('remove-')){
        const room=Number(id.slice(7)),count=view.players.filter(p=>p.room===room).length;
        if(confirm(t('disconnectTV',{n:room,count}))) action('removeTV',{room,count});
        return;
      }
      if(id==='all') silent=!silent;
      else if(Number(id)) muted.has(+id)?muted.delete(+id):muted.add(+id);
      else return;
      render();
    };
    bar.oninput=e=>{volume=e.target.value/100;mix()};
    window.addEventListener('keydown',e=>{
      if(bar.hidden || bar.contains(e.target)) return;
      if(e.key==='ArrowDown' && document.querySelector('.matchbar') && !document.querySelector('.decision:not([hidden])')){
        e.preventDefault();
        bar.querySelector('summary')?.focus();
      }
    });
    bar.onkeydown=e=>{
      const d=bar.querySelector('details');
      if(e.key==='Escape'||(!d.open && e.key==='ArrowUp')){
        e.preventDefault();
        d.open=false;
        document.querySelector('[data-act=gear],.matchbar button:not([hidden]),.scores button')?.focus();
        return;
      }
      if(!d.open || !['ArrowDown','ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const options=[...bar.querySelectorAll('[data-voice]')];
      options[(options.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+options.length)%options.length].focus();
    };
  }
  async function event(data){
    if(data.type==='voiceState'){
      lastState=performance.now();
      if(state && state.rooms.some(n=>!data.rooms.includes(n))) for(const n of [...muted]) if(!data.rooms.includes(n)) muted.delete(n);
      if(phone && state && data.rooms.some(n=>!state.rooms.includes(n))) notify('listener');
      if(phone && local()?.id!==data.routes[0]?.id) {stop();awaiting=0;unavailable=false}
      state=data;
      for(const l of links.values()) if(!data.routes.some(r=>r.id===l.id)) close(l);
      if(phone) updateMic();
      return render();
    }
    if(!state?.routes.some(r=>r.id===data.id)) return;
    const id=data.id;
    try{
      if(data.type==='ice'){
        const {urls,username,credential}=data;
        const pc=new RTCPeerConnection({iceServers:[{urls,username,credential}]});
        const l={pc,id};
        links.set(id,l);
        const retry=()=>{
          if(!links.has(id)) return;
          if(phone) interrupt();
          close(l);
          send({type:'voiceRetry',id});
        };
        l.timeout=setTimeout(retry,18000);
        pc.onconnectionstatechange=()=>{
          if(pc.connectionState==='connected') clearTimeout(l.timeout);
          if(pc.connectionState==='failed') retry();
          if(pc.connectionState==='disconnected') {
            if(phone) interrupt();
            clearTimeout(l.timeout);
            l.timeout=setTimeout(retry,4500);
          }
          render();
        };
        const transceiver=pc.addTransceiver('audio',{direction:phone?'sendonly':'recvonly'});
        if(phone) l.sender=transceiver.sender;
        else pc.ontrack=e=>playback(l,e.track);
        render();
        const offer=await pc.createOffer();
        await pc.setLocalDescription(offer);
        if(links.has(id)) send({type:'voiceOffer',id,sdp:offer.sdp});
      }else if(data.type==='answer' && links.has(id)){
        await links.get(id).pc.setRemoteDescription({type:'answer',sdp:data.sdp});
      }
    }catch(error){if(links.has(id)) fail(error)}
  }
  return {event,render,markSpeakers,reset(){
    stop();
    for(const l of links.values()) close(l);
    state=null;
    view=null;
    consent=false;
    muted.clear();
    render();
  }};
}
