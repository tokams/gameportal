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
  if(event.cancelable && !event.target.closest('input,.shelf,.scroll,.mask')) event.preventDefault();
},{passive:false});

export function mount(controllers,bundle) {
  let t, view, draft='', choice, preview, theme=0, dialog, timer, code='';
  let activeGame;
  function language(lang) {
    document.documentElement.lang=lang;
    t=translator(bundle,lang);
    connection.textContent=t('reconnect');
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
    connection.hidden=true;
    screen.inert=false;
    activeGame?.destroy();
    if(phone && !view && (!reason || ['badCode','throttle','fullCode'].includes(reason))) return codeForm(reason);
    screen.innerHTML=`<section class="center">${brand}<h1>${t(reason||'ended')}</h1>
      <a class="join-link primary" href="${phone?'/join':'/'}">${t(phone?'expired':'newHost')}</a></section>`;
  }});
  function codeForm(reason) {
    screen.innerHTML=`<section class="center">${brand}<form>
      <label for="code">${t('codeEntry')}</label>
      <input id="code" inputmode="numeric" autocomplete="off" pattern="[0-9]{3} ?[0-9]{3}" required placeholder="000 000">
      <small role="alert">${reason?t(reason):''}</small>
      <button class="primary" aria-label="${t('continue')}">→</button>
      <a class="back" href="/">Gameportal</a></form></section>`;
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
    return `<section class="center picker">
      <h1>${t('avatar')}</h1>
      <select aria-label="${t('theme')}" id="theme">${themes.map((key,i)=>`<option value="${i}" ${theme===i?'selected':''}>${t(key)}</option>`).join('')}</select>
      <div class="faces">${Array.from({length:24},(_,i)=>i).filter(i=>group(i)===theme).map(i=>
        button('pick-'+i,avatar(i)+(taken.includes(i)?`<small>${t('taken')}</small>`:''),preview===i?'selected':'',taken.includes(i))).join('')}</div>
      <b>${t('avatar'+preview)}</b>
      <nav>${button('cancel',t('cancel'))}${button('save',t(view.phase==='join'?'continue':'save'),'primary',taken.includes(preview))}</nav>
    </section>`;
  }
  function joining(v) {
    choice??=Array.from({length:24},(_,i)=>i).find(i=>!v.taken.includes(i));
    if(dialog==='picker') return picker(v.taken);
    return `<section class="center joining">${brand}<form>
      ${v.adult?`<b class="warning">${t('draw.adultInfo')}</b>`:''}
      <button type="button" data-act="edit" class="edit">${avatar(choice)}${t('avatar')}</button>
      <label for="nickname">${t('name')}</label>
      <input id="nickname" placeholder="${t('name')}" required maxlength="16" autocomplete="nickname" autocorrect="off">
      <small role="alert">${!v.open?t('closed'):v.taken.includes(choice)?t('taken'):''}</small>
      <button class="primary" ${!v.open||v.taken.includes(choice)?'disabled':''}>${t('join')}</button>
      <a class="back" href="/join">${t('cancel')}</a></form></section>`;
  }
  function roster(v) {
    return `<div class="seats">${Array.from({length:8},(_,i)=>{
      const p=v.players.find(p=>p.slot===i);
      return p?`<div class="seat ${p.online?'':'away'}" title="${p.name}">${avatar(p.avatar)}<span>${p.name}</span>${p.online?'':`<small>${t('away')}</small>`}</div>`
        :`<div class="seat empty" aria-label="${t('slot',{n:i+1})}"><span>+</span></div>`;
    }).join('')}</div>`;
  }
  function invite(v) {
    if(!v.qr) return `<h2>${t('full')}</h2>`;
    return `<div class="invite"><a href="${v.link}" target="_blank" rel="noopener"><img alt="${t('scan')}" src="${v.qr}"></a>
      <div><b class="game-code">${v.code.slice(0,3)} ${v.code.slice(3)}</b>
      <p>${t('codeLink',{url:location.host+'/join'})}</p></div></div>`;
  }
  function waiting(v) {
    const me=v.players.find(p=>p.id===v.self);
    if(dialog==='picker') return picker(v.players.filter(p=>p!==me).map(p=>p.avatar));
    return `<section class="center waiting scroll">${brand}
      ${button('edit',avatar(me.avatar)+t('edit'),'edit')}
      <h1>${t('joined',{name:me.name})}</h1>
      ${v.game?`<div class="tile"><h2>${t(v.namespace+'.title')}</h2><p>${t(v.namespace+'.rules')}</p>
        ${controllers[v.game].summary(v,t,button)}</div>`:''}
      <b>${t(!v.displayOnline?'tvAway':v.game?'watch':'browse')}</b>${button('leave',t('leave'),'back')}</section>`;
  }
  function display(v) {
    const lang=`<select id="language" aria-label="${t('language')}">${['en','pl'].map(l=>`<option ${v.locale===l?'selected':''} value="${l}">${t(l)}</option>`).join('')}</select>`;
    const header=`<header>${v.game?button('games','← '+t('games')):`<a class="join-link" href="/join">${t('joinGame')}</a>`}${brand}
      <nav>${lang}<button data-act="menu" aria-label="${t('menu')}">•••</button></nav></header>`;
    const menu=dialog==='menu'?`<aside class="menu tile">${button('reset',t('resetCode'))}${button('end',t('end'))}${button('cancel',t('cancel'))}</aside>`:'';
    const count=`<b>${t('count',{count:v.players.length})} / ${v.capacity}</b>`;
    if(!v.game) return `<section class="home">${header}${menu}
      <div class="browse"><aside class="tile rail">${invite(v)}${count}${roster(v)}</aside>
        <div class="library"><h2 class="eyebrow">${t('choose')}</h2><div class="shelf">
        ${v.catalog.map(g=>`<button class="card" data-game="${g.id}" ${g.available?'':'disabled'}>
          <img src="/${g.namespace}.svg" width="600" height="282" alt="">
          <span class="caption"><strong>${t(g.namespace+'.title')}</strong>
          <small>${g.available?t('range',{min:g.min,max:g.max}):t('unavailable')}</small><span class="play"></span></span></button>`).join('')}
        </div><p>${t('phone')}</p></div>
      </div></section>`;
    const game=controllers[v.game];
    return `<section class="home">${header}${menu}
      <div class="tile lobby"><div class="info">
        ${invite(v)}
        <div class="description"><h1>${t(v.namespace+'.title')}</h1><p>${t(v.namespace+'.rules')}</p>
          ${game.summary(v,t,button)}</div>
        <div class="actions">${button('settings',t('settings'))}
          ${button('start',t('start'),'primary',!v.canStart)}
          <small>${v.pending?t('draw.waiting'):v.players.length<2?t(v.players.length?'oneMore':'waiting'):''}</small>
          <a href="/join" class="back">${t('joinByCode')}</a></div>
      </div><div class="roster">${count}${roster(v)}</div></div>
      ${dialog==='settings'?game.settings(v,t,button):''}</section>`;
  }
  function render(v) {
    const previous=view;
    const focused=document.activeElement;
    const focus=focused.id||focused.dataset?.act;
    const caret=focused.selectionStart;
    const shelf=screen.querySelector('.shelf')?.scrollLeft;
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
    if(!phone) localStorage.setItem('gameportal.locale',v.locale);
    if(v.match) {
      if(previous?.match!==v.match) {
        activeGame?.destroy();
        activeGame=controllers[v.game].mount({screen,t,button,action,send:input=>transport.send({type:'game',match:v.match,input})});
      }
      activeGame.render(v);
      return;
    }
    activeGame?.destroy();
    activeGame=null;
    screen.innerHTML=v.phase==='join'?joining(v):phone?waiting(v):display(v);
    const nickname=screen.querySelector('#nickname');
    if(nickname) {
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
      settings.onsubmit=e=>{
        e.preventDefault();
        dialog=null;
        action('apply',{settings:controllers[v.game].read(new FormData(settings))});
      };
    }
    const lang=screen.querySelector('#language');
    if(lang) lang.onchange=()=>action('language',{locale:lang.value});
    const themes=screen.querySelector('#theme');
    if(themes) themes.onchange=()=>{theme=Number(themes.value);render(view);};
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
    const target=(settings && !settings.contains(focused) && !fields ? settings.querySelector('select') : restore) || (phone?null:screen.querySelector('.menu button,#settings select') ||
      screen.querySelector('.card:enabled,[data-act=start]:enabled') || screen.querySelector('[data-act=settings]'));
    target?.focus({preventScroll:true});
    if(nickname && target===nickname && caret!=null) nickname.setSelectionRange(caret,caret);
  }
  function click(id) {
    if(id==='edit') {
      preview=choice??view.players.find(p=>p.id===view.self).avatar;
      theme=group(preview);
      dialog='picker';
    } else if(id.startsWith('pick-')) preview=Number(id.slice(5));
    else if(id==='save') {
      if(view.phase!=='join') return action('avatar',{avatar:preview});
      choice=preview;
      dialog=null;
    } else if(id==='cancel') dialog=null;
    else if(id==='menu' || id==='settings') dialog=dialog===id?null:id;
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
