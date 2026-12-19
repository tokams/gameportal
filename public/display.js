import {lines} from './navigation.js';
import {privacyArticle,privacyPath} from './privacy.js';
import {tvControls,roomLabel} from './televisions.js';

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

export function display({screen,brand,button,avatar,controllers,action,speaker,joinOther,markSpeakers,nav,invitation}) {
  let raceLobby;
  function closeRace(){raceLobby?.destroy();raceLobby=null;}
  let v,t,dialog,selected,fromLarge=false,restore,draft;
  const find=sel=>screen.querySelector(sel);
  const readingPane=()=>find('.roster,.privacy-reader .scroll');
  const act=id=>find(`[data-act="${id}"]`);
  const close=()=>button('back','×','close');
  const canScan=()=>!!v?.link;
  function header() {
    return `<header class="top"><div id="language" role="group" aria-label="${t('language')}">${['en','pl'].map(l=>
      `<button data-act="lang-${l}" aria-label="${t(l)}" aria-pressed="${v.locale===l}">${l.toUpperCase()}</button>`).join('')}</div>
      ${brand}<nav>${tvControls(v,t)}${button('roster',user+v.players.length+' / '+v.capacity)}
      ${button('gear',gear)}</nav></header>`;
  }
  function shelf() {
    const preview=v.catalog.some(g=>g.id==='race') ? `<button class="card" data-act="race" data-game="race">
      <svg viewBox="0 0 128 56" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" shape-rendering="crispEdges">
        <path fill="#ed7696" d="M0 0h128v56H0z"/><circle cx="81" cy="21" r="15" fill="#ffdb86"/>
        <path fill="#9552ab" d="M0 10l20 9 17-13 31 21 16-4 22-18 22 12v39H0z"/>
        <path fill="#473577" d="M0 27L18 8l28 21 13-8 9 7 18-3 32-15 10 8v38H0z"/>
        <path fill="#35c3c2" d="M0 32h128v24H0z"/><path fill="#ffede3" d="M59 31h18l51 25H0z"/>
        <path fill="#372b53" d="M60 31h16l40 25H12z"/><path fill="none" stroke="#66ffd4" stroke-width="3" d="M50 33V23l6-6h19l6 6v10"/>
        <path fill="#251834" d="M40 39h10v15H40zm32 0h10v15H72z"/><path fill="#ffb329" d="M50 37h22v15H50z"/>
        <path fill="#006e78" d="M53 25h16v10H53zm3-3h10v15H56z"/><path fill="#fff6d9" d="M59 22h4v14h-4zm0 16h4v11h-4z"/>
        <path fill="#ff3c5f" d="M35 30l21 4h11v4H51zM52 45h5v4h-5zm13 0h5v4h-5z"/>
      </svg><span class="caption"><strong>${t('race.title')}</strong><small>${t('range',{min:1,max:8,count:8})}</small><span class="play"></span></span></button>` : '';
    return `<h2 class="eyebrow">${t('choose')}</h2><div class="shelf">${v.catalog.map(g=>{
      if(g.id==='race')return preview;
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
  function overlay() {
    if(!dialog) return '';
    if(dialog==='settings') return controllers[v.game].settings(v,t,button);
    if(dialog==='privacy') return `<section class="privacy-reader">
      <header>${button('back','‹  '+t('back'))}<small>${t('privacyScroll')}</small></header>
      <div class="scroll">${privacyArticle(t,false)}</div></section>`;
    if(dialog==='gear'||dialog==='roster') {
      const roster=dialog==='roster';
      const option=(id,key)=>button(id,t(key)+'<span>›</span>');
      const list=roster ? v.rooms.map(d=>(v.rooms.length>1?'<h3>'+roomLabel(d,v,t)+'</h3>':'')+(v.players.filter(p=>p.room===d.number).map(p=>`<div class="member" data-player="${p.id}">${avatar(p.avatar)}<span>${p.name}</span>
        <small>${t(p.online?'online':'away')}</small></div>`).join('')||`<p>${t('waiting')}</p>`)).join('') :
        `${canScan()?button('plain',scan+`<span>${t('plain')}<small>${t('plainInfo')}</small></span><span>›</span>`):''}
        <a data-act="privacy" href="${privacyPath(v.locale)}">${t('privacy')}<span>›</span></a>
        ${v.host?option('other','otherRoom')+option('reset','resetCode')+option('end','end'):''}`;
      return `<aside class="menu scroll ${roster?'roster':''}"><header><h2>${t(roster?'players':'settings')}</h2>${close()}</header>${list}</aside>`;
    }
    const plain=dialog==='plain';
    return `<section class="expanded invite ${plain?'plain':''}">
      <div>${brand}<h1>${t(plain?'joinRoom':'joinGame')}</h1>${plain?'':`<p>${t('scanHelp')}</p>`}
        <a href="${v.link}" target="_blank" rel="noopener">${location.host}/join</a>${digits(v)}
        ${plain?'':button('plain',t('plain'),'primary')}${button('back',t('back'),plain?'':'back')}</div>
      ${plain?`<img class="plain-qr" alt="${t('scan')}">`:'<div class="aperture"></div>'}</section>`;
  }

  function roomRows(items) {
    const group=selector=>items.filter(el=>el.matches(selector));
    const rows=[group('.top button')];
    if(raceLobby)return [...rows,...raceLobby.rows(group)].filter(row=>row.length);
    if(v.game) {
      const [first,second]=group('.actions button');
      rows.push([...group('[data-act=games],.description button'),first].filter(Boolean));
      if(second) rows.push([second]);
    } else rows.push(group('.card'));
    rows.push(group('.steps,.retry-art'));
    return rows.filter(row=>row.length);
  }
  function navigation(panel) {
    const base=v.host && v.game?1:0;
    const layers={plain:fromLarge?2:1,privacy:2};
    const prefer=restore;
    restore=null;
    if(dialog) {
      const reader=readingPane();
      nav.show({
        root:panel,modal:true,name:dialog,depth:base+(layers[dialog]??1),back,prefer,
        initial:'[data-act=plain], [data-step], .expanded [data-act=back]',
        rows:items=>lines(items.filter(el=>el.type!=='number')),
        shortcut(key) {
          if(reader && ['ArrowUp','ArrowDown'].includes(key)) {
            reader.scrollBy(0,(key==='ArrowDown'?1:-1)*reader.clientHeight/2);
            return true;
          }
        }
      });
      return;
    }
    const card=items=>items.find(el=>el.dataset.game===selected) || items.find(el=>el.dataset.game);
    let initial='[data-act=tvs]';
    if(v.host && raceLobby) initial='#race-'+v.setup.focus;
    else if(v.host && v.game) {
      const action=find('.actions button:enabled') || act('games');
      initial='[data-act="'+action.dataset.act+'"]';
    } else if(v.host) {
      const last='[data-game="'+selected+'"]:enabled';
      initial=find(last)?last:'.card';
    }
    nav.show({
      root:find('.room'),name:!v.host?'guest':v.game?'lobby':'shelf',depth:base,prefer,initial,
      rows:roomRows,shortcut:key=>raceLobby?.shortcut(key),wrap:el=>el.matches('.card'),
      vertical(row) {
        return card(row) || row.find(el=>el.matches('[data-act=tvs],.actions button'));
      },
      back:base?()=>action('games'):null
    });
  }

  function render(next,previous,translate) {
    v=next;
    t=translate;
    const fresh=!find('.home .room');
    if(fresh) {
      screen.innerHTML=`<section class="home"><div class="room">
        <div class="stage"></div><div class="rim"></div><div class="seats"></div>
        <div class="gate"></div></div><div class="overlay" role="dialog" aria-modal="true"></div></section>`;
      find('.home').onclick=click;
      find('.home').addEventListener('focusin',e=>{
        const game=e.target.dataset.game;
        if(game && v.host && selected!==game) {
          selected=game;
          action('highlight',{game});
        }
      });
    }
    const readerScroll=readingPane()?.scrollTop;
    const scroll=find('.shelf')?.scrollLeft;
    const form=find('#settings');
    const fields=form?new FormData(form):draft;
    draft=null;
    if(fresh || (previous?.game!==v.game && v.host)) dialog=null;
    if(!canScan() && (dialog==='plain'||dialog==='enlarge')) dialog=null;
    const stage=find('.stage'),racing=v.game==='race';
    find('.home').classList.toggle('racing',racing);
    if(racing) {
      if(!raceLobby){
        if(v.host)restore='race-'+v.setup.focus;
        stage.innerHTML=header()+'<div class="race-lobby"></div>';
        raceLobby=controllers.race.lobby({root:find('.race-lobby'),action,button});
      }else find('.top').outerHTML=header();
      raceLobby.render(v,t);
    } else {
      closeRace();
      stage.innerHTML=header()+(v.game?lobby():shelf());
    }
    if(!v.host) {
      for(const b of screen.querySelectorAll('.stage button:not(.top nav button,.race-lobby button)')) b.disabled=true;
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
    gate.innerHTML=racing?'':canScan()?`<button class="steps" data-act="enlarge">
      <span class="aperture"></span><span class="plaque"><strong>${t('join')}</strong> · ${digits(v)} ↗</span></button>`:
      `<span class="plaque">${t('full')}</span>`;
    if(!racing)placePlayers(find('.seats'),v,previous,t,avatar);
    const panel=find('.overlay');
    panel.innerHTML=overlay();
    if(dialog==='roster') markSpeakers();
    const reader=readingPane();
    if(reader) reader.scrollTop=readerScroll??0;
    panel.hidden=!dialog;
    find('.room').inert=!!dialog;
    find('.room').hidden=dialog==='enlarge'||dialog==='plain'||dialog==='settings';
    if(dialog==='gear') panel.querySelector('header h2').after(speaker);
    panel.querySelector('.close')?.setAttribute('aria-label',t('close'));
    if(dialog==='gear'||dialog==='roster') {
      act(dialog).classList.add('open');
    }
    if(racing && !find('.expanded'))invitation.hide();
    else invitation.show(v,t,find('.expanded')||gate,find('.rim'));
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
    navigation(panel);
  }
  function back() {
    if(!dialog) return;
    restore={privacy:'privacy',plain:fromLarge?'plain':'gear',enlarge:'enlarge',gear:'gear',roster:'roster',settings:'settings'}[dialog];
    dialog=dialog==='privacy'?'gear':dialog==='plain'&&fromLarge?'enlarge':null;
    render(v,v,t);
  }
  function click(e) {
    if(e.target.classList.contains('overlay')) return back();
    const el=e.target.closest('button,a[data-act]');
    if(!el || el.disabled || (!el.dataset.act && !el.dataset.game)) return;
    if(el.dataset.game) return action('select',{game:el.dataset.game});
    const id=el.dataset.act;
    if(id==='privacy') e.preventDefault();
    if(id==='tvs') return;
    if(id==='cancel'||id==='back') return back();
    if(id.startsWith('lang-')) {
      if(v.locale!==id.slice(5)) action('language',{locale:id.slice(5)});
      return;
    }
    if(['other','reset','end'].includes(id)) {
      return nav.confirmAction(t({other:'confirmOther',reset:'confirmReset',end:'confirmEnd'}[id]),
        t('cancel'),t({other:'otherRoom',reset:'resetCode',end:'end'}[id]),()=>{
          if(id==='other') return joinOther();
          dialog=null;
          invitation.stop();
          find('.gate').replaceChildren();
          find('.overlay').replaceChildren();
          restore='gear';
          action(id);
        });
    }
    if(id==='more') return action('apply',{settings:{...v.settings,rounds:v.players.length}});
    if(!['plain','enlarge','roster','gear','settings','privacy'].includes(id)) return action(id);
    fromLarge=dialog==='enlarge';
    dialog=id;
    render(v,v,t);
  }
  return {render,
    identify(id) {
      if(!reduced()) find(`.seat[data-id="${id}"] .portrait`)?.animate(
        [{transform:'none'},{transform:'translateY(-22%)'},{transform:'none'}],{duration:540,easing:'ease-in-out'});
    },
    hide(){closeRace();dialog=null;invitation.hide()},
    offline() {
      invitation.hide();
      const form=find('#settings');
      if(form) draft=new FormData(form);
      find('.gate')?.replaceChildren();
      find('.overlay')?.replaceChildren();
    },
    clear(){closeRace();dialog=null;invitation.stop()}
  };
}
