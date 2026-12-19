import {review} from './rush-review.js';

const seconds=v=>v.settings.mode==='classic'?v.settings.classicSeconds:v.settings.seconds;
export const rules=(v,t)=>t(v.settings.mode==='classic'?'rush.classicRules':'rush.rules');
export const warnings=(v,t)=>v.available?'':'<em>'+t('rush.selection')+'</em>';
export function summaryLine(v,t) {
  return [t('rush.'+v.settings.mode),t('rush.length',{count:v.settings.rounds}),t('rush.duration',{seconds:seconds(v)})].join(' · ');
}
export function summary(v,t) {
  return `<p class="summary">${rules(v,t)}<b>${summaryLine(v,t)}</b></p>`;
}
export function settings(v,t,button) {
  const choices=(name,title,values)=>`<div class="setting" role="radiogroup" aria-labelledby="${name}">
    <span id="${name}">${t('rush.'+title)}</span>
    <div>${values.map(value=>`<label><input id="${name}-${value}" type="radio" name="${name}" value="${value}" ${value===v.settings[name]?'checked':''}>
      <span>${typeof value==='number'?t('rush.duration',{seconds:value}):t('rush.'+value)}</span></label>`).join('')}</div></div>`;
  const {categories,playable,spelling}=v.options;
  const selected=v.settings.categories??playable;
  return `<section class="scroll preferences"><header>${button('cancel','← '+t('lobby'))}
    <h2>${t('rush.title')}</h2><b>${t('settings')}</b></header>
    <form id="settings" class="tile">
      <div class="setting">${t('sessionLanguage')}<b>${t(v.locale)}</b></div>
      ${choices('mode','mode',['rush','classic'])}
      <div class="setting"><label for="rounds">${t('rush.rounds')}</label>
        <div class="stepper"><button type="button" data-step="-1" aria-label="${t('rush.fewer')}">−</button>
        <input type="number" id="rounds" name="rounds" inputmode="numeric" required min="1" max="24" value="${v.settings.rounds}">
        <button type="button" data-step="1" aria-label="${t('rush.more')}">+</button></div></div>
      ${choices('seconds','time',[15,30,45])}
      ${choices('classicSeconds','time',[10,15,30,45])}
      <div class="setting"><small>${t('rush.keyboard')}</small><button class="primary">${t('apply')}</button></div>
      ${choices('spelling','spelling',spelling)}
      <div class="setting"><strong>${t('rush.categories')} · <output></output></strong>
        <div><button type="button" id="all">${t('rush.all')}</button><button type="button" id="clear">${t('rush.clear')}</button></div></div>
      <div class="setting rush-categories">${categories.map(c=>`<label><input type="checkbox" id="pick-${c}" name="categories" value="${c}"
        ${playable.includes(c)?selected.includes(c)?'checked':'':'disabled'}><span>${t('rush.'+c)}
        ${playable.includes(c)?'':'<small>'+t('rush.awaiting')+'</small>'}</span></label>`).join('')}</div>
    </form></section>`;
}
export function bindSettings(form) {
  for(const el of form.querySelectorAll('[data-step]')) el.onclick=()=>form.elements.rounds.stepUp(Number(el.dataset.step));
  const boxes=[...form.querySelectorAll('[type=checkbox]:enabled')];
  const refresh=()=>{
    const classic=form.elements.mode.value==='classic';
    form.querySelector('#seconds').parentElement.hidden=classic;
    form.querySelector('#classicSeconds').parentElement.hidden=!classic;
    form.querySelector('output').textContent=boxes.filter(b=>b.checked).length+' / '+boxes.length;
  };
  form.onchange=refresh;
  for(const id of ['all','clear']) form.querySelector('#'+id).onclick=()=>{
    for(const box of boxes) box.checked=id==='all';
    refresh();
  };
  refresh();
}
export function read(fields) {
  return {rounds:Number(fields.get('rounds')),seconds:Number(fields.get('seconds')),classicSeconds:Number(fields.get('classicSeconds')),
    spelling:fields.get('spelling'),categories:fields.getAll('categories'),mode:fields.get('mode')};
}

const shapes={
  sent:'M2 9 22 2 15 22 11 13Z M11 13 22 2',
  waiting:'M12 3a9 9 0 1 0 .01 0',
  duplicate:'M9 14a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-2 2 M15 10a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7-7l2-2',
  unique:'M12 2l3 7 7 .5-5.5 5 1.5 7-6-3.8-6 3.8 1.5-7-5.5-5L9 9z',
  incorrect:'M12 2a10 10 0 1 0 .01 0M8 8l8 8m0-8-8 8',
  blank:'M5 12h14',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
  time:'M12 7v5l3 2 M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20',
  country:'M2 12h20 M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 2q-8 10 0 20 8-10 0-20',
  city:'M2 21h20 M4 21V9h6v12 M10 9V3h7v18 M17 12h4v9 M7 12v1m0 3v1m6-10v1m0 3v1m0 3v1',
  animal:'M12 11c-3 0-8 5-7 8 1 3 5 1 7 1s6 2 7-1c1-3-4-8-7-8Z M5 10a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0 M22 10a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0 M10 5a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0 M17 5a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0',
  fruit:'M12 8C1 3 2 16 7 21c2 2 4-1 5-1s3 3 5 1C22 16 23 3 12 8Z M12 8q0-4-3-5 M13 6q1-4 5-4-1 4-5 4',
  vegetable:'M3 21C4 17 8 7 11 7s6 3 6 6-10 7-14 8Z M15 9l6-6m-6 3V2m3 7h4M8 11l2 2m2 4-1-1',
  profession:'M3 7h18v13H3Z M8 7V4h8v3 M3 12q9 4 18 0 M12 13v3',
  name:'M4 21c0-9 16-9 16 0 M12 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9',
  trophy:'M6 3h12v5q0 7-6 7T6 8Z M6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-4 0h8'
};
const icon=shape=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[shape]??shapes.bolt}"/></svg>`;
const meter='<div class="rush-meter"><i></i></div>';

export function mount({screen,t,button,avatar,action,send,phone,effectsEnabled}) {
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
    const ticks=Math.ceil(left/1000);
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

  function scores(v,host) {
    const best=v.ranking[0];
    const headline=!best.score?t('rush.noPoints'):v.ranking[1].rank===1?t('rush.tie'):t('rush.win',best);
    return `<section class="rush scores rush-scores center scroll" data-phase="scores">
      <div class="rush-tag">${icon('trophy')}${t('rush.final')}</div><h1>${headline}</h1>
      <ol>${v.ranking.map(p=>`<li class="${p.rank===1 && p.score?'leader':''}">
        ${p.rank}. ${avatar(p.avatar)}<span>${p.name}</span><b>${p.score}</b></li>`).join('')}</ol>
      ${host?`<nav>${button('start',t('again'),'primary',!v.canStart)}${button('lobby',t('lobby'))}${button('games',t('games'))}</nav>`:t('watch')}</section>`;
  }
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
        <div class="rush-dial"><span class="rush-tile">${ready?'<time></time>':v.letter}</span></div>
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
    find('h1').textContent=t(v.phase==='play'?'rush.'+v.category:'rush.ready');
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
    silence();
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
    if(!phone && live && previous.phase==='result' && ['countdown','scores'].includes(v.phase)) cue('allready');
    if(v.phase==='scores') {
      screen.innerHTML=scores(v,v.host);
      return;
    }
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
      screen.innerHTML=`<section class="rush center" data-phase="paused"><h1>${t('paused')}</h1>
        <p>${t(v.displayOnline?'rush.wait':'tvAway')}</p><time></time></section>`;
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
  screen.onclick=e=>{
    const type=e.target.closest('[data-act]')?.dataset.act;
    if(type) action(type);
  };
  return {render,pause:interrupt,offline:interrupt,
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
    destroy(){stop();screen.onclick=null}
  };
}
