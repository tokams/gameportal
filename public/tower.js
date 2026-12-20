import {loadArt,worldArt,motionQuiet} from './tower/scene.js';
import {liveSettings} from './settings.js';
import {lobbyBack,startButton,resultActions,roster} from './ui.js';
import {drawHud,drawPhone,drawLobby,drawResults,labels} from './tower/hud.js';
import {PPU} from './tower/sprites.js';
import {TICK_HZ} from './tower/geometry.js';

export const presentation={layout:'building',invitation:'plain'};
export function summary(v,t){
  const {tr,units}=labels(t,v.locale);
  const {mode,variant,rounds,limit}=v.settings;
  return '<p>'+tr(variant)+' · '+tr(mode)+' · '+tr('rounds')+' '+rounds+
    (limit?' · '+units(limit):'')+'</p><p>'+tr('rules')+'</p>';
}

function stage(root,phone,t,paint){
  const canvas=document.createElement('canvas');
  canvas.width=phone?432:1920;
  canvas.height=phone?888:1080;
  const context=canvas.getContext('2d',{alpha:false});
  context.scale(phone?3:4,phone?3:4);
  const status=document.createElement('span');
  status.setAttribute('role','status');
  status.textContent=t('tower.loading');
  root.replaceChildren(canvas,status);
  let stopped=false,frame;
  function draw(at){
    if(stopped)return;
    paint(context,at);
    frame=requestAnimationFrame(draw);
  }
  loadArt().then(()=>{
    status.remove();
    draw(performance.now());
  },error=>{
    console.error('Tower art unavailable',error);
    status.textContent=t('tower.failed');
  });
  return ()=>{stopped=true;cancelAnimationFrame(frame);};
}

export function settings(v,t){
  const {tr,units}=labels(t,v.locale),s=v.settings;
  const step=(key,format,values)=>({type:'step',key,label:tr(key),id:'tower-'+key,value:s[key],values,format,
    disabled:dir=>!values&&!v.setup[key+(dir>0?'Plus':'Minus')],
    command:(value,step)=>values?{op:key,value}:{op:key,step}});
  return [
    {type:'segments',key:'variant',id:'tower-',value:s.variant,label:tr('title'),format:tr,
      values:['classic','breakaway'],command:value=>({op:'variant',value})},
    step('mode',tr,['identical','mixed']),step('rounds'),step('limit',x=>x?units(x):tr('off'))
  ];
}

export function lobby({root,action,avatar}){
  let v,copy,stop,origin;
  function paint(c,at){
    if(!root.getClientRects().length)return;
    worldArt(c,{...v,time:motionQuiet.matches?0:(at-origin)/1000});
    drawLobby(c,v,copy);
  }
  return {
    render(view,t){
      v=view;
      copy=labels(t,v.locale);
      if(!stop){
        origin=performance.now();
        stop=stage(root,false,t,paint);
        root.insertAdjacentHTML('beforeend','<div class="tower-controls"></div>');
      }
      const {tr}=copy;
      root.querySelector('canvas').setAttribute('aria-label',tr('title')+' · '+tr('rules'));
      const area=root.querySelector('.tower-controls');
      const people=roster(v,t,avatar,(p,art)=>'<span data-player="'+p.id+'" title="'+p.name+'" class="'+(p.online?'':'away')+'">'+art+'</span>');
      const waiting=t(v.players.length<2?(v.players.length?'oneMore':'waiting'):'away');
      area.innerHTML=(v.host?lobbyBack(t,'tower-games'):'')+
        '<div class="tower-options gp-panel"><div class="tower-members">'+t('players')+'<div>'+people+'</div><b>'+v.players.length+' / '+v.capacity+'</b></div>'+
        '<div class="tower-fields"></div><small>'+tr(v.settings.limit?'averageRule':'totalRule')+'</small></div>'+
        startButton(v,t,v.canStart||!v.host?t('start'):waiting,'tower-start');
      liveSettings(area.querySelector('.tower-fields'),v.host,settings(v,t),action);
    },
    identify(id){
      const el=root.querySelector('[data-player="'+id+'"]');
      if(el&&!motionQuiet.matches)el.animate([{transform:'translateY(-35%)'},{transform:'none'}],600);
    },
    initial:view=>view.canStart?'[data-act=start]':'#tower-'+view.settings.variant,
    rows:group=>['#tower-games','.gp-segments button','#tower-modeMinus,#tower-modePlus,.steps',
      '#tower-roundsMinus,#tower-roundsPlus','#tower-limitMinus,#tower-limitPlus','#tower-start'].map(group),
    destroy(){stop?.();}
  };
}

// Interpolate only consecutive samples of the same rigid body. A fracture replaces
// its geometry at the authoritative impact tick, never stretching the old frame.
function interpolate(previous,current,tick){
  if(!previous || tick>=current.tick || previous.tick===current.tick)return current.poses;
  const f=Math.max(0,(tick-previous.tick)/(current.tick-previous.tick));
  return current.poses.map((b,i)=>{
    const a=previous.poses[i];
    if(!a || a.id!==b.id || a.width!==b.width)return b;
    const angle=b.angle-a.angle;
    return {...b,x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),
      angle:a.angle+f*Math.atan2(Math.sin(angle),Math.cos(angle))};
  });
}

function sounds(enabled){
  const clips=new Map();
  function play(name){
    if(!enabled() || document.hidden)return;
    if(!clips.has(name))clips.set(name,new Audio('/tower/'+name+'.wav'));
    const clip=clips.get(name);
    clip.volume=.45;
    clip.currentTime=0;
    clip.play().catch(error=>{
      if(error.name!=='AbortError')console.warn('Tower sound unavailable',error);
    });
  }
  return {
    transition(old,v){
      if(!old || old.turnId!==v.turnId || old.paused || v.paused)return;
      if(old.phase==='aim' && v.phase==='fall')play('release');
      if(!old.contact && v.contact)play(v.fracture?'crack':'land');
      if(old.phase!=='feedback' && v.phase==='feedback'){
        const {kind,points}=v.result;
        play(kind==='placement'?points===100?'perfect':'placed':kind==='collapse'?'collapse':'miss');
      }
    },
    stop(){for(const clip of clips.values())clip.pause();},
    update(){if(!enabled() || document.hidden)this.stop();}
  };
}

export function mount({screen,phone,t,action,send,resync,effectsEnabled}){
  const root=document.createElement('div');
  root.className=phone?'tower-phone':'tower-tv';
  screen.replaceChildren(root);
  const audio=phone?null:sounds(effectsEnabled);
  const copy=labels(t,document.documentElement.lang);
  let v,received,previous,latest,held=true,waiting=false,pressed,timer;
  let dirty=false,lastPaint=0;
  const stop=stage(root,phone,t,paint);
  const canvas=root.querySelector('canvas');
  const drop=document.createElement('button');
  const status=document.createElement('span');
  status.className='tower-status';
  status.setAttribute('role','status');
  root.append(status);
  function describe(message){
    if(status.textContent!==message)status.textContent=message;
  }
  function clock(at){
    return v.time+(v.paused?0:Math.max(0,at-received)+v.latency);
  }
  function canDrop(at){
    return !held && v.actionable && pressed!==v.turnId && clock(at)<v.deadline;
  }
  function release(){
    if(!canDrop(performance.now()))return;
    dirty=true;
    pressed=v.turnId;
    drop.disabled=true;
    send({op:'drop',turnId:v.turnId,inputId:crypto.randomUUID()});
    timer=setTimeout(resync,1200);
  }
  if(phone){
    drop.disabled=true;
    drop.type='button';
    drop.id='tower-drop';
    drop.setAttribute('aria-label',copy.tr('drop'));
    drop.onpointerdown=e=>{
      if(e.button!==0 || !e.isPrimary)return;
      e.preventDefault();
      release();
    };
    drop.onkeydown=e=>{if(e.repeat)e.preventDefault();};
    drop.onclick=e=>{if(e.detail===0)release();};
    root.append(drop);
  }
  function paint(c,at){
    if(!v || held)return;
    if(!dirty && (v.paused || (phone && (!v.actionable || drop.disabled || at-lastPaint<30))))return;
    lastPaint=at;
    dirty=false;
    const now=clock(at);
    const duration=(v.deadline-v.startsAt)/1000;
    const aim=Math.max(0,Math.min(duration,((v.releasedAt||now)-v.startsAt)/1000));
    const s={...v,time:now/1000,aim,duration,remaining:duration-aim};
    if(phone){
      const ready=canDrop(at);
      drop.disabled=!ready;
      describe(drawPhone(c,s,copy,ready));
      return;
    }
    audio.update();
    s.turnT=Math.max(0,(now-(v.phase==='feedback'?v.feedbackAt:v.phase==='fall'?v.releasedAt:v.startsAt-3000))/1000);
    const progress=Math.max(0,Math.min(1,(s.turnT-.6)/.6));
    const u=v.phase!=='feedback'?0:motionQuiet.matches?1:progress*progress*(3-2*progress);
    s.cam={x:240-PPU*(v.target.x+(v.roof.x-v.target.x)*u),y:174+PPU*(v.target.y+(v.roof.y-v.target.y)*u)};
    // Present motion one 50 ms sample behind the stream, snapping on reliable transitions.
    const tick=Math.min(latest.tick,Math.max(0,(now-v.releasedAt-50)*TICK_HZ/1000));
    s.frames=interpolate(previous,latest,tick);
    if(v.fracture){
      const age=v.phase==='feedback'?v.tick/TICK_HZ+s.turnT:tick/TICK_HZ;
      s.crackAge=Math.max(0,age-v.fracture.tick/TICK_HZ);
    }
    worldArt(c,s);
    if(v.phase==='scores')drawResults(c,s,copy);
    else drawHud(c,s,copy);
  }
  function pause(){
    held=true;
    clearTimeout(timer);
    drop.disabled=true;
    audio?.stop();
  }
  return {
    render(view){
      if(!held && !waiting)audio?.transition(v,view);
      clearTimeout(timer);
      if(view.turnId!==v?.turnId || view.actionable)pressed=undefined;
      v=view;
      held=waiting=false;
      dirty=true;
      received=performance.now();
      previous=null;
      latest=v;
      root.dataset.phase=v.phase;
      root.dataset.paused=String(v.paused);
      if(phone)return;
      const builder=v.rows.find(r=>r.slot===v.p);
      const scores=v.phase==='scores';
      root.classList.toggle('scores',scores);
      describe(scores?copy.tr('results'):copy.tr('now',{name:builder.name}));
      canvas.setAttribute('aria-label',v.rows.map(r=>r.name+' '+copy.score(r,v.settings.limit)).join(', '));
      if(scores){
        root.querySelector('.gp-results')?.remove();
        root.insertAdjacentHTML('beforeend',resultActions(v,t,{label:copy.tr('replay'),prefix:'tower-'}));
      }
    },
    event(frame){
      if(phone || held || waiting || frame.type!=='towerFrame' || v.phase!=='fall' ||
        frame.turnId!==v.turnId || frame.sequence<=latest.sequence)return;
      if(frame.sequence!==latest.sequence+1){
        waiting=true;
        resync();
        return;
      }
      previous=latest;
      latest=frame;
    },
    scoreNavigation:()=>({initial:v.host?v.canStart?'[data-act=start]':'[data-act=lobby]':'[data-act=tvs]'}),
    pause,offline:pause,
    destroy(){pause();stop();}
  };
}
