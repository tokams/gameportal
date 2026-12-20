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
  for (const {step,...row} of race.report) {
    assert.ok(Number.isFinite(step) && step>=0);
    assert.deepEqual(row,{fps:1000/30,p95:75,slow:10,dropped:0});
  }
  race.press('Enter');
  assert.equal(race.panes,2);
  race.press('Enter');
  race.interrupt();
  assert.equal(race.phase,'menu');
  assert.deepEqual(race.report,[]);
});

const origin = liveOrigin ?? 'http://127.0.0.1:18122';
test('dev shelf opens the localized shared lobby and direct launches honor saved language',{skip:!!liveOrigin},async t=>{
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
    const tile=page.locator('[data-game=race]');
    await tile.filter({hasText:title}).waitFor();
    assert.ok(requests.every(url=>!url.includes('/fjord-run/')));
    await page.locator('.card').first().focus();
    await page.keyboard.press('ArrowLeft');
    await page.locator('[data-game=race]:focus').waitFor();
    await capture(page,'shelf-'+locale);
    await page.keyboard.press('Enter');
    await page.locator('.race-lobby #race-mode:focus').waitFor();
    assert.equal(page.url(),origin+'/');
    await page.locator('.race-map canvas[width="640"]').waitFor();
    await capture(page,'lobby-'+locale);
    await page.route('**/scene.js',async route=>{
      await page.getByRole('status').filter({hasText:title+' · '+(locale==='pl'?'Wczytywanie toru…':'Loading the circuit…')}).waitFor();
      await route.continue();
    });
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
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource')
    .some(e=>/\/(rapier|vehicle|simulation)\.js/.test(e.name))),false);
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
  await page.goto(origin+'/fjord-run/?lang=pl');
  await page.getByRole('button',{name:'Spróbuj ponownie'}).waitFor();
  assert.match(await page.getByRole('status').innerText(),/Wyścigi[\s\S]*Brak WebGL/);
});

test('D-pad trial, split input, persistent setups and restore after lost context',{skip:!!liveOrigin},async t=>{
  const page=await open(t);
  const press=async (...keys)=>{for(const key of keys) await page.keyboard.press(key);};
  const hud=page.locator('#hud');
  const wait=label=>page.locator('#hud[aria-label*="'+label+'"]').waitFor();
  await wait('Driving');
  await press('Enter',...Array(4).fill('ArrowDown'),'Enter');
  await wait('B · Balanced');
  assert.equal(new URL(page.url()).pathname,'/fjord-run/playground');
  await press('Enter','ArrowRight','Enter');
  await wait('C · Loose rear. SINGLE');
  await press('Enter','ArrowUp','ArrowLeft');
  await wait('KART BOUNCE');
  await capture(page,'field');
  await press('ArrowDown',...Array(3).fill('ArrowDown'),'Enter');
  await wait('Tune saved');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('gameportal.race.tune')));
  assert.equal(saved.baseline,'C');
  assert.equal(saved.values.kartBounce,.2);
  await press('ArrowDown','ArrowDown','Enter');
  await wait('Preset restored');
  await press('ArrowUp','Enter','Escape','2','a');
  await wait('C · Loose rear. SPLIT');
  await press('r');
  const split=await capture(page,'practice-split');
  assert.ok(colors(split,60,230)>80 && colors(split,320,490)>80);
  await page.locator('#scene').evaluate(canvas=>canvas.getContext('webgl2')
    .getExtension('WEBGL_lose_context').loseContext());
  await page.locator('#message a:focus').waitFor();
  await press('ArrowUp','Enter');
  await wait('Saved tune loaded');
  await press('Enter','ArrowUp');
  assert.match(await hud.getAttribute('aria-label'),/KART BOUNCE 0\.2/);
  await page.evaluate(()=>localStorage.setItem('gameportal.race.tune','{}'));
  await page.reload();
  await wait('Invalid tune');
  await press('Enter',...Array(5).fill('ArrowDown'),'Enter');
  await wait('Preset restored');
});

test('the display language and session tune work with browser storage disabled',{skip:!!liveOrigin},async t=>{
  const page=await open(t,'--disable-local-storage');
  await page.locator('#hud[aria-label*="Driving"]').waitFor();
  await page.goto(origin+'/fjord-run/playground');
  await page.locator('#hud[aria-label*="session only"]').waitFor();
  for(const key of ['c','Enter','ArrowDown','ArrowDown','ArrowDown','Enter','Escape','r'])
    await page.keyboard.press(key);
  assert.match(await page.locator('#hud').getAttribute('aria-label'),/Loose rear.*session only/);
});

test('blocked WebAssembly leaves a remote route to the reference',{skip:!!liveOrigin},async t=>{
  const page=await open(t);
  await page.route('**/playground*',async route=>{
    const response=await route.fetch();
    const headers=response.headers();
    headers['content-security-policy']=headers['content-security-policy'].replace(" 'wasm-unsafe-eval'",'');
    await route.fulfill({response,headers});
  });
  await page.goto(origin+'/fjord-run/playground?lang=pl');
  await page.locator('#message a:focus').waitFor();
  assert.match(await page.getByRole('status').innerText(),/Wyścigi[\s\S]*WebAssembly/);
  await page.keyboard.press('Enter');
  await page.locator('#hud[aria-label*="WEBGL"]').waitFor();
  assert.equal(new URL(page.url()).pathname,'/fjord-run/');
  assert.equal(await page.title(),'Wyścigi · Gameportal');
});

test('local race entry, two confirmations, held sprint, swap and return keep locale and width',
  {timeout:50000,skip:!!liveOrigin},async t=>{
  const page=await open(t);
  const wait=(label,timeout=10000)=>page.locator('#hud[aria-label*="'+label+'"]').waitFor({timeout});
  const press=async (...keys)=>{for(const key of keys)await page.keyboard.press(key);};
  const down='ArrowDown',right='ArrowRight',ok='Enter';
  await wait('Driving');
  await press(ok,...Array(6).fill(down),ok);
  await wait('Quick race');
  assert.equal(new URL(page.url()).searchParams.get('mode'),'quick');
  await press(right,down,right,down,right);
  await wait('Arrow. Speed. 103 km/h');
  await capture(page,'equipment');
  await press(down,down,ok);
  await wait('P2. Classic. Standard. 100 km/h. Manual');
  await press(down,down,down,ok);
  await wait('SPLIT. 3');
  await wait('SPLIT. Go!');
  await press('ArrowUp','w');
  await wait('SPLIT. OK pause');
  const split=await capture(page,'quick');
  assert.ok(colors(split,60,230)>80 && colors(split,320,490)>80);
  await press(ok);
  await wait('Paused. RESUME');
  await press('ArrowUp',ok);
  await wait('Menu. RUN BOTH VIEWS');
  await page.goto(origin+'/fjord-run/playground?lang=pl&width=640');
  await wait('Test fizyki');
  await press(ok,...Array(13).fill(down),ok);
  await wait('Sprint 200 m');
  assert.match(page.url(),/playground\?mode=sprint&lang=pl&width=640/);
  await press(right,down,'ArrowLeft',down,down,down,ok,right,down,right,down,down,ok);
  await page.keyboard.down('w');
  await wait('PODZIAŁ. 3');
  await capture(page,'lights');
  await wait('Wyniki',25000);
  await page.keyboard.up('w');
  const results=await page.locator('#hud').getAttribute('aria-label');
  assert.match(results,/P1\. 10\.\d+ s\. P2\. 10\.\d+ s/);
  await capture(page,'sprint-pl');
  await press(right,ok);
  await wait('PODZIAŁ. 3');
  await press(ok,down,down,ok);
  await wait('P1. Strzała. Szybkie. 103 km/h. Auto');
  await press('Escape');
  await wait('640X360. Menu');
});

test('paired eight-body physics comparison on desktop',{timeout:110000,skip:!!liveOrigin},async t=>{
  const page=await open(t);
  await page.goto(origin+'/fjord-run/physics?lang=pl');
  const wait=label=>page.locator('#hud[aria-label*="'+label+'"]').waitFor({timeout:45000});
  await wait('Jazda');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await wait('JEDEN. Pomiar');
  await wait('PODZIAŁ. Pomiar');
  await page.locator('#scene[width="480"][height="270"]').waitFor();
  await wait('Wyniki');
  const results=await page.locator('#hud').getAttribute('aria-label');
  assert.match(results,/Wyścigi.*JEDEN .* FPS, p95 .*Krok p95 ms.*Straty ms.*PODZIAŁ .* FPS, p95 .*Krok p95 ms.*Straty ms/);
  assert.doesNotMatch(results,/NaN|Infinity/);
  t.diagnostic('Desktop SwiftShader '+results);
  await capture(page,'physics-report');
});
