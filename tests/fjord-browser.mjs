import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import {Race} from '../public/fjord-run/race.js';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {liveOrigin} from './live.mjs';

test('split drivers steer independently, boost and brake, then release on interruption',()=>{
  const race = new Race();
  race.press('Digit2');
  const [first,second] = race.racers;
  const before = structuredClone([first,second]);
  for (const key of ['ArrowUp','ArrowRight','KeyA','KeyS']) race.press(key);
  race.advance(0);
  race.advance(200);
  assert.ok(first.x>before[0].x && first.boost>0 && first.charge<1);
  assert.ok(second.x<before[1].x && second.v<before[1].v);
  assert.ok(race.racers.slice(2).every(kart=>kart.auto));
  const brakingSpeed=second.v;
  race.interrupt();
  race.advance(5000);
  assert.equal(second.v,brakingSpeed);
  race.advance(5200);
  assert.ok(second.v>brakingSpeed);
});

test('both passes replay the grid, exclude warmup and count full frame intervals',()=>{
  const race = new Race();
  race.press('Digit2');
  race.press('ArrowRight');
  race.advance(0);
  race.advance(200);
  race.press('Enter');
  race.press('Enter');
  const start = structuredClone(race.racers);
  assert.equal(start.length,8);
  let afterWarmup;
  let now = 200;
  for (const panes of [1,2]) {
    assert.equal(race.panes,panes);
    assert.deepEqual(race.racers,start);
    race.press('ArrowLeft');
    race.press('KeyW');
    race.advance(now);
    for (let i=0;i<40;i++) race.advance(now+=100);
    if (panes===1) afterWarmup=structuredClone(race.racers);
    else assert.deepEqual(race.racers,afterWarmup);
    assert.ok(race.racers.every((kart,i)=>kart.s>start[i].s));
    // 900 callbacks at 25 ms and 100 at 75 ms take exactly 30 seconds.
    for (let i=0;i<1000;i++) race.advance(now+=i%10===0 ? 75 : 25);
  }
  assert.equal(race.phase,'report');
  assert.deepEqual(race.report,Array(2).fill({fps:1000/30,p95:75,slow:10}));
  race.press('Enter');
  assert.equal(race.panes,2);
  race.press('Enter');
  race.interrupt();
  assert.equal(race.phase,'menu');
  assert.deepEqual(race.report,[]);
});

const origin = liveOrigin ?? 'http://127.0.0.1:18122';
test('empty dev shelf opens the localized demo and direct launches honor saved language',{skip:!!liveOrigin},async t=>{
  const server=createPortal(origin,'test',games).listen(18122,'127.0.0.1');
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  for (const [locale,device,title] of [['pl','en','Wyścigi'],['en','pl','Race']]) {
    const page=await browser.newPage({locale:device,viewport:{width:1280,height:720}});
    page.setDefaultTimeout(8000);
    const requests=[];
    page.on('request',r=>requests.push(r.url()));
    await page.goto(origin);
    await page.locator('[data-act=lang-'+locale+']').click();
    const tile=page.locator('[data-act=race]');
    await tile.filter({hasText:title}).waitFor();
    assert.ok(requests.every(url=>!url.includes('/fjord-run/')));
    await page.locator('.card').first().focus();
    await page.keyboard.press('ArrowLeft');
    await page.locator('[data-act=race]:focus').waitFor();
    await capture(page,'shelf-'+locale);
    await page.keyboard.press('Enter');
    await page.waitForURL(origin+'/fjord-run/?lang='+locale);
    await page.locator('#message').waitFor({state:'hidden'});
    assert.equal(await page.title(),title+' · Gameportal');
    await page.goto(origin+'/fjord-run/');
    await page.locator('#hud[aria-label*="WEBGL"]').waitFor();
    assert.equal(await page.title(),title+' · Gameportal');
    await page.keyboard.press('Enter');
    await page.locator('#hud[aria-label*="Menu"]').waitFor();
    assert.ok((await page.locator('#hud').getAttribute('aria-label')).startsWith(title));
    await capture(page,'menu-'+locale);
    await page.close();
  }
});

async function open(t,...args) {
  if (!liveOrigin) {
    const server=createPortal(origin,'test',games).listen(18122,'127.0.0.1');
    t.after(()=>server.close());
  }
  const browser=await chromium.launch({channel:'chrome',
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader',...args]});
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('websocket',socket=>errors.push(socket.url()));
  page.on('request',request=>{
    if (request.url()!==origin+'/i18n.js' && !request.url().startsWith(origin+'/fjord-run/')) errors.push(request.url());
  });
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[])});
  const response=await page.goto(origin+'/fjord-run/');
  assert.equal(response.status(),200);
  return page;
}

async function capture(page,name) {
  const path=process.env.PREVIEW && process.env.PREVIEW+'/fjord-'+name+'.png';
  return PNG.sync.read(await page.screenshot({path}));
}

// Sample the scene away from the HUD. Both camera images should contain geometry.
function colors(image,top,bottom) {
  const unique=new Set();
  for (let y=top;y<bottom;y+=3) for (let x=200;x<760;x+=3)
    unique.add(image.data.readUInt32BE((image.width*y+x)*4));
  return unique.size;
}

test('D-pad, split rendering, cancel, retry and a complete comparison',
  {timeout:115000,skip:process.env.GAMEPORTAL_LIVE==='yes'}, async t=>{
  const page=await open(t);
  const hud=page.locator('#hud');
  const press=async (...keys)=>{ for (const key of keys) await page.keyboard.press(key); };
  await page.locator('#hud[aria-label*="SINGLE. Driving"]').waitFor();
  assert.match(await hud.getAttribute('aria-label'),/WEBGL 2\. 480X270/);
  assert.ok(colors(await capture(page,'single'),60,470)>80);
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.match(await hud.getAttribute('aria-label'),/Menu. RUN BOTH VIEWS/);
  await press('ArrowDown','ArrowRight','ArrowDown','ArrowRight','Escape');
  await page.locator('#scene[width="640"][height="360"]').waitFor();
  assert.match(await hud.getAttribute('aria-label'),/SPLIT. Driving/);
  const split=await capture(page,'split');
  assert.ok(colors(split,60,230)>80 && colors(split,320,490)>80);
  await press('Enter','ArrowDown','ArrowDown','ArrowLeft','ArrowUp','ArrowUp','Enter');
  assert.match(await hud.getAttribute('aria-label'),/480X270. SINGLE. Benchmark/);
  await press('Enter');
  assert.match(await hud.getAttribute('aria-label'),/Menu/);
  await capture(page,'menu');
  await press('Enter');
  await page.locator('#hud[aria-label*="SPLIT. Benchmark"]').waitFor({timeout:45000});
  await page.locator('#scene[width="480"][height="270"]').waitFor();
  await page.locator('#hud[aria-label*="Results"]').waitFor({timeout:45000});
  const results=await hud.getAttribute('aria-label');
  assert.match(results,/SINGLE .* FPS, p95 .* ms, .*% over 40 ms.*SPLIT .* FPS, p95 .* ms, .*% over 40 ms/);
  assert.doesNotMatch(results,/NaN|Infinity/);
  t.diagnostic('Desktop SwiftShader: '+results);
  await capture(page,'report');
  await press('Enter','Escape');
  assert.match(await hud.getAttribute('aria-label'),/SPLIT. Driving/);
});

test('WebGL 1 renders and context loss offers a working remote retry',{skip:!!liveOrigin},async t=>{
  const page=await open(t,'--disable-webgl2');
  const ready=page.locator('#hud[aria-label*="WEBGL 1"]');
  await ready.waitFor();
  assert.ok(colors(await capture(page,'webgl1'),60,470)>80);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.locator('#scene').evaluate(canvas=>canvas.getContext('webgl')
    .getExtension('WEBGL_lose_context').loseContext());
  await page.locator('button:focus').waitFor();
  assert.match(await page.getByRole('status').innerText(),/context lost/);
  await Promise.all([page.waitForEvent('load'),page.keyboard.press('Enter')]);
  await ready.waitFor();
  assert.match(await ready.getAttribute('aria-label'),/Driving/);
});

test('devices without WebGL receive a visible explanation',{skip:!!liveOrigin},async t=>{
  const page=await open(t,'--disable-webgl');
  await page.locator('button:focus').waitFor();
  assert.match(await page.getByRole('status').innerText(),/No WebGL context/);
});
