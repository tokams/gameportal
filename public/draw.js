import {resultActions,pauseScreen,countdown,renderCountdown} from './ui.js';
import { board,guess,graphemes } from './controls.js';

export const waiting=v=>v.pending?'draw.waiting':null;
export function summaryLine(v,t) {
  const s=v.settings;
  return [t('draw.length',{count:s.rounds}),t(s.hints?'draw.hintsOn':'draw.noHints'),
    ...[s.category,s.difficulty].filter(k=>k!=='mixed').map(k=>t('draw.'+k)),s.adult?'18+':t('draw.familyMode')].filter(Boolean).join(' · ');
}
export function summary(v,t,button) {
  return `<div class="summary">${summaryLine(v,t)}${warnings(v,t,button)}</div>`;
}
export function warnings(v,t,button) {
  const s=v.settings;
  const host=v.role==='display';
  const short=s.rounds<v.players.length;
  return `
    ${!v.available?`<em>${t('draw.empty')}</em>`:''}
    ${short?`<em>${t('draw.short')}</em>`:''}
    ${short && v.host?button('more',t('draw.more',{count:v.players.length})):''}
    ${s.adult?`<strong class="warning">${t('draw.adultInfo')}</strong>
      ${host?'':v.consent?t('draw.agreed'):button('yes',t('draw.consent'),'primary')+button('no',t('draw.family'))}`:''}
  `;
}

export function settings(v,t){
  const field=(key,values,help)=>({key,label:t('draw.'+key),help,values,
    type:typeof values[0]==='boolean'?'switch':'segments',
    format:x=>typeof x==='boolean'?t(x?'on':'off'):t('draw.'+x)});
  return [
    {type:'rounds',key:'rounds',label:t('draw.rounds'),min:1,max:24,less:t('draw.fewer'),more:t('draw.moreRounds')},
    field('hints',[false,true],t('draw.hintsOn')),
    field('category',['mixed','noun','verb','adjective','phrase']),
    field('difficulty',['mixed','easy','medium','hard']),
    field('adult',[false,true],t('draw.adultInfo')),
    {type:'apply',help:t('draw.turn')}
  ];
}

export function mount({screen,t,button,avatar,action,send}) {
  let view, controller, received, brush, draft, interrupted=false;
  const canvas=`<canvas aria-label="${t('draw.board')}"></canvas>`;
  const tools=`<div class="tools"><div>
    ${['black','red','blue','green'].map(c=>`<button data-color="${c}" aria-label="${t('draw.'+c)}"></button>`).join('')}
    </div><div>
    <button data-op="pen">${t('draw.pen')}</button>
    <button data-color="white">${t('draw.erase')}</button>
    <button data-op="undo">${t('draw.undo')}</button>
    </div><div>
    <button data-op="clear">${t('draw.clear')}</button>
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
    const identity=me?`<header class="identity">${me.name}</header>`:'';
    const result=v.phase==='result';
    const correct=v.winner?t('draw.correct',{name:v.winner}):t('draw.timeout');
    const award=v.winner?t('draw.award',{artist:v.artist,winner:v.winner}):t('draw.none');
    const next=v.next?t('draw.next',{name:v.next}):t('draw.last');
    if(v.phase==='scores') return `<section class="center scores">
      <h2 class="eyebrow">${t('draw.finish')}</h2><h1>${v.ranking.length===2?t('draw.solved',{count:v.solved,total:v.total}):t('draw.final')}</h1>
      <ol>${v.ranking.map(p=>`<li><span>${p.rank}. ${p.name}</span><b>${p.score}</b></li>`).join('')}</ol>
      ${resultActions(v,t)||t('watch')}</section>`;
    if(v.phase==='paused')return pauseScreen(t('draw.pause'),!v.displayOnline?t('tvAway'):t('draw.paused',{name:v.missing}),'<time></time>');
    if(v.phase==='offer') return artist?`<section class="center offer">${identity}
      <small>${t('draw.private')}</small><div class="tile">
      <p>${t('draw.'+v.category)} · ${t('draw.'+v.difficulty)}</p><h1>${v.answer}</h1></div>
      ${v.reshuffled?`<b>${t('draw.reset')}</b>`:''}
      <p>${t('draw.canDraw')}</p>${button('accept',t('draw.accept'),'primary')}${button('swap','↻ '+t('draw.rotate'))}</section>`:
      `<section class="center choosing">${identity}<h2 class="eyebrow">${round}</h2>
      ${avatar(v.artistAvatar)}<h1>${t('draw.choosing',who)}</h1><p>${t('draw.clockStart')}</p></section>`;
    if(v.phase==='countdown') return `<section class="center countdown"><h2>${round}</h2>
      <h1>${artist?t('draw.draw'):t('draw.drawing',who)}</h1><time class="gp-countdown"></time></section>`;
    if(host) return `<section class="tv">
      ${canvas}<footer><small>${round}</small>
      ${avatar(v.winnerAvatar??v.artistAvatar)}<h1>${result?correct:t('draw.drawing',who)}</h1>
      ${result?`<b>${v.answer}</b><p>${award}<br>${next}</p>`:mask(v)}
      <time></time></footer></section>`;
    if(result) return `<section class="center reveal"><small>${round}</small><h2>${correct}</h2><div class="tile"><h1>${v.answer}</h1><b>${award}</b></div><p>${next}</p><time></time></section>`;
    if(artist) return `<section class="artist">${identity}
      <h1><b>${v.answer}</b> · <time></time></h1>${canvas}${tools}</section>`;
    return `<section class="center guess">${identity}<h1>${t('draw.input')}</h1>
      <div class="answer">${mask(v)}<input id="guess" aria-label="${t('draw.input')}" autocomplete="off"
        autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send">
      ${v.mask?'':`<button class="primary submit">${t('draw.guess')}</button>`}</div>
      <div id="feedback" role="status"></div></section>`;
  }
  function clock() {
    const target=screen.querySelector('time');
    if(!target) return;
    const left=view.remaining-(performance.now()-received);
    if(view.phase==='countdown')return renderCountdown(target,left,t('draw.go'));
    const n=countdown(left);
    const text=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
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
    for(const el of screen.querySelectorAll('[data-act=accept],[data-act=swap]')) el.onclick=()=>{
      const type=el.dataset.act;
      for(const b of screen.querySelectorAll('button'))b.disabled=true;
      send({type,round:v.round,offer:v.offer});
    };
    const surface=screen.querySelector('canvas');
    if(surface) controller=board(surface,v.board,v.role==='artist'?data=>send({...data,round:v.round}):null,brush,t);
    if(screen.querySelector('#guess')) controller=guess(v,send,t,draft);
    if(v.role!=='display') screen.querySelector('.primary:enabled:not(.submit)')?.focus({preventScroll:true});
    clock();
  }
  return {render,
    pause(){interrupted=true;controller?.destroy?.();controller=null;screen.replaceChildren()},
    event(packet) {
      if(packet.round!==view.round) return;
      if(packet.type==='offer' && view.phase==='offer' && packet.offer>view.offer) render({...view,...packet});
      if(packet.type==='ink' && controller?.receive?.(packet)===false) action('sync');
      if(packet.type==='feedback') controller?.feedback?.(packet);
    },
    offline(){interrupted=true;controller?.offline?.()},
    destroy(){clearInterval(timer);controller?.destroy?.()}
  };
}
