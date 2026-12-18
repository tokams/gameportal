export function summaryLine(v,t) {
  return t('rush.length',{count:v.settings.rounds})+' · '+t('rush.duration',v.settings);
}
export function summary(v,t) {
  return `<p class="summary">${t('rush.rules')}<b>${summaryLine(v,t)}</b></p>`;
}
export function settings(v,t,button) {
  return `<section class="scroll preferences"><header>${button('cancel','← '+t('lobby'))}
    <h2>${t('rush.title')}</h2><b>${t('settings')}</b></header>
    <form id="settings" class="tile">
      <div class="setting">${t('sessionLanguage')}<b>${t(v.locale)}</b></div>
      <div class="setting"><label for="rounds">${t('rush.rounds')}</label>
        <div class="stepper"><button type="button" data-step="-1" aria-label="${t('rush.fewer')}">−</button>
        <input type="number" id="rounds" name="rounds" inputmode="numeric" required min="1" max="24" value="${v.settings.rounds}">
        <button type="button" data-step="1" aria-label="${t('rush.more')}">+</button></div></div>
      <div class="setting" role="radiogroup" aria-labelledby="seconds"><span id="seconds">${t('rush.time')}</span>
        <div>${[15,30,45].map(seconds=>`<label><input type="radio" id="seconds-${seconds}" value="${seconds}" name="seconds"
          ${seconds===v.settings.seconds?'checked':''}><span>${t('rush.duration',{seconds})}</span></label>`).join('')}</div></div>
      <div class="setting"><small>${t('rush.keyboard')}</small><button class="primary">${t('apply')}</button></div>
    </form></section>`;
}
export function bindSettings(form) {
  for(const el of form.querySelectorAll('[data-step]')) el.onclick=()=>form.elements.rounds.stepUp(Number(el.dataset.step));
}
export function read(fields) {
  return {rounds:Number(fields.get('rounds')),seconds:Number(fields.get('seconds'))};
}

const shapes={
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
  stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[shape]}"/></svg>`;
const meter='<div class="rush-meter"><i></i></div>';

export function mount({screen,t,button,avatar,action,send}) {
  let view,deadline,attempt=0,waiting=false,draft='',timer;
  const find=selector=>screen.querySelector(selector);
  const round=v=>t('rush.round',{n:v.round,total:v.total});
  function clock() {
    const left=Math.max(0,deadline-performance.now());
    const seconds=Math.ceil(left/1000);
    const target=find('time');
    if(target && target.textContent!==String(seconds)) target.textContent=seconds;
    const bar=find('.rush-meter i');
    if(bar) bar.style.transform='scaleX('+Math.min(1,left/(view.settings.seconds*1000))+')';
    find('.rush')?.classList.toggle('urgent',view.phase==='play' && seconds<=5);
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
  function result(v) {
    const word=v.answer;
    return `<div class="rush-reveal">
      <span class="rush-tag">${t('rush.'+v.category)} · ${v.letter}</span>
      ${v.winner?'':`<strong>${t('rush.timeout')} · ${t('rush.example')}</strong>`}
      <h1 class="rush-answer-word ${word.length>16?'long':''}">${word}</h1>
      ${v.winner?`<div class="rush-point">${avatar(v.winnerAvatar)}<span>${v.winner}</span><b>+1</b></div>`:''}
      <small>${t(v.round===v.total?'rush.final':'rush.next')} · <time></time></small></div>`;
  }
  function stage(v) {
    const ready=v.phase==='countdown';
    const content=v.phase==='result'?result(v):`
      <div class="rush-draw">
        <div class="rush-clue">
          <div class="rush-tag">${icon(ready?'bolt':v.category)}${t(ready?'rush.drawing':'rush.category')}</div>
          <h1>${t(ready?'rush.ready':'rush.'+v.category)}</h1>
        </div>
        <div class="rush-dial"><span class="rush-tile">${ready?'<time></time>':v.letter}</span></div>
      </div>`;
    return `<section class="rush rush-stage" data-phase="${v.phase}" data-category="${v.category??''}" data-letter="${v.letter??''}">
      <header><strong>${icon('bolt')}${t('rush.title')}</strong><span>${round(v)}</span></header>
      ${content}
      ${ready?`<p>${t('rush.rules')}</p>`:`<footer>${v.phase==='play'?`<div class="rush-clock">${icon('time')}<time></time>${meter}</div>`:''}${standing(v)}</footer>`}
    </section>`;
  }
  function phone(v) {
    if(v.phase==='result') return `<section class="rush rush-mobile center scroll" data-phase="result">${result(v)}</section>`;
    const me=v.players.find(p=>p.id===v.self);
    return `<section class="rush rush-mobile guess center">
      <header>${avatar(me.avatar)}<strong>${me.name}</strong><span>${round(v)}</span><time></time></header>
      ${meter}<div class="rush-prompt"><h1></h1><span class="rush-tile"></span></div>
      <form class="answer">
        <input id="rush-answer" type="text" enterkeyhint="send" autocomplete="off" autocorrect="off" spellcheck="false"
          maxlength="192" aria-label="${t('rush.answer')}" placeholder="${t('rush.answer')}">
        <button class="primary submit">${t('rush.send')}</button>
        <small role="status"></small>
      </form><small>${t('rush.keyboard')}</small></section>`;
  }
  function submission(button,disabled) {
    button.disabled=disabled || waiting;
    button.setAttribute('aria-busy',String(waiting));
    button.setAttribute('aria-label',t(waiting?'rush.sending':'rush.send'));
    button.textContent=waiting?'':t('rush.send');
  }
  function bindPhone(v) {
    // Keep the same input and keyboard when the countdown ends or another phone reconnects.
    const area=find('.rush');
    area.dataset.phase=v.phase;
    area.querySelector('h1').textContent=t(v.phase==='play'?'rush.'+v.category:'rush.ready');
    find('.rush-tile').textContent=v.letter??'?';
    const input=find('input');
    const submit=find('.submit');
    const feedback=find('[role=status]');
    const update=()=>submission(submit,v.phase!=='play'||!input.value.trim());
    if(input.value!==draft) input.value=draft;
    input.oninput=()=>{
      draft=input.value;
      feedback.textContent='';
      update();
    };
    submit.onpointerdown=e=>e.preventDefault();
    input.form.onsubmit=e=>{
      e.preventDefault();
      if(submit.disabled || waiting) return;
      waiting=true;
      update();
      send({type:'answer',round:v.round,attempt:++attempt,text:input.value});
    };
    update();
    if(!matchMedia('(pointer: coarse)').matches) input.focus({preventScroll:true});
  }
  function render(v) {
    const display=v.role==='display';
    const answering=!display && (v.phase==='countdown'||v.phase==='play');
    const keep=answering && view?.round===v.round && find('#rush-answer');
    if(view?.round!==v.round || v.phase==='result') draft='';
    view=v;
    deadline=performance.now()+v.remaining;
    clearInterval(timer);
    if(v.phase==='scores') {
      screen.innerHTML=scores(v,v.host);
      return;
    }
    if(v.phase==='paused') {
      screen.innerHTML=`<section class="rush center" data-phase="paused"><h1>${t('paused')}</h1>
        <p>${t(v.displayOnline?'rush.wait':'tvAway')}</p><time></time></section>`;
    } else if(!keep) screen.innerHTML=display?stage(v):phone(v);
    if(answering) {
      attempt=v.attempt??0;
      waiting=false;
      bindPhone(v);
    }
    clock();
    timer=setInterval(clock,100);
  }
  screen.onclick=e=>{
    const type=e.target.closest('[data-act]')?.dataset.act;
    if(type) action(type);
  };
  const stop=()=>clearInterval(timer);
  return {render,pause:stop,offline:stop,
    event(data) {
      if(data.type!=='feedback' || !waiting || view.phase!=='play' || data.round!==view.round || data.attempt!==attempt) return;
      waiting=false;
      const input=find('input');
      const submit=find('.submit');
      submission(submit,!input.value.trim());
      find('[role=status]').textContent=t(data.key);
      input.focus({preventScroll:true});
      input.select();
    },
    destroy(){stop();screen.onclick=null}
  };
}
