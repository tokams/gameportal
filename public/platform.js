import {button,dialog,feedback,confirmOnPhone} from './ui.js';
import { navigation } from './navigation.js';
import { televisions, tvControls } from './televisions.js';
import { matchPlayers, playerControls } from './match-players.js';
import { voice } from './voice.js';
import { display } from './display.js';
import { translator } from './i18n.js';
import { session } from './session.js';

const screen=document.querySelector('#screen');
const connection=document.querySelector('#connection');
const notice=document.querySelector('#notice');
const phone=location.pathname==='/join';
const stored=JSON.parse(sessionStorage.getItem(phone?'gameportal.controller':'gameportal.display'));
const preferred=localStorage.getItem('gameportal.locale') || (navigator.language.startsWith('pl')?'pl':'en');
const brand='<img class="brand" width="502" height="84" src="/wordmark.png" alt="Gameportal">';
let layoutWidth;
function viewport() {
  // A phone keyboard changes the visible height without changing orientation.
  if(phone && layoutWidth!==innerWidth) {
    layoutWidth=innerWidth;
    document.body.style.setProperty('--landscape',Math.max(innerHeight,innerWidth*1.65)+'px');
  }
  const v=window.visualViewport;
  screen.style.height=(v?.height ?? innerHeight)+'px';
  screen.style.top=(v?.offsetTop ?? 0)+'px';
  if(phone) {
    const height=v?.height??innerHeight;
    document.body.classList.toggle('short-phone',height<=430);
    document.body.style.setProperty('--keyboard',Math.max(0,innerHeight-height-(v?.offsetTop??0))+'px');
  }
}
window.visualViewport?.addEventListener('resize',viewport);
window.visualViewport?.addEventListener('scroll',viewport);
window.addEventListener('resize',viewport);
viewport();
document.addEventListener('touchmove',event=>{
  if(event.cancelable && !event.target.closest('input,.shelf,.scroll,.mask,.guess')) event.preventDefault();
},{passive:false});

export async function mount(controllers,bundle,invitation,lazy={}) {
  let t,view,leaving=false;
  let activeGame,phoneSetup,pending;
  const loading=new Set();
  function receive(v) {
    pending=v;
    const {game}=v;
    if(!game || controllers[game])return render(v);
    if(loading.has(game))return;
    loading.add(game);
    screen.inert=true;
    lazy[game]().then(module=>{
      controllers[game]=module;
      if(pending?.game===game)render(pending);
    }).catch(error=>{
      console.error('Game unavailable',game,error);
      if(pending?.game===game){
        screen.inert=false;
        const retry=document.querySelector('#retry')??document.createElement('button');
        retry.textContent=t('retry');
        retry.onclick=()=>location.reload();
        retry.hidden=false;
        screen.replaceChildren(retry);
      }
    }).finally(()=>loading.delete(game));
  }
  const nav=phone?null:navigation(screen,visible=>tv?.modal(visible));
  function confirmRemoval(room) {
    const count=view.players.filter(p=>p.room===room).length;
    nav.confirmAction(t('disconnectTV',{n:room,count}),t('cancel'),t(view.host?'removeTV':'leaveTV'),
      ()=>action('removeTV',{room,count}));
  }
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
    nav.refresh();
  }
  function language(lang) {
    document.documentElement.lang=lang;
    t=translator(bundle,lang);
    if(!phone || !view) connection.textContent=t('reconnect');
    if(speaker) {
      speaker.title=t('music');
      speaker.setAttribute('aria-label',t('music'));
    }
  }
  language(stored?.locale ?? preferred);
  const notify=feedback(notice);
  const message=key=>notify(key?t(key):'',key==='linkedTV'?2000:3000);
  function action(type,values={}) {
    const send=()=>transport.send({type,rev:view.rev,...values});
    if(phone&&type==='leave')return confirmOnPhone(screen,t('confirmLeave'),t('cancel'),t('leave'),send);
    send();
  }
  const transport=session({phone,locale:preferred,onView:receive,onEvent(data) {
    if(['voiceState','ice','answer'].includes(data.type)) return audio.event(data);
    if(data.type==='unavailable') language(data.locale);
    else if(data.type==='notice') {
      if(tvs?.notice(data.key)) return;
      if(['stale','error','rush.selection'].includes(data.key))tv?.reject();
      phoneUI?.unlock(data.key==='save');
      if(data.key!=='save') message(data.key);
    } else if(data.type==='identify') tv?.identify(data.id);
    else if(data.match===view?.match) activeGame?.event?.(data);
  },onLost() {
    nav?.suspend();
    audio.reset();
    activeGame?.offline?.();
    phoneUI?.unlock(false);
    tv?.offline();
    connection.hidden=false;
    screen.inert=true;
  },onEnd(reason) {
    nav?.suspend();
    audio.reset();
    stopMusic?.();
    tv?.clear();
    screen.onclick=null;
    if(leaving && reason==='ended') return location.replace('/join');
    phoneUI?.destroy();
    pending=view=null;
    phoneSetup?.destroy();phoneSetup=null;
    connection.hidden=true;
    connection.replaceChildren();
    screen.inert=false;
    activeGame?.destroy();
    activeGame=null;
    if(phone && (!reason || ['seatLost','badCode','throttle','fullCode','invalid'].includes(reason))) {
      return phoneUI.end(reason,t);
    }
    screen.innerHTML=`<section class="center">${brand}<h1>${t(reason||'ended')}</h1>
      <a class="join-link primary" href="${phone?'/join':'/'}">${t(phone?'otherRoom':'newHost')}</a></section>`;
    nav?.show({root:screen,name:'end',depth:0,initial:'.join-link'});
  }});
  function avatar(id) {
    return `<span class="portrait a${id}" role="img" aria-label="${t('avatar'+id)}"></span>`;
  }
  const shared={screen,brand,avatar,button,controllers,action,transport};
  const phoneUI=phone?(await import('./phone.js')).controller({...shared,language,translate:()=>t}):null;
  const tvs=phone?null:televisions({...shared,nav,confirmRemoval,t:(...args)=>t(...args)});
  const players=phone?null:matchPlayers({...shared,nav,t:(...args)=>t(...args),markSpeakers:()=>audio.markSpeakers()});
  const tv=phone?null:display({...shared,speaker,nav,invitation,message,joinOther() {
    leaving=true;
    action('end');
  }});
  function match(v,previous) {
    if(previous?.match!==v.match) {
      activeGame?.destroy();
      screen.innerHTML=`${phone?'':`<header class="matchbar"><nav></nav>${button('requestExit','×','danger')}</header>`}
        <div class="playfield"></div><section class="center decision" hidden></section>`;
      screen.querySelector('.playfield').addEventListener('click',event=>{
        const target=event.target.closest('.gp-results button[data-act]');
        if(target&&!target.disabled)action(target.dataset.act);
      });
      activeGame=controllers[v.game].mount({screen:screen.querySelector('.playfield'),t,button,avatar,action,phone,
        effectsEnabled:()=>speaker?.getAttribute('aria-pressed')==='true' && !audio.speaking(),
        resync:()=>action('sync'),
        displaySend:input=>transport.send({type:'displayGame',match:v.match,input}),
        send:input=>transport.send({type:'game',match:v.match,input})});
      if(speaker) screen.querySelector('.matchbar [data-act=requestExit]').before(speaker);
    }
    const decision=screen.querySelector('.decision');
    decision.hidden=v.phase!=='confirmExit';
    const exit=screen.querySelector('[data-act=requestExit]');
    if(exit) {
      exit.setAttribute('aria-label',t('exitGame'));
      exit.title=t('exitGame');
      const scores=v.phase==='scores';
      exit.parentElement.querySelector('nav').innerHTML=tvControls(v,t)+playerControls(v,t);
      exit.hidden=!v.host || scores || v.phase==='finale';
      exit.onclick=()=>action('requestExit');
      exit.parentElement.inert=!decision.hidden;
    }
    screen.querySelector('.playfield').hidden=!decision.hidden;
    if(decision.hidden) {
      decision.replaceChildren();
      activeGame.render(v);
      if(nav) {
        const scores=v.phase==='scores';
        const finale=v.phase==='finale';
        nav.show({root:screen,name:scores?'scores':finale?'finale':'match',depth:v.host?2:0,
          initial:!v.host?'[data-act=tvs]':scores?'.scores button':finale?'[data-act=skipFinale]':'[data-act=requestExit]',
          back:!v.host?null:finale?nav.refresh:()=>action(scores?'lobby':'requestExit'),
          ...(scores && activeGame.scoreNavigation?.(v))});
      }
      return;
    }
    activeGame.pause?.();
    if(!decision.childElementCount) {
      decision.setAttribute('role','dialog');
      decision.setAttribute('aria-modal','true');
      decision.innerHTML=dialog(t('paused'),'<h1 tabindex="0">'+t(v.host?'confirmExit':'watch')+'</h1>',
        v.host?button('cancelExit',t('keepPlaying'))+button('confirmExit',t('exitGame'),'danger'):'');
      for(const el of decision.querySelectorAll('button')) el.onclick=()=>action(el.dataset.act);
    }
    nav?.show({root:decision,name:'exit',modal:true,depth:v.host?3:0,
      initial:'[data-act=cancelExit]',back:v.host?()=>action('cancelExit'):null});
  }
  function render(v) {
    phoneUI?.destroy();
    const previous=view;
    connection.hidden=true;
    screen.inert=false;
    if(previous?.phase!==v.phase || previous?.game!==v.game) message();
    view=v;
    language(v.locale);
    audio.render(v);
    if(!phone && previous?.rooms?.length<v.rooms.length) message('linkedTV');
    if(phone) {
      const me=v.players?.find(p=>p.id===v.self);
      connection.innerHTML=`<section class="center">${me?avatar(me.avatar):''}<h1>${t('reconnect')}</h1>
        <p>${me?t('reserved'):''}</p>${button('retry',t('retryNow'),'primary')}</section>`;
      connection.querySelector('button').onclick=transport.retry;
    }
    if(speaker && !previous) startMusic().catch(error=>console.error('Music unavailable',error));
    if(!phone) localStorage.setItem('gameportal.locale',v.locale);
    if(previous?.game!==v.game){phoneSetup?.destroy();phoneSetup=null;}
    const setup=controllers[v.game]?.phoneSetup;
    if(phone && !v.match && setup && v.self){
      activeGame?.destroy();
      activeGame=null;
      screen.onclick=null;
      phoneSetup??=setup({screen,action});
      return phoneSetup.render(v,t);
    }
    phoneSetup?.destroy();phoneSetup=null;
    if(v.match) {
      screen.onclick=null;
      if(!previous?.match) tv?.hide();
      match(v,previous);
      players?.(v);
      return tvs?.update(v,previous);
    }
    activeGame?.destroy();
    activeGame=null;
    if(phone) phoneUI.render(v,t);
    else {
      tv.render(v,previous,t);
      players(v);
      tvs.update(v,previous);
    }
  }
  const audio=voice({phone,nav,screen,send:transport.send,t:(...args)=>t(...args)});
  transport.start();
}
