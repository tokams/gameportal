import {liveSettings} from './settings.js';
import {startButton,lobbyBack} from './ui.js';
import {mode,label,results} from './snout/ui.js';
import {phoneGame} from './snout/phone.js';
import {television} from './snout/tv.js';

export const presentation={invitation:'plain'};
export function settings(v,t){
  const s=v.settings;
  const option=(key,label,values,format)=>({key,id:'sc-'+key,type:'cycle',value:s[key],label:t('snout.'+label),values,format,
    command:value=>({op:'settings',settings:{...s,[key]:value}})});
  return [option('mode','mode',['pack','versus'],x=>mode({mode:x},t)),
    option('finds','findsPerDog',[1,2,3]),
    option('seconds','timer',[0,120,180,300],x=>x?t('snout.minutes',{count:x/60}):t('snout.off'))];
}

export function lobby({root,action}){
  const configure=input=>action('configure',{input});
  return {
    render(v,t){
      const s=v.settings,{entries,failure}=v.setup;
      const active=entries.filter(e=>e.play);
      root.innerHTML=`<article>
        <small>${t('snout.houseSunpatch')}</small><h1>${t('snout.title')}</h1>
        <img src="/snout.png" alt="">
        <p>${t('snout.rules')}</p><b>${t('snout.tvLimit')}</b>
      </article><div class="sc-settings gp-panel"><div class="sc-fields"></div>
        <p>${t(s.mode==='pack'?'snout.packRules':'snout.raceRules')}</p>
        <div class="sc-pack scroll">${entries.map(e=>`<button id="sc-p${e.slot}" ${e.canPlay?'':'disabled'}>
          ${label(e,t)}<small>${t('snout.screen',{number:e.room})} · ${t('snout.'+e.pane)}</small>
          <b>${e.play?t('snout.dog'+e.dog):t('snout.spectator')} ${e.ready?'✓':''}</b></button>`).join('')}</div>
        <p class="sc-alert">${failure?t('snout.'+failure):active.length<2?t('snout.needPlayers'):
          t('snout.readyCount',{current:active.filter(e=>e.ready).length,total:active.length})}</p>
      </div><footer>${lobbyBack(t)}${startButton(v,t,t('snout.start')+' ▸')}</footer>`;
      liveSettings(root.querySelector('.sc-fields'),v.host,settings(v,t),action);
      for(const e of entries)root.querySelector('#sc-p'+e.slot).onclick=()=>configure({op:'role',play:!e.play,id:e.id});
    },
    initial:v=>v.canStart?'[data-act=start]':'#sc-mode',
    rows:group=>['#sc-mode','#sc-finds','#sc-seconds','.steps',...Array.from({length:4},(_,i)=>
      '.sc-pack button:nth-child('+(2*i+1)+'),.sc-pack button:nth-child('+(2*i+2)+')'),'footer button'].map(group),
    destroy(){root.replaceChildren();}
  };
}

export function phoneSetup({screen,action}){
  const configure=input=>action('configure',{input});
  return {
    render(v,t){
      const e=v.setup.entries.find(p=>p.id===v.self);
      if(!e)return;
      screen.innerHTML=`<section class="sc-select scroll">
        <header>${label(e,t)} · ${t('snout.screen',{number:e.room})} · ${t('snout.'+e.pane)}</header>
        <h1>${t(e.play?'snout.chooseDog':'snout.spectator')}</h1>
        ${e.play?`<div class="sc-choose"></div>
          <p>${t(e.ready?'snout.waitingHost':'snout.sameDog')}</p>
          <button id="sc-ready" class="primary">${t(e.ready?'snout.cancelReady':'snout.ready')}</button>`:
          `<p>${t(e.canPlay?'snout.joinNext':'snout.noSpace')}</p>`}
        <nav><button id="sc-role" ${e.canPlay?'':'disabled'}>${t(e.play?'snout.spectate':'snout.play')}</button>
          <button id="sc-leave">${t('snout.leave')}</button></nav>
        <p>${t('snout.controls')}</p>
      </section>`;
      if(e.play)liveSettings(screen.querySelector('.sc-choose'),true,[{
        key:'dog',id:'sc-dog-',label:t('snout.chooseDog'),type:'segments',values:['Kaziu','Dobi','Fredziu'],value:e.dog,
        format:id=>'<img src="/snout/'+id+'.png" alt="">'+t('snout.dog'+id),command:id=>({op:'dog',id})
      }],action);
      if(e.play)screen.querySelector('#sc-ready').onclick=()=>configure({op:'ready',value:!e.ready});
      screen.querySelector('#sc-role').onclick=()=>configure({op:'role',play:!e.play});
      screen.querySelector('#sc-leave').onclick=()=>action('leave');
    },
    destroy(){screen.replaceChildren();}
  };
}

export function mount(ctx){
  const game=ctx.phone?phoneGame(ctx):television(ctx);
  return {...game,render(v){
    if(v.phase==='scores'){game.destroy();return results(ctx,v);}
    game.render(v);
  }};
}
