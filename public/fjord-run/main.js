import {language,menuRows} from './language.js';

const scene = document.querySelector('#scene');
const hud = document.querySelector('#hud');
const message = document.querySelector('#message');
const retry = message.querySelector('button');
const reference = message.querySelector('a');
const mode=location.pathname.split('/').at(-1);
const physics=mode==='physics'||mode==='playground';
const controls = new AbortController();
const options = {signal:controls.signal};
let frame, t, simulation, renderer, title='Gameportal';

function keyOf(event) {
  if (['Enter','Select',' '].includes(event.key) || event.code==='NumpadEnter') return 'Enter';
  if (event.key.startsWith('Arrow') || event.key==='Escape') return event.key;
  if (['Digit1','Digit2','KeyW','KeyA','KeyS','KeyD','KeyB','KeyC','KeyR','KeyF'].includes(event.code)) return event.code;
}

function dispose() {
  cancelAnimationFrame(frame);
  controls.abort();
  simulation?.dispose();
  renderer?.dispose();
}
window.addEventListener('pagehide',dispose);
window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});

function fail(error,reason=error.message) {
  dispose();
  console.error(error);
  message.querySelector('p').textContent = title+'\n\n'+reason;
  message.hidden = retry.hidden = false;
  if(physics && t) {
    reference.textContent=t('backRef');
    reference.href='./?lang='+document.documentElement.lang;
    reference.onclick=event=>{
      event.preventDefault();
      location.replace(reference.href);
    };
    reference.hidden=false;
    reference.focus();
  } else retry.focus();
  retry.onclick = () => location.reload();
  message.onkeydown = event => {
    const key=keyOf(event);
    if(key==='ArrowDown' && !reference.hidden) return reference.focus();
    if(key==='ArrowUp') return retry.focus();
    if(key!=='Enter') return;
    event.preventDefault();
    if (!event.repeat) event.target.click();
  };
}

function describe(race,webgl) {
  const info = [title,t(race.mode),webgl,race.resolution];
  if(race.mode==='playground') info.push(t('preset'+race.baseline));
  if (race.localEvent) {
    info.push(t(race.view).toUpperCase());
    if(race.phase==='drive')info.push(race.lights==='go'?t('go'):race.lights||t('eventHint'));
    else {
      if(race.phase==='routes')info.push(race.island.name,t('routes'));
      else if(race.phase==='garage'){
        const {build,auto}=race.seats[race.editor];
        info.push('P'+(race.editor+1),t(build.body),t(build.tyre),build.kmh+' km/h',t(auto?'auto':'manual'));
      }else if(race.phase==='results'){
        info.push(t('results'));
        for(const row of race.event.rows.slice(0,race.count))
          info.push('P'+(row.id+1),row.time===null?t('dnf'):row.time.toFixed(3)+' s');
      }else info.push(t('paused'));
      info.push(menuRows(race,t)[race.selection].join(' ').toUpperCase());
    }
  } else if (race.phase==='report') {
    info.push(t('results'));
    race.report.forEach(({fps,p95,slow,step,dropped},i)=>info.push(
      t(i?'split':'single').toUpperCase()+' '+fps.toFixed(1)+' FPS, p95 '+p95.toFixed(1)+' ms, '+slow.toFixed(1)+'% over 40 ms, '+
      t('step')+' '+step.toFixed(2)+', '+t('dropped')+' '+dropped.toFixed(1)));
  } else if (race.phase==='menu') {
    info.push(t('menu'),menuRows(race,t)[race.selection].join(' ').toUpperCase());
  } else {
    info.push(t(race.view).toUpperCase(),t(race.phase==='benchmark' ? 'running' : 'driving'));
  }
  if(race.status)info.push(t(race.status));
  hud.setAttribute('aria-label',info.join('. '));
}

async function start() {
  const labels=await language();
  ({t,title}=labels);
  document.documentElement.lang=labels.locale;
  document.title=title+' · Gameportal';
  message.querySelector('p').textContent=title+' · '+t('loading');
  scene.setAttribute('aria-label',title+' · '+t('circuit'));
  retry.textContent=t('retry');
  const [{Race},{createScene},{createHud,menuHit}] = await Promise.all([
    import('./race.js'), import('./scene.js'), import('./hud.js'),
  ]);
  const query=new URLSearchParams(location.search);
  const width=Number(query.get('width'));
  let race;
  if(physics) {
    const {Simulation}=await import('./simulation.js');
    let engine;
    try {
      engine=(await import('./rapier.js')).default;
      await engine.init();
    } catch(error) {
      return fail(error,t('engineFail'));
    }
    if(controls.signal.aborted)return;
    const event=query.get('mode');
    if(mode==='playground' && (event==='worlds' || query.has('world'))) {
      const [{IslandRace},{islands},{loadWorld}]=await Promise.all([
        import('./island-race.js'),import('./islands.js'),import('./world.js')]);
      const id=query.get('world')??islands[0].id;
      if(!islands.some(entry=>entry.id===id))throw Error('Unknown island '+id);
      const world=await loadWorld(id);
      if(controls.signal.aborted)return;
      race=new IslandRace(engine,width,world,islands,event??'worlds');
      simulation=race.sim;
      scene.setAttribute('aria-label',world.name);
    }else if(mode==='playground' && ['quick','sprint'].includes(event)){
      const {LocalRace}=await import('./local-race.js');
      if(controls.signal.aborted)return;
      race=new LocalRace(engine,event,width);
      simulation=race.sim;
    } else if(mode==='playground') {
      simulation=new Simulation(engine,true);
      const {Playground}=await import('./playground.js');
      if(controls.signal.aborted)return;
      race=new Playground(simulation,undefined,width);
    } else {
      simulation=new Simulation(engine,false);
      race=new Race(simulation,width);
      if(query.has('run')) {race.openMenu();race.choose(0);}
    }
  } else {
    race=new Race(undefined,width);
    if(query.has('menu'))race.openMenu();
  }
  if(controls.signal.aborted)return;
  renderer=createScene(scene,t,simulation?.road);
  const {render,webgl}=renderer;
  const drawHud = createHud(hud,webgl,labels);
  scene.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    fail(new Error(t('lost')));
  },options);

  function schedule() {
    frame ??= requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = undefined;
    try {
      const phase = race.phase, panes = race.panes,lights=race.lights;
      race.advance(now);
      render(race);
      drawHud(race);
      if (phase!==race.phase || panes!==race.panes || lights!==race.lights) describe(race,webgl);
      if (race.phase==='drive' || race.phase==='benchmark' || race.runoff) schedule();
    } catch (error) {
      fail(error);
    }
  }
  function update() {
    describe(race,webgl);
    schedule();
  }
  function dispatch(action) {
    try {
      const next=action();
      if(next) {
        const isEvent=next==='quick' || next==='sprint' || next==='worlds' || next.world;
        const target=new URL(next==='reference'?'./':isEvent?'playground':next,location.href);
        if(isEvent)target.searchParams.set('mode',next.world?'worlds':next);
        if(next.world)target.searchParams.set('world',next.world);
        if(next==='reference' && race.localEvent)target.searchParams.set('menu','1');
        target.searchParams.set('lang',labels.locale);
        target.searchParams.set('width',race.width);
        if(next==='physics')target.searchParams.set('run','1');
        return location.replace(target);
      }
      update();
    } catch(error) { fail(error); }
  }
  window.addEventListener('keydown',event=>{
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = keyOf(event);
    if (!key) return;
    event.preventDefault();
    if (event.repeat) return;
    dispatch(()=>race.press(key));
  },options);
  window.addEventListener('keyup',event=>{
    const key = keyOf(event);
    if (key) race.release(key);
  },options);
  hud.addEventListener('pointerdown',event=>{
    if (['menu','garage','results','routes'].includes(race.phase)) {
      const box = hud.getBoundingClientRect();
      const hit = menuHit(race,hud.width*(event.clientX-box.left)/box.width,
        hud.height*(event.clientY-box.top)/box.height);
      if (hit) dispatch(()=>race.choose(hit.row,hit.dir));
    } else dispatch(()=>race.press('Enter'));
  },options);
  window.addEventListener('blur',()=>race.release(),options);
  document.addEventListener('visibilitychange',()=>{
    race.interrupt();
    update();
  },options);
  message.hidden = true;
  update();
}

start().catch(fail);
