import {liveSettings} from './settings.js';
import {mode,label,results} from './snout/ui.js';
import {phoneGame} from './snout/phone.js';
import {television} from './snout/tv.js';

export function lobby(v,t){
  const s=v.settings,{entries,failure}=v.setup;
  const active=entries.filter(e=>e.play),ready=active.filter(e=>e.ready).length;
  const option=(key,label,values,format)=>({key,id:'sc-'+key,value:s[key],label:t('snout.'+label),values,format,
    command:value=>({op:'settings',settings:{...s,[key]:value}})});
  const description=t(s.mode==='pack'?'snout.packRules':'snout.raceRules');
  const picks=['Kaziu','Dobi','Fredziu'].map(dog=>{
    const names=active.filter(e=>e.dog===dog).map(e=>e.name+(e.ready?' ✓':''));
    return `<div><b>${t('snout.dog'+dog)}</b><small>${names.join(' · ')}</small></div>`;
  });
  return {description:t(s.mode==='pack'?'snout.packIntro':'snout.versusIntro'),rules:[description,t('snout.rules'),t('snout.sameDog'),t('snout.tvLimit')].join(' '),
    mode:{...option('mode','mode',['pack','versus'],x=>mode({mode:x},t)),id:'sc-'},
    rows:[{...option('finds','findsPerDog',[1,2,3]),count:true,min:1,max:3},
      {...option('seconds','timer',[0,120,180,300],x=>x?t('snout.minutes',{count:x/60}):t('snout.off')),icon:'timer'},
      {key:'dogs',icon:'users',open:'seats',id:'sc-players',local:true,label:t('snout.dogs'),value:ready+' / '+active.length}],
    blocked:failure?t('snout.'+failure):v.rooms.some(r=>!r.online)?t('tvAway'):active.length<2?t('snout.needPlayers'):
      t('snout.readyCount',{current:ready,total:active.length}),
    art:'<img class="dogs" src="/snout/pack.png" alt=""><div class="dog-picks">'+picks.join('')+'</div>',
    goal:t('snout.houseSunpatch'),tip:t('snout.huntTip')};
}
export function seat(e,t){
  return {status:e.play?[t('snout.dog'+e.dog),t('snout.'+e.pane),t(e.ready?'snout.ready':'snout.notReady')].join(' · '):t('snout.spectator'),
    allowed:e.canPlay,label:t(e.play?'snout.spectate':'snout.play'),input:{op:'role',id:e.id,play:!e.play}};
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
