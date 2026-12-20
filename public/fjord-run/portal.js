import {liveSettings} from '../settings.js';
import {startButton,lobbyBack} from '../ui.js';
import {loadWorld} from './world.js';
import {islandRoad} from './navigation.js';
import {createScene} from './scene.js';
import {miniature} from './miniature.js';
import {portrait} from './portrait.js';
import {colours,controller} from './garage.js';
import {television} from './television.js';
export {garage as phoneSetup} from './garage.js';

const styles=document.createElement('link');
styles.rel='stylesheet';
styles.href=new URL('./portal.css',import.meta.url);
document.head.append(styles);
let island;
function world(id){
  if(island?.id!==id)island={id,promise:loadWorld(id).catch(error=>{island=null;throw error;})};
  return island.promise;
}
export function mount(options) {
  return options.phone?controller(options):television(options,world);
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function landscape(canvas,w,t){
  const road=islandRoad(w,w.routes[0]),scene=createScene(canvas,t,road);
  return {
    draw(seconds,time){
      const s=(seconds*11)%road.course.length;
      const p=road.course.line(50),pos={x:p.x+26*Math.sin(seconds*.06),z:p.z+25,y:p.y+12};
      const car=road.course.line(s);
      const views=[{fly:true,pos,heading:p.rot+.26*Math.sin(seconds*.08),pitch:-.13}];
      scene.render({time,width:384,height:216,panes:1,views,clock:seconds,measure(){},
        racers:[{pos:car,yaw:car.rot,id:0,slope:car.slope}]});
    },
    dispose:scene.dispose
  };
}
export const presentation={layout:'racing',invitation:'dock',guestControls:'#race-name,.race-dock [data-act=enlarge]'};
export function settings(v,t){
  const {settings,options}=v.setup;
  return Object.keys(options).map(key=>({key,id:'race-'+key,type:'cycle',label:t('race.'+key),
    value:settings[key],values:options[key],
    format:x=>typeof x==='number'?x:t('race.'+(typeof x==='boolean'?x?'on':'off':x)),
    command:(_,dir)=>({op:'step',key,dir})}));
}
export function lobby({root,button,action,nav}) {
  const send=input=>action('configure',{input});
  root.innerHTML=`<canvas class="race-coast"></canvas><div class="race-table">
    <div class="race-settings gp-panel"></div>
    <div class="race-map"><div class="race-destination"></div><canvas></canvas><div class="race-details"></div></div>
    <div class="race-grid gp-panel"></div></div><div class="race-dock"></div>`;
  const find=s=>root.querySelector(s);
  let v,scene,draw,frame,worldId,disposed=false,last=0,back=0;
  function animate(now){
    if(now-last>40){
      last=now;
      const seconds=reduced.matches?0:now/1000;
      draw(v.setup.settings.track,seconds);
      if(now-back>95){back=now;scene?.draw(seconds,v.setup.settings.time);}
    }
    frame=requestAnimationFrame(animate);
  }
  async function load(id,r){
    worldId=id;
    cancelAnimationFrame(frame);
    scene?.dispose();scene=null;
    try{
      const w=await world(id);
      if(disposed || id!==worldId)return;
      draw=miniature(find('.race-map canvas'),w);
      frame=requestAnimationFrame(animate);
      scene=landscape(find('.race-coast'),w,r);
    }catch(error){
      console.error('Race preview failed',error);
      if(disposed)return;
      const alert=document.createElement('p');
      alert.className='race-error';
      alert.textContent=error.message;
      root.append(alert);
    }
  }
  function render(next,t){
    v=next;
    const r=k=>t('race.'+k),{settings:s,entries,names,track,bots,failure}=v.setup;
    if(s.world!==worldId)load(s.world,r);
    root.dataset.weather=s.weather;
    root.dataset.time=s.time;
    const scroll=find('.race-rooms')?.scrollTop;
    find('.race-settings').innerHTML=`<h2>${r('event')}</h2><div></div>
      ${v.host?startButton(v,t,r(s.mode==='roam'?'startRoam':'startRace')):
        '<small>'+r('hostSetup')+'</small>'}`;
    liveSettings(find('.race-settings>div'),v.host,settings(v,t),action);
    find('.race-destination').innerHTML=`<i></i>${r(s.world)}<i></i>`;
    find('.race-details').innerHTML=`<h1>${r(track?.key??'roam')}</h1>
      <p>${track?(track.length/1000).toFixed(2)+' km &nbsp;·&nbsp; '+r(track.difficulty)+' &nbsp;·&nbsp; '+track.surfaces.map(r).join(' / '):r('explore')}</p>`;
    const name=d=>names[d.number]||t('roomLabel',{n:d.number});
    const player=e=>{
      const online=v.players.find(p=>p.id===e.id)?.online;
      const status=!online?t('away'):!e.driver?r('spectator'):r(e.ready?'ready':'customizing');
      return `<button id="grid-${e.id}" data-entry="${e.id}" ${v.host && e.canDrive?'':'disabled'}>
        <canvas width="78" height="56"></canvas><span><strong>${e.name}</strong>
        <small>${r(colours[e.build.paint])} ${r(e.build.body)}</small></span>
        <em class="${!online || !e.driver?'inactive':e.ready?'ready':''}">${status}</em></button>`;
    };
    find('.race-grid').innerHTML=`<h2>${r('roster')}</h2><div class="race-rooms scroll ${entries.length>=6?'dense':''}">${v.rooms.map(d=>
      `<h3>${name(d)}${d.number===v.localRoom?' · '+t('ownTV'):''}${d.online?'':' · '+t('away')}</h3>
       ${entries.filter(e=>e.room===d.number).map(player).join('')||'<p>'+t('waiting')+'</p>'}`).join('')}
       ${bots?'<h3>'+r('botCount')+'</h3><p>'+v.setup.botNames.join(' · ')+'</p>':''}
       ${v.rooms.some(d=>entries.filter(e=>e.room===d.number).length>2)?'<p>'+r('chooseSeat')+'</p>':''}</div>
       <div class="race-totals"><strong>${v.players.length}/8 ${r('players')}</strong> · ${t('race.linkedCount',{n:v.rooms.filter(d=>d.online).length})}
        <p>${r('driverCount')} ${entries.filter(e=>e.driver).length} &nbsp; ${r('botCount')} ${bots}</p></div>`;
    find('.race-rooms').scrollTop=scroll??0;
    for(const e of entries)portrait(find('#grid-'+e.id+' canvas'),e.build)(.64);
    find('.race-dock').innerHTML=`${v.host?lobbyBack(t):''}
      <button id="race-name">${r('editRoom')}</button>
      <span>${failure?r(failure):v.host && v.canStart?r('allReady'):r('getReady')}</span>
      ${v.code?button('enlarge',t('join')+' &nbsp; <b>'+v.code.slice(0,3)+' '+v.code.slice(3)+'</b> ↗'):''}`;
    find('#race-name').onclick=()=>nav.confirmAction(r('roomPrompt'),t('cancel'),t('apply'),
      name=>send({op:'name',name}),names[v.localRoom]??'');
  }
  root.onclick=e=>{
    const el=e.target.closest('button');
    if(!el || el.disabled)return;
    if(el.dataset.entry)send({op:'role',id:el.dataset.entry});
  };
  return {render,
    rows:group=>[...group('[data-option],[data-act=start]').map(el=>[el]),group('.race-dock button'),
      ...group('[data-entry]').map(el=>[el])],
    initial:v=>'#race-'+v.setup.focus,
    destroy(){disposed=true;cancelAnimationFrame(frame);scene?.dispose();}
  };
}
