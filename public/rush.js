import {optionsFor,buildApply} from './rush-settings.js';
import {pauseScreen,countdown} from './ui.js';
import {icon} from './rush-icons.js';
import {review} from './rush-review.js';
import {finaleUI} from './rush-finale.js';

const seconds=v=>v.settings.mode==='classic'?v.settings.classicSeconds:v.settings.seconds;
export function rules(v,t) {
  const classic=v.settings.mode==='classic';
  if(v.match) return t(classic?'rush.classicRules':'rush.rules');
  const guide=v.settings.rounds===1?t('rush.noPrizes'):
    t(classic?'rush.classicPrizes':'rush.rushPrizes',v.options.points)+' '+t(classic?'rush.prizeRule':'rush.soloRule');
  return t(classic?'rush.classicShort':'rush.rules')+'<span class="prize-guide">'+guide+'</span>';
}
export const warnings=(v,t)=>v.available?'':'<em>'+t('rush.selection')+'</em>';
export function summaryLine(v,t) {
  return [t('rush.'+v.settings.mode),t('rush.length',{count:v.settings.rounds}),t('rush.duration',{seconds:seconds(v)})].join(' · ');
}
export function summary(v,t) {
  const {selected,total}=optionsFor(v).rows[3];
  return `<p class="summary">${rules(v,t)}<b>${summaryLine(v,t)} · ${t('rush.spelling')} ${t('rush.'+v.settings.spelling)} · ${t('rush.categories')} ${selected} / ${total}</b></p>`;
}
export {buildApply};
export function lobby(v,t){
  const {modes,rows}=optionsFor(v);
  const classic=v.settings.mode==='classic',format=x=>t('rush.'+x);
  const categories=rows[3],enabled=categories.items.filter(x=>x.checked);
  const example=enabled.find(x=>x.id==='city')??enabled[0];
  const sample=example?t('rush.sample_'+example.id):null;
  const art=sample?`<div class="flash"></div><div class="floating">
    <div class="letter side">${icon('country')}</div><div class="letter side right">${icon(example.id)}</div>
    <div class="letter">${sample[0]}</div></div><div class="example"><div class="eyebrow">
    ${t('lobbyExample')} · ${format(example.id)}</div><div class="reveal">${sample}</div></div>`:undefined;
  const mode={id:'rush-',key:'mode',label:t('rush.mode'),value:v.settings.mode,values:modes.map(x=>x.id),format};
  return {mode,art,description:t(classic?'rush.classicDescription':'rush.rules'),
    rules:(classic?t('rush.classicRules')+' ':'')+rules(v,t)+' '+t('rush.keyboard'),
    blocked:!v.available?t('rush.selection'):null,goal:t(classic?'rush.classicGoal':'rush.rushGoal'),
    tip:t(classic?'rush.classicTip':'rush.keyboard'),
    rows:rows.map((f,i)=>({...f,key:f.id,id:'rush-'+f.id,label:t(i===0?'lobbyRoundLabel':f.key),
      icon:['rounds','timer','spell','grid'][i],
      ...(i===1?{format:seconds=>t('rush.duration',{seconds})}:i===2?{format}:i===3?
        {open:'categories',value:f.selected+' / '+f.total,error:'rush.selection',locked:t('rush.awaiting'),invalid:t('rush.selection'),
          items:f.items.map(x=>({...x,caption:icon(x.id)+format(x.id)}))}:{})}))};
}

const meter='<div class="rush-meter"><i></i></div>';

export function mount({screen,t,button,avatar,action,send,phone,effectsEnabled,displaySend}) {
  let view,deadline,timer,reviewUI,interrupted=false;
  let attempt=0,pending,draft='',editing=false;
  const find=selector=>screen.querySelector(selector);
  const round=v=>t('rush.round',{n:v.round,total:v.total});
  const saveTime=ms=>t('rush.saveTime',{seconds:(ms/1000).toLocaleString(view.locale,{minimumFractionDigits:2,maximumFractionDigits:2})});
  const clips=new Map();
  let lastCue=-Infinity,current,checkSound;
  function silence() {
    cancelAnimationFrame(checkSound);
    current?.pause();
    current=undefined;
  }
  function cue(name) {
    if(phone || !effectsEnabled() || document.hidden || performance.now()-lastCue<100) return;
    lastCue=performance.now();
    silence();
    if(!clips.has(name)) clips.set(name,new Audio('/rush-'+name+'.wav'));
    const clip=current=clips.get(name);
    clip.volume=.45;
    clip.currentTime=0;
    clip.play().catch(error=>{
      if(error.name!=='AbortError' && error.name!=='NotAllowedError') console.error('Category Rush audio',error);
    });
    function check() {
      if(!effectsEnabled() || document.hidden) return silence();
      if(!clip.paused) checkSound=requestAnimationFrame(check);
    }
    check();
  }

  function clock() {
    const left=Math.max(0,deadline-performance.now());
    const ticks=countdown(left);
    const target=find('time');
    if(target && target.textContent!==String(ticks)) {
      if(view.phase==='countdown' && target.textContent && (ticks===2 || ticks===1)) cue('count');
      target.textContent=ticks;
    }
    const bar=find('.rush-meter i');
    if(bar) bar.style.transform='scaleX('+Math.min(1,left/(seconds(view)*1000))+')';
    find('.rush')?.classList.toggle('urgent',view.phase==='play' && ticks<=5);
    if(view.submissions) for(const el of screen.querySelectorAll('.rush-seat.fast')) {
      if(performance.now()>=el.until) {
        el.classList.remove('fast');
        el.querySelector('small span').textContent=t(el.classList.contains('away')?'rush.offlineSeat':'rush.sentStatus');
      }
    }
  }

  const finale=finaleUI({screen,t,button,avatar,phone,displaySend,cue,silence});
  function standing(v) {
    return `<div class="rush-standing">${v.ranking.map(p=>
      `<div class="${p.name===v.winner?'leader':''}">${avatar(p.avatar)}<span>${p.name}</span><b>${p.score}</b></div>`).join('')}</div>`;
  }

  function header(v) {
    if(phone) {
      const me=v.players.find(p=>p.id===v.self);
      return `<header>${avatar(me.avatar)}<strong>${me.name}</strong><span>${round(v)}</span>${v.phase==='result'?'':'<time></time>'}</header>`;
    }
    return `<header><strong>${icon('bolt')}${t('rush.title')} · ${t('rush.'+v.settings.mode)}</strong><span>${round(v)}</span></header>`;
  }

  function stage(v) {
    const ready=v.phase==='countdown';
    return `<section class="rush rush-stage" data-phase="${v.phase}" data-category="${v.category??''}" data-letter="${v.letter??''}">
      ${header(v)}
      <div class="rush-draw">
        <div class="rush-clue">
          <div class="rush-tag">${icon(ready?'bolt':v.category)}${t(ready?'rush.drawing':'rush.category')}</div>
          <h1>${t(ready?'rush.ready':'rush.'+v.category)}</h1>
        </div>
        <div class="rush-dial"><span class="rush-tile">${ready?'<time class="gp-countdown"></time>':v.letter}</span></div>
      </div>
      ${ready?`<p>${rules(v,t)}</p>`:`<footer><div class="rush-clock">${v.submissions?'<strong></strong>':''}${meter}${icon('time')}<time></time></div>
        ${v.ranking?standing(v):'<div class="rush-seats"></div>'}</footer>`}
    </section>`;
  }
  function seats(v,live) {
    const strip=find('.rush-seats');
    find('.rush-clock strong').textContent=t('rush.answersSent',{count:v.answered,total:v.players.length});
    for(const el of [...strip.children]) if(!v.players.some(p=>p.id===el.dataset.player)) el.remove();
    let sound;
    for(const {id,sent,fastAt} of v.submissions) {
      const player=v.players.find(p=>p.id===id);
      let el=strip.querySelector('[data-player="'+id+'"]');
      if(!el) {
        el=document.createElement('div');
        el.className='rush-seat';
        el.dataset.player=id;
        el.innerHTML=`<b>${icon('bolt')}${t('rush.fastSave')}</b>${avatar(player.avatar)}<strong>${player.name}</strong>
          <small>${icon('sent')}${icon('waiting')}<span></span></small>`;
        strip.append(el);
      }
      const fast=fastAt!==undefined;
      if(live && sent && !el.classList.contains('sent')) sound=fast?'fast':sound??'submit';
      el.classList.toggle('sent',sent);
      el.classList.toggle('fast',fast);
      el.classList.toggle('away',!player.online);
      if(fast) el.until=performance.now()+1650-(v.elapsed-fastAt);
      el.querySelector('small span').textContent=!player.online?t('rush.offlineSeat'):fast?saveTime(fastAt):t(sent?'rush.sentStatus':'rush.waitingStatus');
    }
    if(sound) cue(sound);
  }

  function controller(v) {
    return `<section class="rush rush-mobile guess center">
      ${header(v)}
      ${meter}<div class="rush-prompt"><h1></h1><span class="rush-tile"></span></div>
      <form class="answer">
        <input id="rush-answer" type="text" enterkeyhint="send" autocomplete="off" autocorrect="off" spellcheck="false"
          maxlength="192" aria-label="${t('rush.answer')}" placeholder="${t('rush.answer')}">
        <button class="primary submit"></button>
        <small role="status"></small>
      </form>
      <div class="saved-answer" hidden><small>${t('rush.answer')}</small><strong></strong>
        <span>${icon('sent')}<b></b></span>
        <button type="button">${t('rush.editSaved')}</button><small>${t('rush.reviseHint')}</small></div>
      <small class="keyboard-hint"></small>
    </section>`;
  }
  function submission() {
    const submit=find('.submit');
    const canClear=view.settings.mode==='classic' && view.confirmed?.trim();
    submit.disabled=!!pending || view.phase!=='play' || (!draft.trim() && !canClear);
    submit.setAttribute('aria-busy',String(!!pending));
    submit.setAttribute('aria-label',t(pending?'rush.sending':'rush.send'));
    submit.textContent=pending?'':t('rush.send');
  }
  function bindPhone(v,fresh) {
    const area=find('.rush');
    area.dataset.phase=v.phase;
    find('h1').innerHTML=v.phase==='play'?icon(v.category)+t('rush.'+v.category):t('rush.ready');
    find('.rush-tile').textContent=v.letter??'?';
    const input=find('input'),saved=find('.saved-answer');
    if(fresh) {
      input.value=draft;
      input.oninput=()=>{
        draft=input.value;
        editing=true;
        find('[role=status]').textContent='';
        submission();
      };
      find('.submit').onpointerdown=e=>e.preventDefault();
      input.form.onsubmit=e=>{
        e.preventDefault();
        if(find('.submit').disabled || pending) return;
        pending={attempt:++attempt,text:input.value};
        submission();
        send({type:'answer',round:view.round,...pending});
      };
      saved.querySelector('button').onclick=()=>{
        editing=true;
        bindPhone(view,false);
        input.focus({preventScroll:true});
      };
    }
    const showSaved=!!v.confirmed?.trim() && !editing;
    input.form.hidden=showSaved;
    saved.hidden=!showSaved;
    if(showSaved) {
      saved.querySelector('strong').textContent=v.confirmed;
      saved.querySelector('b').textContent=t('rush.savedTitle')+' · '+saveTime(v.savedAt);
    }
    find('.keyboard-hint').textContent=t(showSaved?'rush.pendingReview':'rush.keyboard');
    submission();
    if(fresh && !showSaved && !matchMedia('(pointer: coarse)').matches) input.focus({preventScroll:true});
  }
  function stop() {
    clearInterval(timer);
    reviewUI?.stop();
    reviewUI=undefined;
    finale.stop();
    lastCue=-Infinity;
  }
  function interrupt() {
    stop();
    interrupted=true;
    pending=undefined;
  }
  function render(v) {
    const previous=view;
    const same=previous?.round===v.round;
    const live=!interrupted && !!previous && previous.phase!=='paused';
    const changed=!same || previous.phase!==v.phase || !live;
    if(changed) stop();
    interrupted=false;
    view=v;
    if(!same) {
      draft=v.confirmed??'';
      attempt=0;
      editing=false;
      pending=undefined;
    }
    if(v.phase==='finale' || v.phase==='scores') return finale.render(v,live && (v.phase==='finale' || previous.phase==='finale'));
    if(!phone && live && previous.phase==='result' && v.phase==='countdown') cue('allready');
    if(v.phase==='result') {
      pending=undefined;
      if(reviewUI && v.players.length===previous.players.length) return reviewUI.update(v);
      stop();
      reviewUI=review({screen,t,avatar,send,icon,header,saveTime,cue},v,live && previous.phase==='play');
      return;
    }
    deadline=performance.now()+v.remaining;
    if(v.phase==='paused') {
      pending=undefined;
      screen.innerHTML=pauseScreen(t('paused'),t(v.displayOnline?'rush.wait':'tvAway'),'<time></time>');
      screen.firstElementChild.classList.add('rush');
    } else if(phone) {
      const fresh=!same || !find('#rush-answer');
      if(fresh) screen.innerHTML=controller(v);
      attempt=Math.max(attempt,v.attempt??0);
      if(pending && pending.attempt===v.savedAttempt) {
        editing=draft!==pending.text;
        pending=undefined;
      }
      if(!live && v.confirmed!==undefined && draft===v.confirmed) editing=false;
      bindPhone(v,fresh);
    } else {
      if(changed) screen.innerHTML=stage(v);
      if(v.submissions) seats(v,live && !changed);
      else if(!changed && v.ranking && previous.players.length!==v.players.length) find('.rush-standing').outerHTML=standing(v);
    }
    clock();
    if(changed) timer=setInterval(clock,80);
  }
  return {render,pause:interrupt,offline:interrupt,
    scoreNavigation:finale.navigation,
    event(data) {
      if(data.type!=='feedback' || !pending || view.phase!=='play' || data.round!==view.round || data.attempt!==pending.attempt) return;
      const unchanged=draft===pending.text;
      pending=undefined;
      submission();
      find('[role=status]').textContent=t(data.key);
      if(unchanged) {
        const input=find('input');
        input.focus({preventScroll:true});
        input.select();
      }
    },
    destroy:stop
  };
}
