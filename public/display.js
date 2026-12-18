import {portal} from './arcane.js';

const glyph=path=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
const user=glyph('M7 7a5 5 0 1 0 10 0 5 5 0 1 0-10 0M3 19q0-6 9-6t9 6q0 3-3 3H6q-3 0-3-3');
const gear=glyph('M9 1h6l.5 2.2 2 .9 2-1.1 3 4-1.8 1.8.6 2.1L24 12l-1 5-2.6-.2-1.4 2 .8 2.3-4.8 2.2-1.1-2-3.1.1-1.2 2-5-2 .9-2.6L4 17l-2.6.2L0 12l2.7-1 .5-2L1.4 7l3.1-4 2 1 2-.7zM6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0');
const lock=glyph('M5 10V8a7 7 0 0 1 14 0v2q3 0 3 3v7q0 3-3 3H5q-3 0-3-3v-7q0-3 3-3m2.5 0h9V8a4.5 4.5 0 0 0-9 0zM10 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0');
const scan=glyph('M1 1h9v9H1zm2 2v5h5V3zm11-2h9v9h-9zm2 2v5h5V3zM1 14h9v9H1zm2 2v5h5v-5zm11-2h4v4h-4zm6 0h3v6h-3zm-6 6h4v3h-4zm6 1h3v2h-3z');
const digits=v=>`<b class="game-code">${v.code.slice(0,3)} ${v.code.slice(3)}</b>`;
const cover=ns=>`<img src="/${ns}.png" width="268" height="144" alt="">`;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function placePlayers(container,v,previous,t,avatar) {
  const motion=!reduced() && previous?.phase===v.phase && previous.game===v.game;
  for(const el of container.querySelectorAll('.seat')) {
    if(v.players.some(p=>p.id===el.dataset.id)) continue;
    if(!motion) el.remove();
    else if(!el.classList.contains('leaving')) {
      el.classList.add('leaving');
      el.animate({opacity:0},200).onfinish=()=>el.remove();
    }
  }
  const stagger=[0,0];
  for(const p of v.players) {
    let el=container.querySelector(`[data-id="${p.id}"]`);
    const fresh=!el;
    if(fresh) {
      el=document.createElement('div');
      el.dataset.id=p.id;
      el.className='seat spot'+p.slot;
      container.append(el);
    }
    el.title=p.name;
    el.classList.toggle('away',!p.online);
    if(!el.querySelector('.a'+p.avatar) || el.lang!==v.locale || el.dataset.online!==String(p.online)) {
      el.lang=v.locale;
      el.dataset.online=p.online;
      el.innerHTML=`${avatar(p.avatar)}<strong>${p.name}</strong>${p.online?'':`<small>${t('away')}</small>`}`;
    }
    if(!motion) {
      for(const animation of el.getAnimations({subtree:true})) {
        if(animation.effect.getTiming().iterations!==Infinity) animation.finish();
      }
    }
    if(!motion || !fresh || previous.players.some(old=>old.id===p.id)) continue;
    const delay=stagger[p.slot%2]++*100;
    const a=el.getBoundingClientRect();
    const rim=container.parentElement.querySelector('.rim').getBoundingClientRect();
    const dx=(p.slot%2?rim.right:rim.left)-a.left-a.width/2;
    const dy=rim.top+rim.height*.46-a.top-el.firstElementChild.offsetHeight/2;
    const point=document.createElement('i');
    el.append(point);
    point.style.transform=`translate(${dx}px,${dy}px)`;
    point.animate([{opacity:0},{opacity:1},{opacity:0}],{delay,duration:350,fill:'both'}).onfinish=()=>point.remove();
    el.firstElementChild.animate([
      {opacity:0,transform:`translate(${dx}px,${dy}px) scale(.88)`},
      {opacity:1,transform:`translate(${dx*.95}px,${dy*.95}px) scale(.88)`,offset:.11},
      {opacity:1,transform:`translate(${dx*.4}px,${dy*.4-a.height*.22}px) scale(.96)`,offset:.5},
      {opacity:1,transform:'none'}
    ],{delay:delay+100,duration:750,fill:'backwards',easing:'ease-out'});
    el.querySelector('strong').animate([{opacity:0},{opacity:1}],{delay:delay+600,duration:250,fill:'backwards'});
  }
}

export function display({screen,brand,button,avatar,controllers,action,speaker,joinOther,markSpeakers}) {
  const invitation=portal();
  let v,t,dialog,selected,fromLarge=false,restore;
  const find=sel=>screen.querySelector(sel);
  const act=id=>find(`[data-act="${id}"]`);
  const close=()=>button('back','×','close');
  const canScan=()=>!!v?.link;
  function header() {
    return `<header class="top"><div id="language" role="group" aria-label="${t('language')}">${['en','pl'].map(l=>
      `<button data-act="lang-${l}" aria-label="${t(l)}" aria-pressed="${v.locale===l}">${l.toUpperCase()}</button>`).join('')}</div>
      ${brand}<nav>${button('roster',user+v.players.length+' / '+v.capacity)}
      ${button('gear',gear)}</nav></header>`;
  }
  function shelf() {
    return `<h2 class="eyebrow">${t('choose')}</h2><div class="shelf">${v.catalog.map(g=>{
      const label=!g.available?'only':g.min===g.max?'exact':'range';
      return `<button class="card" data-game="${g.id}" ${g.available?'':'disabled'}>
        ${cover(g.namespace)}<span class="caption"><strong>${t(g.namespace+'.title')}</strong>
        <small>${t(label,{min:g.min,max:g.max,count:g.max})}</small>${g.available?'<span class="play"></span>':lock}</span></button>`;
    }).join('')}</div>`;
  }
  function lobby() {
    const game=controllers[v.game];
    const reason=v.pending?'draw.waiting':v.players.length<2?v.players.length?'oneMore':'waiting':
      v.players.some(p=>!p.online)?'away':null;
    return `${button('games','‹  '+t('games'))}<div class="lobby">
      ${cover(v.namespace)}
      <div class="description scroll"><h1>${t(v.namespace+'.title')}</h1>
        <p>${t(v.namespace+'.rules')}</p><b>${game.summaryLine(v,t)}</b>
        ${game.warnings?.(v,t,button)??''}</div>
      <div class="actions">${button('start',t('start'),'primary',!v.canStart)}
        ${reason?`<small>${t(reason)}</small>`:''}
        ${game.settings?button('settings',t('gameSettings')):''}</div></div>`;
  }
  let entry='',countdown;
  function roomLabel(d) {
    return [t('roomLabel',{n:d.number}),d.host?t('hostTV'):'',d.number===v.localRoom?t('ownTV'):'',d.online?'':t('away')].filter(Boolean).join(' · ');
  }
  function tvMenu() {
    const p=v.pairing;
    const warning=v.players.length?'<p class="warning">'+t('pairWarning',{n:v.players.length})+'</p>':'';
    if(p) {
      let body=p.phrase?'<p>'+t('pairCheck')+'</p><h2>'+p.phrase+'</h2>':'<h2>'+p.code.slice(0,4)+' '+p.code.slice(4)+'</h2>';
      if(!p.source) body+=warning;
      body+='<time></time>';
      if(p.source && p.phrase && !p.approved) body+=button('approveTV',t('approveTV'));
      else if(!p.source && p.approved) body+=button('confirmTV',t('confirmTV'));
      else body+='<p>'+t('pairWait')+'</p>';
      return body+button('cancelTV',t('cancelTV'));
    }
    if(dialog==='keypad') return warning+'<p>'+t('enterTV')+'</p><h2>'+entry.padEnd(8,'·')+'</h2><div class="remote">'+
      [...'1234567890'].map(n=>button('digit'+n,n)).join('')+button('erase','⌫')+button('pair','OK','',entry.length!==8)+'</div>';
    if(!v.host) return button('remove-'+v.localRoom,t('leaveTV'));
    return button('inviteTV',t('inviteTV'))+(v.rooms.length===1?button('linkTV',t('linkTV')):'')+
      v.rooms.filter(d=>!d.host).map(d=>button('remove-'+d.number,t('removeTV')+' · '+roomLabel(d))).join('');
  }
  function overlay() {
    if(dialog==='tvs'||dialog==='keypad') return '<aside class="menu scroll televisions"><header><h2>'+t('tvs')+'</h2>'+close()+'</header>'+tvMenu()+'</aside>';
    if(!dialog) return '';
    if(dialog==='settings') return controllers[v.game].settings(v,t,button);
    if(dialog==='gear'||dialog==='roster') {
      const roster=dialog==='roster';
      const option=(id,key)=>button(id,t(key)+'<span>›</span>');
      const list=roster ? v.rooms.map(d=>(v.rooms.length>1?'<h3>'+roomLabel(d)+'</h3>':'')+(v.players.filter(p=>p.room===d.number).map(p=>`<div class="member" data-player="${p.id}">${avatar(p.avatar)}<span>${p.name}</span>
        <small>${t(p.online?'online':'away')}</small></div>`).join('')||`<p>${t('waiting')}</p>`)).join('') :
        `${canScan()?button('plain',scan+`<span>${t('plain')}<small>${t('plainInfo')}</small></span><span>›</span>`):''}
        ${option('tvs','tvs')}${v.host?option('other','otherRoom')+option('reset','resetCode')+option('end','end'):''}`;
      return `<aside class="menu scroll"><header><h2>${t(roster?'players':'settings')}</h2>${close()}</header>${list}</aside>`;
    }
    const plain=dialog==='plain';
    return `<section class="expanded invite ${plain?'plain':''}">
      <div>${brand}<h1>${t(plain?'joinRoom':'joinGame')}</h1>${plain?'':`<p>${t('scanHelp')}</p>`}
        <a href="${v.link}" target="_blank" rel="noopener">${location.host}/join</a>${digits(v)}
        ${plain?'':button('plain',t('plain'),'primary')}${button('back',t('back'),plain?'':'back')}</div>
      ${plain?`<img class="plain-qr" alt="${t('scan')}">`:'<div class="aperture"></div>'}</section>`;
  }

  function focusCard() {
    const card=find(`[data-game="${selected}"]:enabled`)||find('.card:enabled');
    if(card) {
      if(!v.host) return;
      card.focus({preventScroll:true});
      card.scrollIntoView({inline:'nearest',block:'nearest'});
    }
  }
  // One browser Back step per visible layer. The gear shortcut replaces its menu.
  const depth=()=>dialog==='plain'&&fromLarge?2:dialog?1:0;
  function syncHistory() {
    const current=history.state?.arcane??0;
    if(depth()>current) history.pushState({arcane:depth()},'');
    else if(depth()<current) history.go(depth()-current);
  }
  window.addEventListener('popstate',()=>{
    if(depth()>(history.state?.arcane??0)) back();
  });

  function render(next,previous,translate) {
    clearInterval(countdown);
    v=next;
    t=translate;
    const fresh=!find('.home');
    if(fresh) {
      screen.innerHTML=`<section class="home"><div class="room">
        <div class="stage"></div><div class="rim"></div><div class="seats"></div>
        <div class="gate"></div></div><div class="overlay" role="dialog" aria-modal="true"></div></section>`;
      find('.home').onclick=click;
      find('.home').onkeydown=navigate;
      find('.home').addEventListener('focusin',e=>{
        const game=e.target.dataset.game;
        if(game && v.host && selected!==game) {
          selected=game;
          action('highlight',{game});
        }
      });
    }
    const current=document.activeElement;
    const focus=current.dataset.act;
    const scroll=find('.shelf')?.scrollLeft;
    const form=find('#settings');
    const fields=form && previous?.rev===v.rev?new FormData(form):null;
    if(fresh || (previous?.game!==v.game && v.host)) dialog=null;
    if(v.pairing) {
      dialog='tvs';
      if(v.pairing.source && v.pairing.phrase && !previous?.pairing?.phrase) restore='approveTV';
      if(!v.pairing.source && v.pairing.approved && !previous?.pairing?.approved) restore='confirmTV';
    }
    else if(previous?.pairing) dialog=v.host?'tvs':null;
    if(!canScan() && (dialog==='plain'||dialog==='enlarge')) dialog=null;
    syncHistory();
    find('.stage').innerHTML=header()+(v.game?lobby():shelf());
    if(!v.host) {
      for(const b of screen.querySelectorAll('.stage button:not([data-act=gear],[data-act=roster])')) b.disabled=true;
      const card=find('[data-game="'+v.highlight+'"]')||find('.card');
      card?.classList.add('following');
      card?.scrollIntoView({inline:'nearest',block:'nearest'});
    }
    for(const title of screen.querySelectorAll('.caption strong')) {
      if(title.scrollWidth>title.clientWidth) {
        title.style.fontSize=Math.min(1,title.clientWidth/title.scrollWidth)+'em';
      }
    }
    act('gear').setAttribute('aria-label',t('settings'));
    act('roster').setAttribute('aria-label',t('players')+' '+v.players.length+' / '+v.capacity);
    const gate=find('.gate');
    gate.innerHTML=canScan()?`<button class="steps" data-act="enlarge">
      <span class="aperture"></span><span class="plaque"><strong>${t('join')}</strong> · ${digits(v)} ↗</span></button>`:
      `<span class="plaque">${t('full')}</span>`;
    placePlayers(find('.seats'),v,previous,t,avatar);
    const panel=find('.overlay');
    panel.innerHTML=overlay();
    if(dialog==='roster') markSpeakers();
    panel.hidden=!dialog;
    if(v.pairing) {
      const end=performance.now()+v.pairing.remaining;
      const update=()=>{
        const seconds=Math.max(0,Math.ceil((end-performance.now())/1000));
        panel.querySelector('time').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      };
      update();
      countdown=setInterval(update,250);
    }
    find('.room').inert=!!dialog;
    find('.room').hidden=dialog==='enlarge'||dialog==='plain'||dialog==='settings';
    if(dialog==='gear') panel.querySelector('header h2').after(speaker);
    if(dialog==='gear'||dialog==='roster') {
      act('back').setAttribute('aria-label',t('close'));
      act(dialog).classList.add('open');
    }
    invitation.show(v,t,find('.expanded')||gate,find('.rim'));
    const settings=find('#settings');
    if(settings) {
      const game=controllers[v.game];
      if(fields) for(const [k,value] of fields) settings.elements.namedItem(k).value=value;
      game.bindSettings(settings);
      settings.onsubmit=e=>{
        e.preventDefault();
        dialog=null;
        restore='settings';
        action('apply',{settings:game.read(new FormData(settings))});
      };
    }
    if(v.host && scroll!=null && find('.shelf')) find('.shelf').scrollLeft=scroll;
    const same=previous?.game===v.game && !fresh;
    let target=restore?act(restore):same && (focus?act(focus):current.id && find('#'+current.id));
    restore=null;
    if(!target || target.disabled || target.closest('[inert]') || !target.isConnected) {
      target=dialog?(panel.querySelector('[data-act=plain], [data-act=tvs], [data-step],.televisions button:enabled:not(.close)')||act('back')):
        (!v.host?act('gear'):find('[data-act=start]:enabled')||act('settings')||act('games'));
    }
    if(target) target.focus({preventScroll:true});
    else focusCard();
  }
  function back() {
    if(!dialog) return;
    if(v.pairing) return action('cancelTV',{request:v.pairing.request,count:v.players.length});
    if(dialog==='keypad'||dialog==='tvs') {
      restore=dialog==='keypad'?'linkTV':'tvs';
      dialog=dialog==='keypad'?'tvs':'gear';
      return render(v,v,t);
    }
    restore={plain:fromLarge?'plain':'gear',enlarge:'enlarge',gear:'gear',roster:'roster',settings:'settings'}[dialog];
    dialog=dialog==='plain'&&fromLarge?'enlarge':null;
    render(v,v,t);
  }
  function click(e) {
    if(e.target.classList.contains('overlay')) return back();
    const el=e.target.closest('button');
    if(!el || el.disabled || (!el.dataset.act && !el.dataset.game)) return;
    if(el.dataset.game) return action('select',{game:el.dataset.game});
    const id=el.dataset.act;
    if(id==='tvs'||id==='linkTV') {
      entry='';
      dialog=id==='tvs'?'tvs':'keypad';
      return render(v,v,t);
    }
    if(id.startsWith('digit')||id==='erase') {
      entry=id==='erase'?entry.slice(0,-1):(entry+id.slice(-1)).slice(0,8);
      if(entry.length===8) restore='pair';
      return render(v,v,t);
    }
    if(id==='pair') return action('pair',{code:entry});
    if(['approveTV','confirmTV','cancelTV'].includes(id)) return action(id,{request:v.pairing.request,count:v.players.length});
    if(id.startsWith('remove-')) {
      const room=Number(id.slice(7)),count=v.players.filter(p=>p.room===room).length;
      if(confirm(t('disconnectTV',{n:room,count}))) action('removeTV',{room,count});
      return;
    }
    if(id==='cancel'||id==='back') return back();
    if(id.startsWith('lang-')) {
      if(v.locale!==id.slice(5)) action('language',{locale:id.slice(5)});
      return;
    }
    if(['other','reset','end'].includes(id)) {
      if(!confirm(t({other:'confirmOther',reset:'confirmReset',end:'confirmEnd'}[id]))) return;
      if(id==='other') return joinOther();
      dialog=null;
      invitation.stop();
      find('.gate').replaceChildren();
      find('.overlay').replaceChildren();
      restore='gear';
      return action(id);
    }
    if(id==='more') return action('apply',{settings:{...v.settings,rounds:v.players.length}});
    if(!['plain','enlarge','roster','gear','settings'].includes(id)) return action(id);
    fromLarge=dialog==='enlarge';
    dialog=id;
    render(v,v,t);
  }
  function navigate(e) {
    const key=e.key;
    if(dialog==='keypad' && key.startsWith('Arrow') && e.target.closest('.remote')){
      e.preventDefault();
      const keys=[...find('.remote').querySelectorAll('button')];
      const step={ArrowUp:-3,ArrowDown:3,ArrowLeft:-1,ArrowRight:1}[key];
      const next=keys[(keys.indexOf(e.target)+step+12)%12];
      return (next.disabled?act('erase'):next).focus();
    }
    if(dialog==='keypad' && /^[0-9]$/.test(key)) {
      e.preventDefault();
      return act('digit'+key).click();
    }
    if(['Escape','GoBack','BrowserBack','Backspace'].includes(key) && e.target.tagName!=='INPUT') {
      e.preventDefault();
      if(dialog) back();
      else if(v.game && v.host) action('games');
      return;
    }
    if(!key.startsWith('Arrow')) return;
    if(!dialog && key==='ArrowUp' && e.target.closest('.top') && v.rooms.length>1) {
      e.preventDefault();
      return document.querySelector('.listeners summary')?.focus();
    }
    const move=key==='ArrowRight'||key==='ArrowDown'?1:-1;
    const card=e.target.dataset.game;
    if(dialog==='settings') return;
    e.preventDefault();
    if(dialog) {
      if(dialog==='roster' && (key==='ArrowDown'||key==='ArrowUp')) {
        const list=find('.menu');
        list.scrollBy(0,move*list.clientHeight/2);
        return;
      }
      const options=[...find('.overlay').querySelectorAll('button:enabled:not([hidden])')];
      return options[(options.indexOf(e.target)+move+options.length)%options.length]?.focus();
    }
    const id=e.target.dataset.act;
    if(!v.host) {
      const choices=[act('gear'),act('roster'),act('enlarge')].filter(Boolean);
      return choices[(choices.indexOf(e.target)+move+choices.length)%choices.length].focus();
    }
    if(card && (key==='ArrowRight'||key==='ArrowLeft')) {
      const cards=[...screen.querySelectorAll('.card:enabled')];
      return cards[(cards.indexOf(e.target)+move+cards.length)%cards.length].focus();
    }
    const top=e.target.closest('.top');
    if(key==='ArrowUp' && id!=='enlarge') return act(id==='settings'&&act('start')?.disabled===false?'start':'gear').focus();
    if(key==='ArrowDown' && !top) {
      if(id==='start' && act('settings')) return act('settings').focus();
      return act('enlarge')?.focus();
    }
    if(key==='ArrowUp'||key==='ArrowDown') {
      if(!v.game) return focusCard();
      return (find('[data-act=start]:enabled')||act('settings')||act('games')).focus();
    }
    const options=[...screen.querySelectorAll(top?'.top button':'.stage>button,.actions button:enabled,.description button')];
    options[(options.indexOf(e.target)+move+options.length)%options.length]?.focus();
  }
  return {render,
    identify(id) {
      if(!reduced()) find(`.seat[data-id="${id}"] .portrait`)?.animate(
        [{transform:'none'},{transform:'translateY(-22%)'},{transform:'none'}],{duration:540,easing:'ease-in-out'});
    },
    hide(){clearInterval(countdown);dialog=null;syncHistory();invitation.hide()},
    offline() {
      this.hide();
      find('.gate')?.replaceChildren();
      find('.overlay')?.replaceChildren();
    },
    clear(){clearInterval(countdown);dialog=null;syncHistory();invitation.stop()}
  };
}
