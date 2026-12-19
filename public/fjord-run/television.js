import {createScene} from './scene.js';
import {islandRoad} from './navigation.js';
import {interpolate} from './simulation.js';

function cinematic(road,time) {
  const course=road.course;
  const seconds=time%8,approach=seconds<2.7;
  const station=approach? -45+seconds*12:(.14+(seconds-2.7)*.102)*(course?.length??0);
  const p=course?course.line(station,3):road.spawnAt(0);
  const pos={x:p.x-Math.sin(p.rot)*14,y:p.y+(approach?19-seconds*5:22),z:p.z+Math.cos(p.rot)*14};
  return {fly:true,pos,heading:p.rot+(approach?-.14:.12),pitch:approach?-.32:-.45};
}

export function television({screen,t,button,action,displaySend},world) {
  const r=k=>t('race.'+k);
  let v,scene,road,frame,previous,received,renderId,origin,clock,started,paused,disposed=false;
  let loading=false,ack=false,failed=false,grid;
  screen.innerHTML=`<div class="race-tv"><canvas></canvas><div class="race-hud"></div>
    <div class="race-banner"></div><div class="race-count"></div></div>`;
  const find=s=>screen.querySelector(s),canvas=find('canvas'),banner=find('.race-banner'),
    count=find('.race-count'),hud=find('.race-hud');
  function fail(error) {
    if(disposed || failed)return;
    failed=true;
    console.error('Race rendering failed',error);
    banner.textContent=r('loadFailed');
    displaySend({op:'failed'});
  }
  canvas.onwebglcontextlost=()=>fail(Error(r('lost')));
  async function load(){
    loading=true;
    const w=await world(v.setup.settings.world);
    if(disposed || v.phase==='scores')return;
    road=islandRoad(w,w.routes.find(route=>route.key===v.setup.settings.track));
    scene=createScene(canvas,r,road);
    started=performance.now();
    draw(started);
  }
  function snapshot(data){
    origin=performance.now();
    clock=data.clock;
    if(!data.frame || data.frame.tick===frame?.tick)return;
    previous=frame??data.frame;
    frame=data.frame;
    received=origin;
  }
  function draw(now){
    if(disposed || failed || v.phase==='scores')return;
    renderId=requestAnimationFrame(draw);
    if(paused || !frame)return;
    try{
      const mix=Math.min(1,(now-received)/Math.max(16,(frame.tick-previous.tick)*1000/60));
      const racers=frame.cars.map((car,i)=>{
        const last=previous.cars[i],c=car.recovery>last.recovery?car:interpolate(last,car,mix);
        return {...c,build:grid[i].build};
      });
      const elapsed=clock===null?null:clock+now-origin;
      const fly=elapsed===null || elapsed< -3000;
      const seconds=(now-started)/1000;
      const local=grid.filter(e=>e.room===v.localRoom);
      const people=local.length?local:[v.players.find(p=>p.room===v.localRoom)];
      const views=fly?[cinematic(road,seconds)]:people.map((player,pane)=>{
        const own=grid.indexOf(player),requested=v.follow[player?.id];
        const car=racers[own]?.active?racers[own]:racers[requested]?.active?racers[requested]:
          racers.find(c=>c.active)??racers[0];
        const driver=grid[car.id],track=v.setup.track;
        const lap=track?.loop?' · '+r('lap')+' '+Math.min(car.laps+1,v.setup.settings.laps)+'/'+v.setup.settings.laps:'';
        const place=track?'#'+car.rank+' / '+grid.length+' · ':'';
        const label=(own===car.id?'':r('watch')+' · ')+driver.name;
        const text=label+'   '+place+Math.round(Math.abs(car.speed)*3.6)+' km/h'+lap;
        const el=hud.children[pane];
        if(el.textContent!==text)el.textContent=text;
        return car;
      });
      scene.render({time:v.setup.settings.time,sim:{road},width:640,height:360,views,panes:views.length,racers,clock:seconds,measure(){}});
      const message=fly || elapsed>950?'':elapsed<0?String(Math.ceil(-elapsed/1000)):r('go');
      if(count.textContent!==message)count.textContent=message;
      if(!ack && v.phase==='loading'){
        ack=true;
        displaySend({op:'loaded'});
      }
    }catch(error){fail(error);}
  }
  function scores(){
    cancelAnimationFrame(renderId);
    const rows=v.frame.order.map(i=>{
      const driver=grid[i],row=v.frame.rows[i];
      return `<li><b>#${row.rank}</b><strong>${driver.name}</strong><small>${driver.room?r(driver.build.body):r('bot')}</small>
        <span>${row.time===null?r('dnf'):row.time.toFixed(3)+' s'}</span></li>`;
    });
    screen.innerHTML=`<div class="race-results scores center"><b>${r(v.setup.settings.track)} · ${r('results')}</b>
      <ol>${rows.join('')}</ol><nav>${v.host?button('start',r('rematch'),'primary',!v.canStart)+
      button('nextTrack',r('nextTrack'))+button('lobby',r('backLobby')):''}</nav></div>`;
    for(const el of screen.querySelectorAll('button'))el.onclick=()=>action(el.dataset.act);
  }
  function render(next) {
    v=next;
    grid??=v.grid;
    paused=false;
    if(v.phase==='scores')return scores();
    snapshot(v);
    const s=v.setup.settings,root=find('.race-tv');
    root.dataset.time=s.time;
    root.dataset.weather=s.weather;
    if(!loading)load().catch(fail);
    const waiting=v.phase==='loading';
    if(waiting && !v.loaded.includes(v.localRoom))ack=false;
    banner.hidden=!waiting;
    hud.hidden=waiting;
    if(waiting){
      const laps=v.setup.track?.loop?t('race.lapCount',{n:s.laps})+' · ':'';
      banner.innerHTML=`<b>${r(s.world)}</b><h1>${r(s.track||s.mode)}</h1>
        <p>${laps}${r('driverCount')} ${grid.length} · ${r(s.time)}</p>
        <div>${v.rooms.map(d=>`<span>${v.loaded.includes(d.number)?'✓':'…'} ${v.setup.names[d.number]||t('roomLabel',{n:d.number})}</span>`).join('')}</div>`;
    }else {
      const split=grid.filter(e=>e.room===v.localRoom).length===2;
      hud.innerHTML='<div></div>'+(split?'<div></div>':'');
    }
  }
  return {render,event(data){if(data.type==='raceFrame' && !paused)snapshot(data);},
    pause(){paused=true;},offline(){paused=true;ack=false;},
    destroy(){disposed=true;cancelAnimationFrame(renderId);scene?.dispose();}};
}
