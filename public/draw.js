import { board,guess,graphemes } from './controls.js';

export function summaryLine(v,t) {
  const s=v.settings;
  return [t('draw.length',{count:s.rounds}),t(s.hints?'draw.hints':'draw.noHints'),
    ...[s.category,s.difficulty].filter(k=>k!=='mixed').map(k=>t('draw.'+k)),s.adult?'18+':''].filter(Boolean).join(' · ');
}
export function summary(v,t,button) {
  const s=v.settings;
  return `<div class="summary">
    <small>${t('sessionLanguage')} · ${t(v.locale)}</small>
    <b>${t('draw.length',{count:s.rounds})} · ${t('draw.summary',{rounds:s.rounds})}</b>
    <span>${t('draw.category')} · ${t('draw.'+s.category)}</span>
    <span>${t('draw.difficulty')} · ${t('draw.'+s.difficulty)}</span>
    <span>${t('draw.hints')} · ${t(s.hints?'on':'off')}</span>
    ${warnings(v,t,button)}
  </div>`;
}
export function warnings(v,t,button) {
  const s=v.settings;
  const host=v.role==='display';
  const short=s.rounds<v.players.length;
  return `
    ${!v.available?`<em>${t('draw.empty')}</em>`:''}
    ${short || (v.players.length && s.rounds%v.players.length)?`<em>${t(short?'draw.short':'draw.uneven')}</em>`:''}
    ${short && host?button('more',t('draw.more')):''}
    ${s.adult?`<strong class="warning">${t('draw.adultInfo')}</strong>
      ${host?'':v.consent?t('draw.agreed'):button('yes',t('draw.consent'),'primary')+button('no',t('draw.family'))}`:''}
  `;
}

export function settings(v,t,button) {
  const field=(name,options)=>`<div class="setting" role="radiogroup" aria-labelledby="${name}">
    <span id="${name}">${t('draw.'+name)}</span>
    <div>${options.map(value=>`<label><input id="${name}-${value}" type="radio" name="${name}" value="${value}" ${v.settings[name]===value?'checked':''}>
      <span>${typeof value==='boolean'?t(value?'on':'off'):t('draw.'+value)}</span></label>`).join('')}</div></div>`;
  return `<section class="scroll preferences"><header>${button('cancel','← '+t('lobby'))}<h2>${t('draw.title')}</h2><b>${t('settings')}</b></header>
    <form id="settings" class="tile">
    <div class="setting">${t('sessionLanguage')}<b>${t(v.locale)}</b></div>
    <div class="setting"><label for="rounds">${t('draw.rounds')}</label>
      <div class="stepper"><button type="button" data-step="-1" aria-label="${t('draw.fewer')}">−</button>
      <input type="number" id="rounds" name="rounds" inputmode="numeric" required min="1" max="24" value="${v.settings.rounds}">
      <button type="button" data-step="1" aria-label="${t('draw.moreRounds')}">+</button></div></div>
    ${field('hints',[false,true])}
    ${field('category',['mixed','noun','verb','adjective','phrase'])}
    ${field('difficulty',['mixed','easy','medium','hard'])}
    ${field('adult',[false,true])}
    <div class="setting"><small>${t('draw.turn')}</small><button class="primary">${t('apply')}</button></div>
  </form></section>`;
}
export function bindSettings(form) {
  const rounds=form.elements.rounds;
  for(const el of form.querySelectorAll('[data-step]')) el.onclick=()=>rounds.stepUp(Number(el.dataset.step));
}
export function read(fields) {
  return {rounds:Number(fields.get('rounds')),category:fields.get('category'),difficulty:fields.get('difficulty'),
    hints:fields.get('hints')==='true',adult:fields.get('adult')==='true'};
}


export function mount({screen,t,button,avatar,action,send}) {
  let view, controller, received, brush, draft, interrupted=false;
  const back=button('lobby',t('lobby'));
  const games=button('games',t('games'));
  const canvas=`<canvas aria-label="${t('draw.board')}"></canvas>`;
  const tools=`<div class="tools"><div>
    ${['black','red','blue','green'].map(c=>`<button data-color="${c}" aria-label="${t('draw.'+c)}"></button>`).join('')}
    </div><div>
    <button data-op="pen"><span>✎</span>${t('draw.pen')}</button>
    <button data-color="white"><span>▱</span>${t('draw.erase')}</button>
    <button data-op="undo"><span>↶</span>${t('draw.undo')}</button>
    <button data-op="clear"><span>×</span>${t('draw.clear')}</button>
    </div><div>
    <button data-size="6">• ${t('draw.thin')}</button><button data-size="14">● ${t('draw.thick')}</button>
  </div></div>`;
  function mask(v) {
    if(!v.mask) return '';
    return `<div class="mask">${v.mask.split(' ').map(word=>`<span>${graphemes(word,v.locale).map(ch=>ch==='_'?'<i></i>':ch).join('')}</span>`).join('')}</div>`;
  }
  function markup(v) {
    const host=v.role==='display';
    const artist=v.role==='artist';
    const who={name:v.artist};
    const round=t('draw.round',{n:v.round,total:v.total});
    const me=v.players.find(p=>p.id===v.self);
    const identity=me?`<header class="identity"><span>${avatar(me.avatar)}${me.name}</span>${v.phase==='offer'?`<b>${v.round} / ${v.total}</b>`:'<time></time>'}</header>`:'';
    const result=v.phase==='result';
    const correct=v.winner?t('draw.correct',{name:v.winner}):t('draw.timeout');
    const award=v.winner?t('draw.award',{artist:v.artist,winner:v.winner}):t('draw.none');
    const next=v.next?t('draw.next',{name:v.next}):t('draw.last');
    if(v.phase==='scores') return `<section class="center scores">
      <h2 class="eyebrow">${t('draw.finish')}</h2><h1>${v.ranking.length===2?t('draw.solved',{count:v.solved,total:v.total}):t('draw.final')}</h1>
      <ol>${v.ranking.map(p=>`<li><span>${p.rank}. ${p.name}</span><b>${p.score}</b></li>`).join('')}</ol>
      ${host?`<nav>${button('start',t('again'),'primary',!v.canStart)}${back}${games}</nav>`:t('watch')}</section>`;
    if(v.phase==='paused') return `<section class="center"><h2>${t('draw.pause')}</h2>
      <h1>${!v.displayOnline?t('tvAway'):t('draw.paused',{name:v.missing})}</h1><time></time></section>`;
    if(v.phase==='offer') return artist?`<section class="center offer">${identity}
      <small>${t('draw.private')}</small><div class="tile">
      <p>${t('draw.'+v.category)} · ${t('draw.'+v.difficulty)}</p><h1>${v.answer}</h1></div>
      ${v.reshuffled?`<b>${t('draw.reset')}</b>`:''}
      <p>${t('draw.canDraw')}</p>${button('accept',t('draw.accept'),'primary')}${button('swap','↻ '+t('draw.rotate'))}</section>`:
      `<section class="center choosing">${identity}<h2 class="eyebrow">${round}</h2>
      ${avatar(v.artistAvatar)}<h1>${t('draw.choosing',who)}</h1><p>${t('draw.clockStart')}</p></section>`;
    if(v.phase==='countdown') return `<section class="center countdown"><h2>${round}</h2>
      <h1>${artist?t('draw.draw'):t('draw.drawing',who)}</h1><time></time></section>`;
    if(host) return `<section class="tv">
      ${canvas}<footer><header><small>${round}</small><time></time></header>
      ${avatar(v.winnerAvatar??v.artistAvatar)}<h1>${result?correct:t('draw.drawing',who)}</h1>
      <div class="tile">${result?`<b>${v.answer}</b>`:mask(v)||t('draw.noHints')}</div>
      <p>${result?`${award}<br>${next}`:t('draw.guessPhone')}</p></footer></section>`;
    if(result) return `<section class="center reveal"><small>${round}</small><h2>${correct}</h2><div class="tile"><h1>${v.answer}</h1><b>${award}</b></div><p>${next}</p><time></time></section>`;
    if(artist) return `<section class="artist">${identity}
      <h1><small>${t('draw.draw')}</small> <b>${v.answer}</b></h1>
      <p>${t('draw.picture')}</p>${canvas}${tools}</section>`;
    return `<section class="center guess">${identity}<small>${t('draw.drawing',who)}</small><h1>${t('draw.input')}</h1>
      <p>${t(v.mask?'draw.auto':'draw.manual')}</p>
      <div class="answer">${mask(v)}<input id="guess" aria-label="${t('draw.input')}" autocomplete="off"
        autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send">
      ${v.mask?'':`<button class="primary submit">${t('draw.guess')}</button>`}</div>
      <div id="feedback" role="status"></div></section>`;
  }
  function clock() {
    const target=screen.querySelector('time');
    if(!target) return;
    const n=Math.max(0,Math.ceil((view.remaining-(performance.now()-received))/1000));
    const text=view.phase==='countdown'?String(n||t('draw.go')):String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    if(target.textContent!==text) target.textContent=text;
  }
  const timer=setInterval(clock,100);
  function render(v) {
    const keep=!interrupted && view?.phase==='play' && v.phase==='play' && v.round===view.round && v.role==='guesser';
    if(v.round!==view?.round) {
      brush={size:6,color:'black'};
      draft={};
    }
    interrupted=false;
    received=performance.now();
    view=v;
    if(keep) return clock();
    controller?.destroy?.();
    controller=null;
    screen.innerHTML=markup(v);
    for(const el of screen.querySelectorAll('[data-act]')) el.onclick=()=>{
      const type=el.dataset.act;
      if(type==='swap'||type==='accept') {
        for(const b of screen.querySelectorAll('button')) b.disabled=true;
        return send({type,round:v.round,offer:v.offer});
      }
      action(type);
    };
    const surface=screen.querySelector('canvas');
    if(surface) controller=board(surface,v.board,v.role==='artist'?data=>send({...data,round:v.round}):null,brush,t);
    if(screen.querySelector('#guess')) controller=guess(v,send,t,draft);
    screen.querySelector('.primary:enabled:not(.submit)')?.focus({preventScroll:true});
    clock();
  }
  return {render,
    pause(){interrupted=true;controller?.destroy?.();controller=null;screen.replaceChildren()},
    event(packet) {
      if(packet.round!==view.round) return;
      if(packet.type==='offer' && view.phase==='offer' && packet.offer>view.offer) render({...view,...packet});
      if(packet.type==='ink') controller?.receive?.(packet);
      if(packet.type==='feedback') controller?.feedback?.(packet);
    },
    offline(){interrupted=true;controller?.offline?.()},
    destroy(){clearInterval(timer);controller?.destroy?.()}
  };
}
