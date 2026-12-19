// Capture is local. Only the server's current route and grant can enable the track.
const paths={
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',
  unlocked:'M5 11h14v10H5ZM8 11V7a4 4 0 0 1 8 0',
  locked:'M5 11h14v10H5ZM8 11V7a4 4 0 0 1 8 0v4',
  live:'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
  paused:'M8 5v14m8-14v14',
  error:'M12 3 2 21h20ZM12 10v4m0 3v.1',
  audience:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
  connecting:'M21 12a9 9 0 1 1-9-9m0 4v5l3 2'
};
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
  stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;

export function microphone(bar,send,t) {
  bar.innerHTML='<div role="status"><span></span><button class="retry-mic" hidden></button></div>'+
    '<button class="talk"></button><button class="always"></button>';
  const talk=bar.querySelector('.talk'),lock=bar.querySelector('.always');
  const line=bar.querySelector('span'),retry=bar.querySelector('.retry-mic');
  function reserveBar() {
    if(!bar.hidden)document.body.style.setProperty('--mic-height',bar.getBoundingClientRect().height+'px');
  }
  new ResizeObserver(reserveBar).observe(bar);

  let state,route,link,track,pending,held,press,heartbeat,lastState;
  let unavailable=false,selected=false,seq=0,awaiting=0,blocked=false,guidance=false,failed=false,listenerTimer;
  const connected=()=>link?.pc.connectionState==='connected';
  const granted=()=>route?.speaker?.id===state?.self && (
    (press && route.press===press) || (selected && route.selected?.id===state.self));
  const live=()=>track?.enabled && track.readyState==='live' && !track.muted && connected() && granted();

  function command(op,extra={}) {
    if(op!=='beat') awaiting=seq+1;
    send({type:'voice',id:route.id,op,seq:++seq,...extra});
  }
  function stop() {
    pending=held=press=null;
    selected=false;
    clearInterval(heartbeat);
    clearTimeout(listenerTimer);
    listenerTimer=null;
    if(track) {
      track.onended=track.onmute=null;
      track.stop();
      track=null;
    }
  }
  function interrupt() {
    const active=press || selected;
    stop();
    if(active) command('stop');
    render();
  }
  function updateTrack() {
    if(!track || pending) return;
    if(route.ack>=awaiting) {
      if(press && route.press!==press) press=null;
      if(selected && route.selected?.id!==state.self) selected=false;
    }
    if(!selected && !press) return stop();
    track.enabled=!!granted() && connected();
  }
  async function begin(mode) {
    if(pending || !link?.sender || document.hidden || (blocked && mode!=='retry')) return;
    if(mode==='select' && selected) {
      selected=false;
      command('off');
      updateTrack();
      return render();
    }
    const previous=route.selected?.id;
    failed=false;
    if(!track) {
      const attempt=pending={mode};
      render();
      try {
        const acquired=await navigator.mediaDevices.getUserMedia({
          audio:{echoCancellation:true,autoGainControl:true,noiseSuppression:true},video:false
        });
        const mic=acquired.getAudioTracks()[0];
        mic.enabled=false;
        if(pending!==attempt || document.hidden) {
          mic.stop();
          return;
        }
        blocked=guidance=false;
        if(mode==='retry') {
          mic.stop();
          pending=null;
          return render();
        }
        track=mic;
        track.onended=track.onmute=interrupt;
        await link.sender.replaceTrack(track);
        if(pending!==attempt) return;
        pending=null;
        lastState=performance.now();
        heartbeat=setInterval(()=>{
          if(document.hidden || performance.now()-lastState>4500) return interrupt();
          command('beat',{press:press||undefined});
        },950);
      } catch(error) {
        if(pending!==attempt) return;
        stop();
        blocked=error.name==='NotAllowedError' || error.name==='SecurityError';
        guidance=blocked && mode==='retry';
        if(!blocked) {
          console.error('Microphone capture failed',error.name);
          failed=true;
        }
        return render();
      }
    }
    if(mode==='select') {
      selected=true;
      command('select',{previous});
    } else {
      press=crypto.randomUUID();
      command('press',{press});
    }
    render();
  }
  function hold(id) {
    if(held!=null || pending || talk.disabled) return;
    held=id;
    begin('press');
  }
  function release(id) {
    if(held!==id) return;
    held=null;
    if(pending?.mode==='press') stop();
    if(press) {
      command('release',{press});
      press=null;
      updateTrack();
    }
    render();
  }
  talk.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    e.preventDefault();
    talk.setPointerCapture(e.pointerId);
    hold(e.pointerId);
  };
  talk.onpointerup=talk.onpointercancel=talk.onlostpointercapture=e=>release(e.pointerId);
  talk.oncontextmenu=e=>e.preventDefault();
  talk.onkeydown=e=>{
    if(e.key!==' ') return;
    e.preventDefault();
    if(!e.repeat) hold('space');
  };
  window.addEventListener('keyup',e=>{if(e.key===' ') release('space')});
  talk.onblur=()=>release('space');
  lock.onpointerdown=retry.onpointerdown=e=>e.preventDefault();
  lock.onclick=()=>begin('select');
  retry.onclick=()=>begin('retry');
  document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt()});
  window.addEventListener('pagehide',interrupt);
  window.addEventListener('blur',interrupt);

  function render() {
    const wasHidden=bar.hidden;
    bar.hidden=!state?.multiple || !!state.listenOnly;
    document.body.classList.toggle('withMic',!bar.hidden);
    if(bar.hidden) return;
    const owner=route?.selected;
    const other=owner && owner.id!==state.self;
    const mine=selected && owner?.id===state.self;
    const paused=mine && route.speaker && route.speaker.id!==state.self;
    const transmitting=live();
    const ready=!unavailable && link?.sender && !['closed','failed','disconnected'].includes(link.pc.connectionState);
    const denied=blocked && !!route;
    const [kind,text]=!route || unavailable || failed?['error',t('noMic')]:
      pending?['connecting',t('connectingMic')]:
      denied?['error',t(guidance?'micGuidance':'blockedMic')]:
      transmitting?['live',t(listenerTimer?'listener':'live')]:
      paused?['paused',t('pausedMic',{name:route.speaker.name})]:
      !ready || !connected() || press || selected?['connecting',t('connectingMic')]:
      other?['mic',t('otherMic',{name:owner.name})]:['audience',t('audience')];
    if(line.getAttribute('aria-label')!==text || bar.dataset.status!==kind) {
      bar.dataset.status=kind;
      line.setAttribute('aria-label',text);
      line.innerHTML=icon(kind)+'<span></span>';
      line.lastElementChild.textContent=text;
    }
    retry.hidden=!denied || !!pending;
    retry.textContent=t('retryMic');
    retry.title=t('micGuidance');
    retry.setAttribute('aria-label',t('retryMic')+' · '+t('micGuidance'));
    talk.disabled=!ready || denied;
    lock.disabled=talk.disabled || !!pending;
    talk.classList.toggle('held',held!=null);
    lock.setAttribute('aria-pressed',String(!!mine));
    const label=t(mine?'turnOff':other?'takeOver':'always');
    const talkLabel=t('talk');
    const symbol=transmitting?'live':'mic';
    if(talk.textContent!==talkLabel || talk.dataset.icon!==symbol) {
      talk.dataset.icon=symbol;
      talk.innerHTML=icon(symbol)+talkLabel;
    }
    if(lock.textContent!==label) lock.innerHTML=icon(mine?'locked':'unlocked')+label;
    if(wasHidden)reserveBar();
  }
  function sync(next,uplink,offline) {
    unavailable=offline;
    const nextRoute=next?.routes[0];
    if(route?.id!==nextRoute?.id || !next) {
      stop();
      failed=false;
      awaiting=0;
    } else if(live() && next.rooms.some(n=>!state.rooms.includes(n))) {
      clearTimeout(listenerTimer);
      listenerTimer=setTimeout(()=>{listenerTimer=null;render()},3000);
    }
    if(state!==next) lastState=performance.now();
    state=next;
    route=nextRoute;
    link=uplink;
    updateTrack();
    render();
  }
  return {sync,interrupt};
}
