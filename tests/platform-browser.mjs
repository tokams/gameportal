import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {defaults,settings} from '../games/draw-and-guess/server/settings.ts';
import {duel} from './fixtures.ts';
import {translator} from '../public/i18n.js';
import {checkKeyboard} from './keyboard.mjs';

test('only the display plays all nine M4As, reshuffles, and remembers mute', {timeout:45000},async t=>{
  const origin='http://127.0.0.1:18099';
  const server=createPortal(origin,'music',games).listen(18099,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required','--mute-audio']});
  t.after(async()=>{await browser.close();server.close()});
  const tv=await browser.newPage({locale:'en-US'});
  tv.setDefaultTimeout(6000);
  const phone=await browser.newPage();
  const errors=[],phoneMusic=[];
  tv.on('pageerror',e=>errors.push(e.message));
  tv.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text())});
  phone.on('request',req=>{if(req.url().startsWith(origin+'/music'))phoneMusic.push(req.url())});
  // Let the browser apply autoplay policy before Playwright evaluates anything on the TV.
  await Promise.all([tv.waitForRequest(req=>req.resourceType()==='media'),tv.goto(origin)]);
  await tv.locator('#music[aria-pressed=false]').waitFor();
  await phone.goto(await tv.locator('.invite a').getAttribute('href'));
  await phone.locator('#nickname').fill('Leo');
  await phone.locator('form .primary').click();
  await phone.locator('.waiting').waitFor();
  await tv.locator('#music[aria-pressed=false]').waitFor();
  await tv.locator('.card').click();
  await tv.locator('.lobby').waitFor();
  const audio=tv.locator('audio');
  const played=[];
  for(let i=0;i<10;i++){
    await tv.waitForFunction(last=>{
      const a=document.querySelector('audio');
      return a.currentSrc!==last && !a.paused && a.currentTime>0 && a.readyState>=2;
    },played.at(-1));
    played.push(await audio.evaluate(a=>a.currentSrc));
    if(i<9) await audio.evaluate(a=>a.currentTime=a.duration-0.18);
  }
  assert.equal(new Set(played.slice(0,9)).size,9);
  assert.notEqual(played[8],played[9]);
  await tv.locator('[data-act=games]').click();
  await tv.locator('.card').waitFor();
  assert.equal(await audio.evaluate(a=>a.currentSrc),played[9]);
  await tv.locator('#music').click();
  assert.ok(await audio.evaluate(a=>a.paused));
  await tv.reload();
  await tv.locator('#music[aria-pressed=false]').waitFor();
  await tv.locator('.card').click();
  await tv.locator('.lobby').waitFor();
  assert.ok(await audio.evaluate(a=>a.paused && !a.currentSrc));
  await tv.locator('#music').click();
  await tv.locator('#music[aria-pressed=true]').waitFor();
  tv.once('dialog',d=>d.accept());
  await tv.locator('[data-act=end]').click();
  await tv.locator('.center h1').waitFor();
  assert.equal(await audio.count(),0);
  assert.deepEqual(phoneMusic,[]);
  assert.deepEqual(errors,[]);
});

test('TV sessions, live EN/PL changes, avatar race, browsing and separate displays', {timeout:70000},async t=>{
  const origin='http://127.0.0.1:18098';
  const game={...duel,id:'draw-and-guess',max:8,defaults,settings};
  const server=createPortal(origin,'platform',[game]).listen(18098,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome'});
  t.after(async()=>{await browser.close();server.close()});
  const errors=[];
  const frames=[];
  async function open(path,locale,phone=false){
    const p=await browser.newPage({locale,viewport:phone?{width:390,height:844}:{width:1440,height:810},hasTouch:phone,isMobile:phone});
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    p.on('websocket',socket=>frames.push(socket));
    p.setDefaultTimeout(4500);
    await p.goto(origin+path);
    return p;
  }
  const tv=await open('/','en-US');
  const pl=await open('/','pl-PL');
  const code=await tv.locator('.game-code').textContent();
  assert.notEqual(await pl.locator('.game-code').textContent(),code);
  const invite=await tv.locator('.invite a').getAttribute('href');
  const shot=async(p,id)=>{if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW+'/'+id+'.png'})};
  await shot(tv,'home-en');
  await shot(pl,'home-pl');
  const p1=await open(invite.slice(origin.length),'pl-PL',true);
  const p2=await open('/join','en-US',true);
  await checkKeyboard(p2,'#code','.entry input,.entry nav,.entry label');
  await shot(p2,'code');
  await p2.locator('#code').fill(code);
  await p2.locator('#code').press('Enter');
  for(const [i,p] of [p1,p2].entries()){
    await p.getByLabel('Nickname').fill('Adam'+i);
    assert.equal(await p.locator('#language').count(),0);
  }
  await shot(p1,'join-en');
  await checkKeyboard(p1,'#nickname','.entry .edit,.entry input,.entry nav');
  await p1.locator('form .primary').tap();
  await p1.locator('.waiting').waitFor();
  await p2.getByText('Already taken').waitFor();
  await p2.locator('.edit').tap();
  await p2.locator('[data-act="pick-9"]').tap();
  await shot(p2,'picker-en');
  await p2.locator('[data-act=save]').tap();
  await p2.locator('form .primary').tap();
  await p2.locator('.waiting').waitFor();
  const p3=await open('/join','pl-PL',true);
  await p3.locator('#code').fill(code);
  await p3.locator('#code').press('Enter');
  await p3.locator('#nickname').fill('Łucja');
  await tv.locator('[data-act=lang-pl]').click();
  for(const p of [tv,p1,p2,p3]) await p.locator('html[lang=pl]').waitFor({state:'attached'});
  assert.equal(await p3.locator('#nickname').inputValue(),'Łucja');
  assert.ok(await p3.locator('#nickname').evaluate(el=>el===document.activeElement));
  await shot(p3,'join-pl');
  await p1.locator('.edit').tap();
  await shot(p1,'picker-pl');
  await p1.locator('[data-act=pick-2]').tap();
  await p1.locator('[data-act=save]').tap();
  await tv.locator('.a2').waitFor();
  const connections=frames.length;
  for(const lang of ['pl','en']){
    if(lang==='en') {
      await tv.locator('[data-act=lang-en]').click();
      await tv.locator('html[lang=en]').waitFor({state:'attached'});
    }
    await tv.locator('.card').click();
    await tv.locator('.lobby').waitFor();
    await p1.locator('.summary').waitFor();
    await shot(tv,'lobby-'+lang);
    await shot(p1,'wait-'+lang);
    await tv.locator('[data-act=games]').click();
    await tv.locator('.card').waitFor();
    assert.equal(await tv.locator('.game-code').textContent(),code);
    await p1.locator('.waiting:not(:has(.summary))').waitFor();
  }
  assert.equal(frames.length,connections);
  await tv.reload();
  assert.equal(await tv.locator('.game-code').textContent(),code);
  await p1.reload();
  await p1.locator('.identity .a2').waitFor();
  assert.equal(await tv.locator('.seat:not(.empty)').count(),2);
  assert.equal(await pl.locator('.seat:not(.empty)').count(),0);
  // Reuse the tab as a phone camera does, including from an ended session.
  await p1.goto(invite);
  await p1.locator('.identity .a2').waitFor();
  assert.equal(await tv.locator('.seat:not(.empty)').count(),2);
  await p1.goto(await pl.locator('.invite a').getAttribute('href'));
  await p1.locator('#nickname').fill('Mia');
  await p1.locator('form .primary').tap();
  await p1.locator('.waiting').waitFor();
  pl.once('dialog',d=>d.accept());
  await pl.locator('[data-act=end]').click();
  await p1.locator('.center a[href="/join"]').waitFor();
  await p1.goto(invite);
  await p1.locator('#nickname').waitFor();
  await tv.locator('.card').click();
  await tv.locator('[data-act=settings]').click();
  await tv.setViewportSize({width:390,height:844});
  await tv.waitForFunction(()=>document.querySelector('main').getBoundingClientRect().height===844);
  await checkKeyboard(tv,'#rounds','#rounds,.stepper button,.preferences header');
  await tv.setViewportSize({width:1440,height:810});
  await tv.locator('[data-act=cancel]').click();
  await tv.locator('[data-act=games]').click();
  await tv.locator('.shelf').waitFor();
  const bundle=await (await fetch(origin+'/catalog.json')).json();
  const tr=translator(bundle,'pl');
  assert.deepEqual([1,2,5,12,22].map(count=>tr('count',{count})),['1 gracz','2 graczy','5 graczy','12 graczy','22 graczy']);
  for(const count of [1,2,5]) {
    await tv.evaluate(count=>{
      const shelf=document.querySelector('.shelf');
      while(shelf.children.length<count) shelf.append(shelf.firstElementChild.cloneNode(true));
      shelf.lastElementChild.scrollIntoView({inline:'end'});
    },count);
    const rail=await tv.locator('.rail').boundingBox();
    const card=await tv.locator('.card').last().boundingBox();
    assert.ok(rail.x>=0 && rail.x+rail.width<=card.x && card.x+card.width<=1440);
  }
  assert.deepEqual(errors,[]);
});
