import {renderCountdown} from '../ui.js';
import {palette,label,clock,mode,card,hint,room} from './ui.js';

function cue(audio,key){
  const tones={sniff:[690,950,.14],grab:[830,1550,.23],knock:[255,90,.09],land:[150,55,.12],bark:[315,140,.18]};
  if(!tones[key])return;
  const [from,to,duration]=tones[key];
  for(const offset of key==='sniff'?[0,.18]:[0]){
    const oscillator=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+offset;
    oscillator.type=key==='bark'?'sawtooth':'triangle';
    oscillator.frequency.value=from;oscillator.frequency.exponentialRampToValueAtTime(to,start+duration);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(.065,start+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);oscillator.stop(start+duration);
  }
}
export function television({screen,t,displaySend,effectsEnabled}){
  let v,scene,loading=false,closed=false,previous,frame,received=0,panes=[],raf,ack=false,paused=false;
  let audio,latest=0,lastImpact=-Infinity,countdown=0,hud='';
  const el=s=>screen.querySelector(s);
  screen.innerHTML=`<div class="sc-tv"><header><span></span><time></time><b></b><button hidden></button></header>
    <div class="sc-stage"><canvas></canvas><div class="sc-panes"></div><div class="sc-banner"></div></div></div>`;
  const canvas=el('canvas'),banner=el('.sc-banner');
  function fail(error){
    if(closed)return;
    console.error('Snout Scouts scene failed',error);
    displaySend({op:'failed'});
    stop();
  }
  function stop(){
    if(closed)return;
    closed=true;cancelAnimationFrame(raf);scene?.dispose();audio?.close();
  }
  function receive(next){
    if(!next||frame&&next.tick<=frame.tick)return;
    previous=frame;frame=next;received=performance.now();
    for(const e of frame.events){
      if(e.id<=latest)continue;
      latest=e.id;
      if(!panes.includes(e.dog)&&e.key!=='bark')continue;
      if(e.key==='land'||e.key==='knock'){
        if(e.tick-lastImpact<10)continue;
        lastImpact=e.tick;
      }
      if(effectsEnabled()&&window.AudioContext){
        audio??=new AudioContext();
        cue(audio,e.key);
      }
    }
    const s=v.settings,team=t('snout.teamProgress',{current:frame.claimed.length,total:v.grid.length*s.finds});
    el('time').textContent=clock(s.seconds?Math.max(0,s.seconds*60-frame.tick+59):frame.tick);
    el('header b').textContent=s.mode==='pack'?team:'';
    const marker=frame.dogs.findIndex(d=>d.card.mark);
    const bark=marker>=0?t('snout.barkRoom',{name:v.grid[marker].name,room:room(frame.dogs[marker].card.mark.room,t)}):'';
    const html=panes.map(index=>{
      const c=frame.dogs[index].card;
      return `<div class="sc-pane"><div class="sc-card"><div>${label(v.grid[index],t)}</div>
        <div>${card(c,s,t)}</div></div>
        <i class="sc-aim ${c.grab?'eligible':''}"></i>
        <div class="sc-clue">${hint(c,t)||bark||(!c.item?team:'')}</div></div>`;
    }).join('')+(panes.length===3?`<section class="sc-spare"><b>${s.mode==='pack'?team:mode(s,t)}</b>
      ${panes.map(i=>`<div>${label(v.grid[i],t)} ${card(frame.dogs[i].card,s,t)}</div>`).join('')}</section>`:'');
    if(html!==hud){
      hud=html;el('.sc-panes').innerHTML=html;
      el('.sc-panes').dataset.count=panes.length;
    }
  }
  function draw(at){
    if(closed)return;
    try{
      if(!paused&&scene&&frame&&canvas.clientWidth){
        scene.draw(previous,frame,panes,at,received,v.phase==='hunt');
        if(!ack){displaySend({op:'loaded',revision:scene.revision});ack=true;}
      }
      if(v.phase==='countdown')renderCountdown(banner,countdown-at,t('snout.go'));
      raf=requestAnimationFrame(draw);
    }catch(error){fail(error);}
  }
  return {
    render(view){
      v=view;paused=false;
      panes=v.grid.flatMap((e,i)=>e.room===v.localRoom?[i]:[]);
      const follow=el('header button');
      follow.hidden=!!panes.length;
      if(!panes.length){
        const index=v.follow[v.localRoom]??0;
        panes=[index];
        follow.textContent=t('snout.spectating',{name:v.grid[index].name})+' ›';
        follow.onclick=()=>displaySend({op:'follow',dir:1});
        if(frame){previous=frame;frame=undefined;}
      }
      el('header span').textContent=mode(v.settings,t)+' · '+t('snout.screen',{number:v.localRoom});
      countdown=performance.now()+v.countdown;
      banner.hidden=v.phase==='hunt';
      banner.classList.toggle('gp-countdown',v.phase==='countdown');
      if(v.phase==='countdown')renderCountdown(banner,v.countdown,t('snout.go'));
      else if(!banner.hidden)banner.textContent=t('snout.'+v.phase);
      receive(v.frame);
      if(v.frame&&!loading){
        loading=true;
        import('./scene.js').then(module=>module.scene(canvas,view,palette,fail)).then(result=>{
          if(closed){result.dispose();return;}
          scene=result;draw(performance.now());
        }).catch(fail);
      }
    },
    event(data){if(data.type==='snoutFrame')receive(data.frame);},
    offline(){ack=false;paused=true;},
    pause(){paused=true;},
    destroy:stop
  };
}
