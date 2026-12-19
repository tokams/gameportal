import {capturePointer} from '../pointer.js';
import {kartColors} from './art.js';
import {bodyNames,tyreNames} from './equipment.js';
import {portrait} from './portrait.js';

export const colours=['yellow','purple','red','blue','green','orange','pink','cyan'];
const palette=colours.map((_,i)=>i);
const options={body:bodyNames,tyre:tyreNames,paint:palette,helmet:palette,suit:palette,scarf:palette,
  auto:[true,false],leftHanded:[false,true]};
const labels={tyre:'tires',auto:'autoGas',leftHanded:'hand'};
const storage='gameportal.race.build.v1';
function valid(build){
  return build && Object.keys(build).length===Object.keys(options).length &&
    Object.entries(options).every(([key,list])=>list.includes(build[key]));
}

export function garage({screen,action}) {
  const send=input=>action('configure',{input});
  screen.innerHTML=`<div class="garage"><header></header><div class="garage-preview"><canvas width="240" height="154"></canvas></div>
    <div class="garage-stats"></div><div class="garage-list scroll"></div><footer></footer></div>`;
  const root=screen.querySelector('.garage'),find=s=>root.querySelector(s);
  let frame,paint,last=0,initial=true,previous,warning=false,me,t;
  function rotate(time){
    if(time-last>50 && paint){last=time;paint(.65+time/2600);}
    frame=requestAnimationFrame(rotate);
  }
  frame=requestAnimationFrame(rotate);
  root.onclick=e=>{
    const button=e.target.closest('button');
    if(!button || button.disabled)return;
    const key=button.dataset.field;
    if(key){
      const list=options[key],dir=e.target.closest('.minus')?-1:1;
      const index=(list.indexOf(me.build[key])+list.length+dir)%list.length;
      send({op:'equip',build:{...me.build,[key]:list[index]}});
    }else if(button.id==='race-ready')send({op:'ready'});
    else if(button.id==='race-seat')send({op:'role',id:me.id});
    else if(button.id==='race-leave' && confirm(t('confirmLeave')))action('leave');
  };
  function render(v,translate){
    t=translate;
    const r=k=>t('race.'+k);
    me=v.setup.entries.find(e=>e.id===v.self);
    const b=me.build,serialized=JSON.stringify(b);
    if(initial){
      initial=false;
      try{
        const saved=JSON.parse(localStorage.getItem(storage));
        if(saved && !valid(saved))throw Error('Invalid garage settings');
        if(!saved)localStorage.setItem(storage,serialized);
        if(saved && !me.ready && serialized!==JSON.stringify(saved))send({op:'equip',build:saved});
      }catch(error){console.warn(error);warning=true;}
    }
    if(previous!==serialized){
      if(previous!==undefined)try{localStorage.setItem(storage,serialized);}
      catch(error){console.warn(error);warning=true;}
      previous=serialized;
      paint=portrait(find('canvas'),b);
      paint(.65);
    }
    find('header').innerHTML=`<strong>${me.name}</strong><b>${r('garage')}</b><button id="race-leave">${t('leave')}</button>`;
    find('.garage-stats').innerHTML=Object.entries(me.stats).map(([key,n])=>
      `<span>${r(key)}<strong>${n}${key==='speed'?' km/h':'/100'}</strong></span>`).join('');
    const list=find('.garage-list'),scroll=list.scrollTop;
    list.innerHTML=Object.entries(options).map(([key,choices])=>{
      const value=b[key];
      const name=choices===palette?`<i></i>${r(colours[value])}`:r(typeof value==='boolean'?value?'on':'off':value);
      return `<button data-field="${key}"><span class="minus">‹</span><span>${r(labels[key]??key)}</span>
        <strong>${name}</strong><span>›</span></button>`;
    }).join('')+`<button id="race-seat" ${me.canDrive?'':'disabled'}>${r(me.driver?'watchOnly':me.canDrive?'takeSeat':'outOfSeats')}</button>`;
    for(const dot of list.querySelectorAll('i'))dot.style.backgroundColor=kartColors[b[dot.closest('button').dataset.field]];
    list.scrollTop=scroll;
    find('footer').innerHTML=`${warning?'<small>'+r('saveError')+'</small>':''}
      <small>${r(v.setup.settings.track||'roam')} · ${r(v.setup.settings.time)}</small>
      <button id="race-ready" class="${!me.ready?'primary':''}" ${me.driver?'':'disabled'}>
        ${!me.driver?r('spectator'):me.ready?'✓ '+r('ready')+' · '+r('regain'):r('ready')}</button>`;
  }
  return {render,destroy(){cancelAnimationFrame(frame);}};
}

export function controller({screen,t,send}){
  const r=k=>t('race.'+k);
  let bindings=[],timer,layout;
  function stop(){
    clearInterval(timer);
    for(const b of bindings)b.destroy();
    bindings=[];
    layout=null;
  }
  function driving(row){
    screen.innerHTML=`<div class="wheel ${row.build.leftHanded?'left-hand':''}">
      <header><strong>${row.name}</strong><b></b></header>
      <div class="wheel-controls"><div id="steer"><span>‹</span><strong>●</strong><span>›</span></div>
      <div class="pedals"><button id="gas">${r(row.build.auto?'autoGas':'accelerate')}</button>
      <button id="brake">${r('brakePedal')}</button></div></div>
      <footer><small>${r('tapBrake')}</small><button id="recover">${r('recover')}</button></footer></div>`;
    const find=s=>screen.querySelector(s);
    find('#recover').onclick=()=>send({op:'recover'});
    const input={op:'input',steer:0,gas:false,brake:false};
    const write=()=>send({...input,live:!document.hidden});
    const pad=find('#steer');
    let pending=false;
    function steer(e){
      const bounds=pad.getBoundingClientRect();
      input.steer=Math.max(-1,Math.min(1,((e.clientX-bounds.left)/bounds.width-.5)*2.5));
      pad.querySelector('strong').style.left=(50+input.steer*37)+'%';
      pending=true;
    }
    bindings.push(capturePointer(pad,{start(e){steer(e);write();},move:steer,release(){
      input.steer=0;pad.querySelector('strong').style.left='50%';write();
    }}));
    for(const key of ['gas','brake']){
      const el=find('#'+key);
      function set(down){el.classList.toggle('pressed',down);input[key]=down;write();}
      bindings.push(capturePointer(el,{start:()=>set(true),move(){},release:()=>set(false)}));
    }
    let pulse=0;
    timer=setInterval(()=>{if(pending || ++pulse>=5){pending=false;pulse=0;write();}},40);
    write();
  }
  function render(v){
    const index=v.grid.findIndex(e=>e.id===v.self),row=v.grid[index],scores=v.phase==='scores';
    const next=scores?'scores':v.driving?'drive':'watch';
    if(next!==layout){
      stop();
      layout=next;
      if(v.driving)driving(row);
    }
    if(v.driving){
      screen.querySelector('header b').textContent=r(v.phase==='loading'?'waitLoad':v.phase==='countdown'?'ready':'listenOnly');
      return;
    }
    const target=v.follow[v.self],watch=v.grid[!v.finished.includes(target) && target!==undefined?target:
      v.grid.findIndex((_,i)=>!v.finished.includes(i))];
    const result=v.rows?.[index];
    screen.innerHTML=`<div class="race-watch center">
      <b>${r(scores?'results':'spectator')}</b>${result?.time?`<h1>#${result.rank} · ${result.time.toFixed(2)} s</h1>`:''}
      ${scores?'<p>'+t('waitStart')+'</p>':`<h2>${r('watch')} · ${watch?.name??''}</h2>
      <nav><button>‹</button><button>›</button></nav>`}</div>`;
    screen.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>send({op:'follow',dir:i?1:-1}));
  }
  return {render,pause:stop,offline:stop,destroy:stop};
}
