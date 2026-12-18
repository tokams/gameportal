import {language,menuRows} from './language.js';

const scene = document.querySelector('#scene');
const hud = document.querySelector('#hud');
const message = document.querySelector('#message');
const retry = message.querySelector('button');
const controls = new AbortController();
const options = {signal:controls.signal};
let frame, t, title='Gameportal';

function keyOf(event) {
  if (['Enter','Select',' '].includes(event.key) || event.code==='NumpadEnter') return 'Enter';
  if (event.key.startsWith('Arrow') || event.key==='Escape') return event.key;
  if (['Digit1','Digit2','KeyW','KeyA','KeyS','KeyD'].includes(event.code)) return event.code;
}

function fail(error) {
  cancelAnimationFrame(frame);
  controls.abort();
  console.error(error);
  message.querySelector('p').textContent = title+'\n\n'+error.message;
  message.hidden = retry.hidden = false;
  retry.focus();
  retry.onclick = () => location.reload();
  retry.onkeydown = event => {
    if (keyOf(event)!=='Enter') return;
    event.preventDefault();
    if (!event.repeat) retry.click();
  };
}

function describe(race,webgl) {
  const info = [title,webgl,race.resolution];
  if (race.phase==='report') {
    info.push(t('results'));
    race.report.forEach(({fps,p95,slow},i)=>info.push(
      t(i?'split':'single').toUpperCase()+' '+fps.toFixed(1)+' FPS, p95 '+p95.toFixed(1)+' ms, '+slow.toFixed(1)+'% over 40 ms'));
  } else if (race.phase==='menu') {
    info.push(t('menu'),menuRows(race,t)[race.selection].join(' ').toUpperCase());
  } else {
    info.push(t(race.view).toUpperCase(),t(race.phase==='benchmark' ? 'running' : 'driving'));
  }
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
  const race = new Race();
  const {render,webgl} = createScene(scene,t);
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
      const phase = race.phase, panes = race.panes;
      race.advance(now);
      render(race);
      drawHud(race);
      if (phase!==race.phase || panes!==race.panes) describe(race,webgl);
      if (race.phase==='drive' || race.phase==='benchmark') schedule();
    } catch (error) {
      fail(error);
    }
  }
  function update() {
    describe(race,webgl);
    schedule();
  }
  window.addEventListener('keydown',event=>{
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = keyOf(event);
    if (!key) return;
    event.preventDefault();
    if (event.repeat) return;
    race.press(key);
    update();
  },options);
  window.addEventListener('keyup',event=>{
    const key = keyOf(event);
    if (key) race.release(key);
  },options);
  hud.addEventListener('pointerdown',event=>{
    if (race.phase==='menu') {
      const box = hud.getBoundingClientRect();
      const hit = menuHit(hud.width*(event.clientX-box.left)/box.width,
        hud.height*(event.clientY-box.top)/box.height);
      if (hit) race.choose(hit.row,hit.dir);
    } else race.press('Enter');
    update();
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
