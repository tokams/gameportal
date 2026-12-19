import {microphone} from './microphone.js';

export function voice({phone,nav,screen,send,t}) {
  const bar=document.createElement('aside');
  bar.className=phone?'microphone':'listeners';
  bar.hidden=true;
  document.body.append(bar);
  const links=new Map(),muted=new Set();
  const mic=phone?microphone(bar,send,t):null;
  let state,context,limiter,volume=1,silent=false,unavailable=false;
  function fail(error) {
    console.error('Voice unavailable',error.name);
    unavailable=true;
    mic?.interrupt();
    render();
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
  const summary=document.createElement('div');
  summary.className='speakers';
  summary.hidden=true;
  if(!phone) {
    summary.innerHTML='<span></span><span></span>';
    document.body.append(summary);
  }
  function render(next){
    if(next?.type==='view') view=next;
    // The room view arrives before the new audio routes on reconnect. Keep local
    // listener controls available, but only show live routes from voiceState.
    if(mic) return mic.sync(state,links.get(state?.routes[0]?.id),unavailable);
    mix();
    const routes=state?.routes??[];
    const speakers=routes.filter(r=>r.speaker);
    const first=speakers[0];
    const linked=view && view.rooms.length>1;
    summary.hidden=!linked || !!view.match || !first;
    summary.firstElementChild.textContent=summary.hidden?'':t('roomLabel',{n:first.room})+' · '+first.speaker.name;
    summary.lastElementChild.textContent=!summary.hidden && speakers.length>1?' +'+(speakers.length-1):'';
    if(!linked) return;
    bar.querySelector('h2').textContent=t('voice');
    bar.querySelector('.sound').hidden=!context || context.state==='running';
    bar.querySelector('.sound').textContent=t('enableSound');
    bar.querySelector('small').textContent=state?.enabled && !unavailable?'':t('noMic');
    const all=bar.querySelector('[data-voice=all]');
    all.textContent=t('muteAll')+' · '+t(silent?'on':'off');
    all.setAttribute('aria-pressed',silent);
    bar.querySelector('label span').textContent=t('volume');
    const rooms=bar.querySelector('.voice-rooms');
    for(const el of [...rooms.children]) if(!view.rooms.some(d=>d.number===+el.dataset.voice && d.number!==view.localRoom)) el.remove();
    for(const d of view.rooms) {
      if(d.number===view.localRoom) continue;
      let el=rooms.querySelector('[data-voice="'+d.number+'"]');
      if(!el) {
        el=document.createElement('button');
        el.dataset.voice=d.number;
        rooms.append(el);
      }
      const name=routes.find(r=>r.room===d.number)?.speaker?.name;
      const label=[t('roomLabel',{n:d.number}),name,d.online?'':t('away'),t(muted.has(d.number)?'muted':'unmuted')].filter(Boolean).join(' · ');
      if(el.textContent!==label) el.textContent=label;
      el.setAttribute('aria-pressed',muted.has(d.number));
    }
    if(!bar.hidden && next?.type!=='view') nav.refresh();
    markSpeakers();
  }
  function markSpeakers(){
    for(const el of document.querySelectorAll('.member[data-player]'))
      el.classList.toggle('speaking',state?.speakers?.includes(el.dataset.player)??false);
  }
  if(!phone){
    bar.setAttribute('role','dialog');
    bar.setAttribute('aria-modal','true');
    bar.setAttribute('aria-labelledby','voice-title');
    bar.innerHTML='<div class="scroll"><header><h2 id="voice-title"></h2><button data-voice="close">×</button></header>'+
      '<small></small><button class="sound" data-voice="enable"></button><button data-voice="all"></button>'+
      '<label><span></span><input data-voice="level" type="range" min="0" max="100" value="100"></label>'+
      '<div class="voice-rooms"></div></div>';
    screen.addEventListener('click',e=>{
      if(!e.target.closest('[data-voice=menu]')) return;
      bar.querySelector('[data-voice=close]').setAttribute('aria-label',t('close'));
      nav.openPanel({root:bar,trigger:'[data-voice=menu]',initial:'.sound,[data-voice=all]',keepOnResume:true});
    });
    bar.onclick=e=>{
      const id=e.target.dataset.voice;
      if(e.target===bar || id==='close') return nav.closePanel();
      if(id==='enable') return context.resume().catch(fail);
      if(id==='all') silent=!silent;
      else if(Number(id)) muted.has(+id)?muted.delete(+id):muted.add(+id);
      else return;
      render();
    };
    bar.oninput=e=>{volume=e.target.value/100;mix()};
  }
  async function event(data){
    if(data.type==='voiceState'){
      for(const n of muted) if(!view?.rooms.some(d=>d.number===n)) muted.delete(n);
      if(state?.routes[0]?.id!==data.routes[0]?.id) unavailable=false;
      state=data;
      for(const l of links.values()) if(!data.routes.some(r=>r.id===l.id)) close(l);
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
          mic?.interrupt();
          close(l);
          send({type:'voiceRetry',id});
        };
        l.timeout=setTimeout(retry,18000);
        pc.onconnectionstatechange=()=>{
          if(links.get(id)!==l) return;
          if(pc.connectionState==='connected') clearTimeout(l.timeout);
          if(pc.connectionState==='failed') retry();
          if(pc.connectionState==='disconnected') {
            mic?.interrupt();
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
  return {event,render,markSpeakers,speaking:()=>!!state?.speakers?.length,reset(){
    for(const l of links.values()) close(l);
    state=null;
    view=null;
    unavailable=false;
    if(!phone) summary.hidden=true;
    render();
  }};
}
