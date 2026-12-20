import {mode,label,results} from './snout/ui.js';
import {phoneGame} from './snout/phone.js';
import {television} from './snout/tv.js';

export function lobby({root,action,button}){
  const configure=input=>action('configure',{input});
  return {
    render(v,t){
      const s=v.settings,{entries,failure}=v.setup;
      const active=entries.filter(e=>e.play);
      const controls=[
        ['mode',mode(s,t),['pack','versus'],'mode'],
        ['finds',s.finds,[1,2,3],'findsPerDog'],
        ['seconds',s.seconds?t('snout.minutes',{count:s.seconds/60}):t('snout.off'),[0,120,180,300],'timer']
      ];
      root.innerHTML=`<article>
        <small>${t('snout.houseSunpatch')}</small><h1>${t('snout.title')}</h1>
        <img src="/snout.png" alt="">
        <p>${t('snout.rules')}</p><b>${t('snout.tvLimit')}</b>
      </article><div class="sc-settings">
        ${controls.map(([key,value,,title])=>`<button id="sc-${key}"><span>${t('snout.'+title)}</span>
          <strong>‹  ${value}  ›</strong></button>`).join('')}
        <p>${t(s.mode==='pack'?'snout.packRules':'snout.raceRules')}</p>
        <div class="sc-pack">${entries.map(e=>`<button id="sc-p${e.slot}" ${e.canPlay?'':'disabled'}>
          ${label(e,t)}<small>${t('snout.screen',{number:e.room})} · ${t('snout.'+e.pane)}</small>
          <b>${e.play?t('snout.dog'+e.dog):t('snout.spectator')} ${e.ready?'✓':''}</b></button>`).join('')}</div>
        <p class="sc-alert">${failure?t('snout.'+failure):active.length<2?t('snout.needPlayers'):
          t('snout.readyCount',{current:active.filter(e=>e.ready).length,total:active.length})}</p>
      </div><footer>${button('games','‹ '+t('games'))}${button('start',t('snout.start')+' ▸','primary',!v.canStart)}</footer>`;
      for(const [key,,values] of controls){
        const el=root.querySelector('#sc-'+key);
        function step(dir){
          const n=(values.indexOf(s[key])+dir+values.length)%values.length;
          configure({op:'settings',settings:{...s,[key]:values[n]}});
        }
        el.onclick=e=>step(e.detail&&e.clientX<el.getBoundingClientRect().left+el.clientWidth/2?-1:1);
        el.onkeydown=e=>{
          if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
        };
      }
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
        ${e.play?`<div class="sc-choose">${['Kaziu','Dobi','Fredziu'].map(id=>`<button data-dog="${id}" aria-pressed="${id===e.dog}">
          <img src="/snout/${id}.png" alt="">${t('snout.dog'+id)}</button>`).join('')}</div>
          <p>${t(e.ready?'snout.waitingHost':'snout.sameDog')}</p>
          <button id="sc-ready" class="primary">${t(e.ready?'snout.cancelReady':'snout.ready')}</button>`:
          `<p>${t(e.canPlay?'snout.joinNext':'snout.noSpace')}</p>`}
        <nav><button id="sc-role" ${e.canPlay?'':'disabled'}>${t(e.play?'snout.spectate':'snout.play')}</button>
          <button id="sc-leave">${t('snout.leave')}</button></nav>
        <p>${t('snout.controls')}</p>
      </section>`;
      for(const b of screen.querySelectorAll('[data-dog]'))b.onclick=()=>configure({op:'dog',id:b.dataset.dog});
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
