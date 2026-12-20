import {label,card,hint} from './ui.js';

export function phoneGame({screen,t,send}){
  const abort=new AbortController(),options={signal:abort.signal};
  const qa=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  let received=0,current,seq=0,turn=0,drive=0,enabled=false,stick,recover=false,last=0,dirty=false;
  const keys=new Set(),captures=new Map();
  const el=s=>screen.querySelector(s);
  const input=live=>{
    send({op:'input',seq:++seq,turn,drive,live});
    last=performance.now();dirty=false;
  };
  function press(key){
    if(!enabled)return;
    if(dirty)input(true);
    send({op:'press',key,seq:++seq,...(key==='grab'&&{targetRev:current.card.count})});
  }
  function clear(notify=true){
    drive=turn=0;stick=undefined;keys.clear();recover=false;
    for(const [id,node] of captures)if(node.hasPointerCapture(id))node.releasePointerCapture(id);
    captures.clear();
    const knob=el('.sc-stick i');
    if(knob)knob.style.transform='';
    if(notify&&enabled)input(false);
    dirty=false;
  }
  function steer(x,y){
    const axis=n=>Math.sign(n)*Math.max(0,Math.min(1,(Math.abs(n)-.085)/.915));
    turn=axis(x)*el('input[type=range]').valueAsNumber;
    drive=axis(-y);
    dirty=true;
  }
  const interval=setInterval(()=>{
    if(!enabled)return;
    const now=current.tick+(performance.now()-received)*.06;
    el('#sc-sniff').disabled=!current.card.item||current.card.sniff>now;
    if(el('#sc-bark'))el('#sc-bark').disabled=current.card.bark>now;
    if(keys.size){
      const held=key=>Number(keys.has(key));
      steer(held('d')+held('arrowright')-held('a')-held('arrowleft'),
        held('s')+held('arrowdown')-held('w')-held('arrowup'));
    }
    if(dirty||((stick!==undefined||recover||keys.size)&&performance.now()-last>=120))input(true);
  },45);
  function bind(target,down,move,up){
    target.onpointerdown=e=>{
      if(!enabled||e.button!==0||[...captures.values()].includes(target))return;
      e.preventDefault();
      target.setPointerCapture(e.pointerId);
      captures.set(e.pointerId,target);
      down(e);
    };
    target.onpointermove=e=>{if(captures.get(e.pointerId)===target)move?.(e);};
    function release(e){
      if(captures.get(e.pointerId)!==target)return;
      captures.delete(e.pointerId);
      up?.();
    }
    target.onpointerup=target.onlostpointercapture=target.onpointercancel=release;
  }
  function beginRecovery(){recover=true;input(true);press('recover');}
  function endRecovery(){recover=false;press('cancel');}
  function interact(){press(current.card.grab?'grab':'nudge');}
  function controls(v,me){
    screen.innerHTML=`<section class="sc-phone">
      <header>${label(me,t)}<div class="sc-object"></div>
        ${v.settings.mode==='pack'?`<button id="sc-bark">${t('snout.bark')}</button>`:''}
        <button id="sc-options" aria-label="${t('snout.settings')}">⚙</button></header>
      <div class="sc-pads">
        <div class="sc-stick" aria-label="${t('snout.movePad')}"><div><i>✤</i><span aria-hidden="true">▲</span><span aria-hidden="true">▼</span></div><small>${t('snout.move')}</small></div>
        <div class="sc-buttons"><button id="sc-jump">${t('snout.jump')}</button>
          <button id="sc-sniff">${t('snout.sniff')}</button><button id="sc-use"></button></div>
      </div>
      <footer><small class="sc-rotate">${t('snout.rotate')}</small><strong class="sc-hint"></strong></footer>
      <div class="sc-wait"></div>
      <div class="sc-preferences" hidden>
        <label>${t('snout.sensitivity')} <input type="range" min="0.4" max="1" step="0.1" value="1"></label>
        <button id="sc-recover">${t('snout.holdRecover')}</button>
        <button class="primary">${t('back')}</button>
      </div></section>`;
    const pad=el('.sc-stick');
    function move(e){
      const r=pad.firstElementChild.getBoundingClientRect();
      const dx=e.clientX-r.x-r.width/2,dz=e.clientY-r.y-r.height/2;
      const radius=r.width*.36,len=Math.max(radius,Math.hypot(dx,dz));
      const x=dx/len,z=dz/len;
      steer(x,z);
      el('.sc-stick i').style.transform=`translate(${x*radius}px,${z*radius}px)`;
      dirty=true;
    }
    bind(pad,e=>{stick=e.pointerId;move(e);},move,()=>{
      stick=undefined;turn=drive=0;el('.sc-stick i').style.transform='';input(true);
    });
    bind(el('#sc-jump'),()=>press('jump'));
    bind(el('#sc-sniff'),()=>press('sniff'));
    bind(el('#sc-use'),interact);
    if(el('#sc-bark'))bind(el('#sc-bark'),()=>press('bark'));
    el('#sc-options').onclick=()=>{clear();el('.sc-preferences').hidden=false;};
    el('.sc-preferences button.primary').onclick=()=>{clear();el('.sc-preferences').hidden=true;};
    bind(el('#sc-recover'),beginRecovery,undefined,endRecovery);
    if(qa){
      window.addEventListener('keydown',e=>{
        if(!enabled||e.repeat)return;
        const k=e.key.toLowerCase();
        if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].includes(k))keys.add(k);
        else if(k==='r')beginRecovery();
        else if(k==='e')interact();
        else if([' ','b','q'].includes(k))press(({' ':'jump',b:'bark',q:'sniff'})[k]);
      },options);
      window.addEventListener('keyup',e=>{
        const k=e.key.toLowerCase();
        if(k==='r')endRecovery();
        if(keys.delete(k))steer(0,0);
      },options);
    }
  }
  for(const event of ['blur','orientationchange','pagehide'])window.addEventListener(event,()=>clear(),options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},options);
  return {
    render(v){
      const me=v.setup.entries.find(p=>p.id===v.self);
      if(!me.play){
        screen.innerHTML=`<section class="center"><h1>${t('snout.spectator')}</h1><p>${t('snout.joinNext')}</p></section>`;
        return;
      }
      if(!current)controls(v,me);
      if(current?.card&&v.card?.count>current.card.count)navigator.vibrate?.(50);
      seq=Math.max(seq,v.seq??0);
      received=performance.now();
      current=v;
      if(v.phase!=='hunt')clear(false);
      enabled=v.phase==='hunt';
      el('.sc-wait').hidden=enabled;
      el('.sc-wait').textContent=enabled?'':v.phase==='countdown'?t('snout.getReady'):t('snout.'+v.phase);
      if(!v.card)return;
      el('.sc-object').innerHTML=card(v.card,v.settings,t);
      el('.sc-hint').innerHTML=hint(v.card,t);
      el('#sc-use').textContent=t(v.card.grab?'snout.grab':'snout.nudge');
      el('#sc-use').classList.toggle('eligible',v.card.grab);
      el('#sc-sniff').disabled=!v.card.item;
    },
    pause(){clear(false);enabled=false;},
    offline(){clear(false);enabled=false;},
    destroy(){clear(false);clearInterval(interval);abort.abort();}
  };
}
