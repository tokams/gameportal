import {resultActions,pauseScreen} from './ui.js';
export function lobby(v,t){
  return {description:t('reactor.rules'),rules:t('reactor.rules')+' '+t('reactor.practice'),
    rows:[{key:'players',label:t('players'),icon:'users',fixed:true,value:t('exact',{count:v.capacity})},
      {key:'practice',label:t('reactor.practiceLabel'),icon:'rounds',fixed:true,value:1},
      {key:'timer',label:t('lobbyTimer'),icon:'timer',fixed:true,value:t('off')}],
    art:'<div class="machine"><img src="/machine.png" alt=""><i></i><i></i><i></i></div>',
    goal:t('reactor.machine'),tip:t('reactor.tip')};
}
export const summaryLine=(_,t)=>t('reactor.practice');
export const summary=(v,t)=>`<p class="summary">${summaryLine(v,t)}</p>`;

export function mount({screen,t,button,send}) {
  let sequence=0;
  function markup(v) {
    const host=v.role==='display';
    if(v.phase==='paused')return pauseScreen(t('paused'),t(v.displayOnline?'reactor.wait':'tvAway'));
    if(v.phase==='scores') return `<section class="center scores"><h1>${t('reactor.saved')}</h1>
      <b>${t('reactor.progress',{count:v.repairs})}</b>
      ${resultActions(v,t)||t('watch')}</section>`;
    if(host) return `<section class="machine center"><h2>${t('reactor.title')}</h2>
      <img src="/machine.png" width="620" height="312" alt="">
      <b>${t('reactor.progress',{count:v.repairs})}</b></section>`;
    const switcher=v.control==='chicken';
    const name=v.players.find(p=>p.id===v.self).name;
    return `<section class="repair center scroll"><strong>${name}</strong>
      <div><small>${t('reactor.read')}</small><h2>${v.checked?'✓ ':''}${t(switcher?'reactor.setBanana':'reactor.unplug')}</h2></div>
      <div><small>${t('reactor.control')}</small><h1>${t('reactor.'+v.control)}</h1>
      ${switcher?`<p>${t(v.locked?'reactor.off':'reactor.connected')}</p>`:
        `<nav>${button('minus','−','',v.locked||v.dial===0)}<output>${v.dial}</output>${button('plus','+','',v.locked||v.dial===9)}</nav>`}
      ${button(switcher?'disconnect':'set',v.locked?'✓':t(switcher?'reactor.disconnect':'reactor.set'),'primary',v.locked)}</div>
    </section>`;
  }
  screen.onclick=e=>{
    const type=e.target.closest('button')?.dataset.act;
    if(!type) return;
    if(type==='plus'||type==='minus') send({type:'turn',seq:++sequence,step:type==='plus'?1:-1});
    else if(type==='disconnect'||type==='set') send({type});
  };
  return {
    render(v) {
      sequence=Math.max(sequence,v.sequence??0);
      const focus=document.activeElement.dataset.act;
      screen.innerHTML=markup(v);
      if(v.role!=='display' && focus) screen.querySelector(`[data-act="${focus}"]:enabled`)?.focus({preventScroll:true});
    },
    destroy(){screen.onclick=null}
  };
}
