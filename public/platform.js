import { translator } from './i18n.js';
import { session } from './session.js';

const screen=document.querySelector('#screen');
const connection=document.querySelector('#connection');
const notice=document.querySelector('#notice');
const phone=location.pathname==='/join';
const stored=JSON.parse(sessionStorage.getItem(phone?'gameportal.controller':'gameportal.display'));
const preferred=localStorage.getItem('gameportal.locale') || (navigator.language.startsWith('pl')?'pl':'en');
const brand='<img class="brand" src="/wordmark.png" alt="Gameportal">';
const button=(id,label,kind='',disabled=false)=>`<button type="button" data-act="${id}" class="${kind}" ${disabled?'disabled':''}>${label}</button>`;
const themes=['animals','characters','halloween','newYear','christmas'];
const group=id=>id<8?0:Math.floor(id/4)-1;

function viewport() {
  const v=window.visualViewport;
  screen.style.height=(v?.height ?? innerHeight)+'px';
  screen.style.top=(v?.offsetTop ?? 0)+'px';
}
window.visualViewport?.addEventListener('resize',viewport);
window.visualViewport?.addEventListener('scroll',viewport);
window.addEventListener('resize',viewport);
viewport();
document.addEventListener('touchmove',event=>{
  if(event.cancelable && !event.target.closest('input,.shelf,.scroll,.mask,.guess')) event.preventDefault();
},{passive:false});

export function mount(controllers,bundle) {
  let t, view, draft='', choice, preview, dialog, timer, code='';
  let activeGame;
  const speaker=phone?null:document.createElement('button');
  let stopMusic;
  if(speaker) {
    speaker.id='music';
    speaker.type='button';
    speaker.hidden=true;
    speaker.innerHTML=`<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M16 8q4 4 0 8M19 5q6 7 0 14"/><path class="off" d="m16 10 5 5m0-5-5 5"/></svg>`;
  }
  async function startMusic() {
    const [module,response]=await Promise.all([import('./music.js'),fetch('/music.json',{signal:AbortSignal.timeout(10000)})]);
    if(!response.ok) throw Error('Music library '+response.status);
    const tracks=await response.json();
    if(!tracks.length || !view) return;
    stopMusic=module.playMusic(tracks,speaker);
    speaker.hidden=false;
  }
  function language(lang) {
    document.documentElement.lang=lang;
    t=translator(bundle,lang);
    connection.textContent=t('reconnect');
    if(speaker) {
      speaker.title=t('music');
      speaker.setAttribute('aria-label',t('music'));
    }
  }
  language(stored?.locale ?? (phone?'en':preferred));
  function message(key) {
    clearTimeout(timer);
    notice.textContent=key?t(key):'';
    timer=setTimeout(()=>notice.textContent='',3000);
  }
  function action(type,values={}) { transport.send({type,rev:view.rev,...values}); }
  const transport=session({phone,locale:preferred,onView:render,onEvent(data) {
    if(data.type==='notice') {
      if(data.key==='save') { dialog=null; choice=undefined; }
      else message(data.key);
    } else if(data.match===view?.match) activeGame?.event(data);
  },onLost() {
    activeGame?.offline();
    connection.hidden=false;
    screen.inert=true;
  },onEnd(reason) {
    stopMusic?.();
    view=null;
    connection.hidden=true;
    screen.inert=false;
    activeGame?.destroy();
    activeGame=null;
    if(phone && (!reason || ['seatLost','badCode','throttle','fullCode'].includes(reason))) {
      return codeForm(reason);
    }
    screen.innerHTML=`<section class="center">${brand}<h1>${t(reason||'ended')}</h1>
      <a class="join-link primary" href="${phone?'/join':'/'}">${t(phone?'expired':'newHost')}</a></section>`;
  }});
  function codeForm(reason) {
    screen.innerHTML=`<section class="entry scroll">${brand}<form>
      <label for="code">${t('codeEntry')}</label>
      <input id="code" inputmode="numeric" autocomplete="off" pattern="[0-9]{3} ?[0-9]{3}" required placeholder="000 000">
      <small role="alert">${reason?t(reason):''}</small>
      <nav><a class="back" href="/">Gameportal</a>
      <button class="primary" aria-label="${t('continue')}">→</button></nav></form></section>`;
    const input=screen.querySelector('#code');
    input.value=code;
    input.focus({preventScroll:true});
    screen.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      code=input.value.replace(' ','');
      transport.code(code);
    };
  }
  function avatar(id) {
    return `<span class="portrait a${id}" role="img" aria-label="${t('avatar'+id)}"></span>`;
  }
  function picker(taken) {
    const ids=Array.from({length:24},(_,i)=>i);
    return `<section class="picker">
      <h1>${t('avatar')}</h1>
      <div class="themes scroll">${themes.map((key,theme)=>`<h2>${t(key)}</h2>
        <div class="faces">${ids.filter(i=>group(i)===theme).map(i=>
          button('pick-'+i,avatar(i)+(taken.includes(i)?`<small>${t('taken')}</small>`:''),preview===i?'selected':'',taken.includes(i))).join('')}</div>`).join('')}</div>
      <b>${t('avatar'+preview)}</b>
      <nav>${button('cancel',t('cancel'))}${button('save',t(view.phase==='join'?'continue':'save'),'primary',taken.includes(preview))}</nav>
    </section>`;
  }
  function joining(v) {
    choice??=Array.from({length:24},(_,i)=>i).find(i=>!v.taken.includes(i));
    if(dialog==='picker') return picker(v.taken);
    return `<section class="entry joining scroll">${brand}<form>
      ${v.adult?`<b class="warning">${t('draw.adultInfo')}</b>`:''}
      <button type="button" data-act="edit" class="edit">${avatar(choice)}${t('avatar')}</button>
      <label for="nickname">${t('name')}</label>
      <input id="nickname" placeholder="${t('name')}" required maxlength="16" autocomplete="nickname" autocorrect="off">
      <small role="alert"></small>
      <nav><a class="back" href="/join">${t('cancel')}</a>
      <button class="primary">${t('join')}</button></nav></form></section>`;
  }
  function updateJoin(v) {
    const error=!v.open?'closed':v.taken.includes(choice)?'taken':null;
    screen.querySelector('form small').textContent=error?t(error):'';
    screen.querySelector('form .primary').disabled=!!error;
  }
  function roster(v) {
    return `<div class="seats">${Array.from({length:8},(_,i)=>{
      const p=v.players.find(p=>p.slot===i);
      return p?`<div class="seat ${p.online?'':'away'}" title="${p.name}">${avatar(p.avatar)}<span>${p.name}</span>${p.online?'':`<small>${t('away')}</small>`}</div>`
        :`<div class="seat empty" aria-label="${t('slot',{n:i+1})}"><span>+</span><small>${t('open')}</small></div>`;
    }).join('')}</div>`;
  }
  function digits(v) {
    return `<b class="game-code">${v.code.slice(0,3)} ${v.code.slice(3)}</b>`;
  }
  function invite(v) {
    if(!v.qr) return v.game?`<img class="cover" src="/${v.namespace}.svg" alt="">`:`<h2>${t('full')}</h2>`;
    return `<div class="invite"><a href="${v.link}" target="_blank" rel="noopener"><img alt="${t('scan')}" src="${v.qr}"></a>
      <div>${v.game?'':t('scanOrEnter')}<p>${location.host}/join</p>${v.game?'':digits(v)}</div></div>`;
  }
  function waiting(v) {
    const me=v.players.find(p=>p.id===v.self);
    if(dialog==='picker') return picker(v.players.filter(p=>p!==me).map(p=>p.avatar));
    return `<section class="center waiting scroll">
      <header class="identity">${button('edit',avatar(me.avatar)+me.name,'edit')}<b>${v.players.length} / ${v.capacity}</b></header>
      ${v.game?`<small>${t('nextGame')}</small><h1>${t(v.namespace+'.title')}</h1><p>${t(v.namespace+'.rules')}</p>
        <div class="tile">${controllers[v.game].summary(v,t,button)}</div>`:
        `${avatar(me.avatar)}<h1>${t('joined',{name:me.name})}</h1><p>${t('watch')}</p>`}
      <div class="tile">${t(!v.displayOnline?'tvAway':v.game?'watch':'browse')}</div>${button('leave',t('leave'),'back')}</section>`;
  }
  function display(v) {
    const lang=`<div id="language" role="group" aria-label="${t('language')}">${['pl','en'].map(l=>
      `<button data-act="lang-${l}" aria-label="${t(l)}" title="${t(l)}" aria-pressed="${v.locale===l}"><span class="flag ${l}"></span></button>`).join('')}</div>`;
    const header=`<header><nav>${v.game?button('games','← '+t('games')):`<a class="join-link" href="/join">${t('joinGame')}</a>`}${lang}</nav>${brand}
      <nav>${button('reset',t('resetCode'))}${button('end',t('end'))}</nav></header>`;
    const count=`<b>${t('count',{count:v.players.length})} / ${v.capacity}</b>`;
    if(!v.game) return `<section class="home">${header}
      <div class="browse"><aside class="tile rail">${invite(v)}${count}${roster(v)}</aside>
        <div class="library"><h2 class="eyebrow">${t('choose')}</h2><div class="shelf">
        ${v.catalog.map(g=>`<button class="card" data-game="${g.id}" ${g.available?'':'disabled'}>
          <img src="/${g.namespace}.svg" width="600" height="282" alt="">
          <span class="caption"><strong>${t(g.namespace+'.title')}</strong>
          <small>${g.available?t('range',{min:g.min,max:g.max}):t('unavailable')}</small><span class="play"></span></span></button>`).join('')}
        </div><p>${t('phone')}</p></div>
      </div></section>`;
    const game=controllers[v.game];
    if(dialog==='settings') return game.settings(v,t,button);
    return `<section class="home">${header}
      <div class="tile lobby"><div class="info">
        ${invite(v)}
        <div class="description"><h1>${t(v.namespace+'.title')}</h1><p>${t(v.namespace+'.rules')}</p></div>
        <div class="actions">${v.qr?digits(v):t('full')}
          ${button('start','▶ '+t('start'),'primary',!v.canStart)}
          <small>${v.pending?t('draw.waiting'):v.players.length<2?t(v.players.length?'oneMore':'waiting'):''}</small>
          <a href="/join" class="back">${t('joinByCode')}</a></div>
      </div><div class="roster"><div class="roster-title">${count}
        ${button('settings','⚙ '+t('settings')+' · '+v.locale.toUpperCase()+' · '+game.summaryLine(v,t))}</div>
        ${game.warnings(v,t,button)}${roster(v)}</div></div></section>`;
  }
  function match(v,previous) {
    if(previous?.match!==v.match) {
      activeGame?.destroy();
      screen.innerHTML=`${phone?'':`<header class="matchbar"><h2>${t(v.namespace+'.title')}</h2>
        <div><small>${t('code')}</small> ${digits(v)}</div>${button('requestExit','× '+t('exitGame'),'danger')}</header>`}
        <div class="playfield"></div><section class="center decision" hidden></section>`;
      activeGame=controllers[v.game].mount({screen:screen.querySelector('.playfield'),t,button,avatar,action,
        send:input=>transport.send({type:'game',match:v.match,input})});
      if(speaker) screen.querySelector('.matchbar [data-act=requestExit]').before(speaker);
    }
    const decision=screen.querySelector('.decision');
    decision.hidden=v.phase!=='confirmExit';
    const exit=screen.querySelector('[data-act=requestExit]');
    if(exit) {
      exit.onclick=()=>action('requestExit');
      exit.disabled=!decision.hidden;
      if(previous?.match!==v.match || previous.phase==='confirmExit') exit.focus({preventScroll:true});
    }
    screen.querySelector('.playfield').hidden=!decision.hidden;
    if(decision.hidden) {
      decision.replaceChildren();
      activeGame.render(v);
      return;
    }
    activeGame.pause();
    if(decision.childElementCount) return;
    decision.innerHTML=`<h2 class="eyebrow">${t('paused')}</h2>${phone?`<h1>${t('watch')}</h1>`:
      `<h1>${t('confirmExit')}</h1><nav>${button('cancelExit',t('keepPlaying'))}${button('confirmExit',t('exitGame'),'danger')}</nav>`}`;
    if(phone) return;
    for(const el of decision.querySelectorAll('button')) el.onclick=()=>action(el.dataset.act);
    decision.onkeydown=e=>{
      if(e.key==='Escape') action('cancelExit');
      if(e.key==='ArrowLeft') decision.querySelector('[data-act=cancelExit]').focus();
      if(e.key==='ArrowRight') decision.querySelector('[data-act=confirmExit]').focus();
    };
    decision.querySelector('button')?.focus();
  }
  function render(v) {
    const previous=view;
    const focused=document.activeElement;
    const focus=focused.id||focused.dataset?.act;
    const caret=focused.selectionStart;
    const shelf=screen.querySelector('.shelf')?.scrollLeft;
    const themeScroll=screen.querySelector('.themes')?.scrollTop;
    const settingsForm=screen.querySelector('#settings');
    const fields=settingsForm && previous?.rev===v.rev ? new FormData(settingsForm) : null;
    connection.hidden=true;
    screen.inert=false;
    if(previous?.phase!==v.phase || previous?.game!==v.game) {
      dialog=null;
      choice=undefined;
      message();
    }
    view=v;
    language(v.locale);
    if(speaker && !previous) startMusic().catch(error=>console.error('Music unavailable',error));
    if(!phone) localStorage.setItem('gameportal.locale',v.locale);
    if(v.match) return match(v,previous);
    activeGame?.destroy();
    activeGame=null;
    if(v.phase==='waiting') {
      screen.innerHTML=`<section class="center">${brand}<h2>${t('inProgress')}</h2>
        <p>${t('waitLobby')}</p><a class="back" href="/join">${t('cancel')}</a></section>`;
      return;
    }
    // Keep the native keyboard and composition alive during roster updates.
    if(v.phase==='join' && !dialog && previous?.locale===v.locale && previous.adult===v.adult &&
       screen.querySelector('#nickname')) return updateJoin(v);
    screen.innerHTML=v.phase==='join'?joining(v):phone?waiting(v):display(v);
    if(speaker) screen.querySelector('#language')?.after(speaker);
    const nickname=screen.querySelector('#nickname');
    if(nickname) {
      updateJoin(v);
      nickname.value=draft;
      nickname.oninput=()=>draft=nickname.value;
      nickname.form.onsubmit=e=>{
        e.preventDefault();
        if(!nickname.value.trim()) return message('badName');
        action('join',{name:nickname.value,avatar:choice});
      };
    }
    const settings=screen.querySelector('#settings');
    if(settings) {
      if(fields) for(const [k,value] of fields) settings.elements.namedItem(k).value=value;
      controllers[v.game].bindSettings(settings);
      settings.onsubmit=e=>{
        e.preventDefault();
        dialog=null;
        action('apply',{settings:controllers[v.game].read(new FormData(settings))});
      };
    }
    const themes=screen.querySelector('.themes');
    if(themes) {
      if(themeScroll!==undefined) themes.scrollTop=themeScroll;
      else themes.querySelector('.selected')?.scrollIntoView({block:'nearest'});
    }
    const list=screen.querySelector('.shelf');
    if(list) {
      list.scrollLeft=shelf||0;
      const cards=[...list.querySelectorAll('button')];
      for(const [i,card] of cards.entries()) {
        card.onclick=()=>action('select',{game:card.dataset.game});
        card.onkeydown=e=>{
          if(!['ArrowRight','ArrowLeft'].includes(e.key)) return;
          e.preventDefault();
          cards[(i+cards.length+(e.key==='ArrowRight'?1:-1))%cards.length].focus();
        };
      }
    }
    for(const el of screen.querySelectorAll('[data-act]')) el.onclick=()=>click(el.dataset.act);
    const restore=focus && [...screen.querySelectorAll('[id],[data-act]')].find(el=>el.id===focus||el.dataset.act===focus);
    const target=restore || (phone?null:screen.querySelector('#settings [data-step]') ||
      screen.querySelector('.card:enabled,[data-act=start]:enabled') || screen.querySelector('[data-act=settings]'));
    target?.focus({preventScroll:true});
    if(nickname && target===nickname && caret!=null) nickname.setSelectionRange(caret,caret);
  }
  function click(id) {
    if(id==='edit') {
      preview=choice??view.players.find(p=>p.id===view.self).avatar;
      dialog='picker';
    } else if(id.startsWith('pick-')) preview=Number(id.slice(5));
    else if(id==='save') {
      if(view.phase!=='join') return action('avatar',{avatar:preview});
      choice=preview;
      dialog=null;
    } else if(id==='cancel') dialog=null;
    else if(id==='settings') dialog=id;
    else if(id.startsWith('lang-')) {
      if(view.locale!==id.slice(5)) action('language',{locale:id.slice(5)});
      return;
    }
    else if(['reset','leave','end'].includes(id)) {
      if(confirm(t({reset:'confirmReset',leave:'confirmLeave',end:'confirmEnd'}[id]))) {
        dialog=null;
        return action(id);
      }
    } else if(id==='yes'||id==='no') return action('consent',{accept:id==='yes'});
    else if(id==='more') return action('apply',{settings:{...view.settings,rounds:view.players.length}});
    else return action(id);
    render(view);
  }
  transport.start();
}
