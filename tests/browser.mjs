import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { createPortal } from '../server/main.ts';
import {checkKeyboard} from './keyboard.mjs';
import {liveOrigin as live} from './live.mjs';

const paper = [255,255,255,255], ink = [23,24,43,255];
function waitForPixel(page, rgba, x = .5, y = .5) {
  return page.waitForFunction(({rgba,x,y}) => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return false;
    const pixel = canvas.getContext('2d').getImageData(canvas.width*x,canvas.height*y,1,1).data;
    return pixel.every((value,i) => value === rgba[i]);
  }, {rgba,x,y});
}

// Sample the composited image too. Browser darkening can change what the TV shows.
async function visibleBoard(page) {
  const {width,height,data} = PNG.sync.read(await page.locator('canvas').screenshot());
  return (x,y) => {
    const i = (Math.floor(y*height)*width + Math.floor(x*width))*4;
    return [...data.subarray(i,i+4)];
  };
}

import {games} from '../server/registry.ts';
import {hintValue} from '../public/controls.js';
test('hinted input preserves diacritics and punctuation and enforces pasted word boundaries',()=>{
  assert.equal(hintValue('sto\u0301ł','____','pl').answer,'stół');
  assert.equal(hintValue('frenchrevolution','______ __________','en').answer,'french revolution');
  assert.equal(hintValue('frenchrevolution','______ __________','en',true),null);
  assert.equal(hintValue('French   Revolution','______ __________','en',true).complete,true);
  assert.equal(hintValue("it's","__’_",'en',true).complete,true);
  assert.equal(hintValue('wrong!','_____','en'),null);
});
for (const [lang,hints] of [['en',false],['pl',true],['pl',false],['en',true]]) {
test('QR, code, drawing, keyboard, reconnect, two turns and replay '+lang+' hints='+hints, {timeout:90000}, async t => {
  const origin = live ?? 'http://127.0.0.1:18095';
  const server = !live && createPortal(origin, 'browser-test',games).listen(18095, '127.0.0.1');
  const browser = await chromium.launch({channel:'chrome'});
  t.after(async () => { await browser.close(); if(server) server.close(); });
  const failures = [];
  const sent = new Map();
  const phone = { hasTouch:true, isMobile:true, viewport:{width:390,height:844} };
  async function open(url, options = {}) {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(12500);
    page.on('pageerror', error => {console.error(error);failures.push(error.message)});
    page.on('request', request => {
      if (request.url().startsWith(origin+'/fjord-run/')) failures.push('Unexpected demo load on '+page.url());
    });
    page.on('console', msg => { if (msg.type() === 'error') failures.push(msg.location().url+' '+msg.text()); });
    sent.set(page, []);
    page.on('websocket', socket => socket.on('framesent', frame => sent.get(page).push(JSON.parse(frame.payload))));
    await page.goto(url);
    return page;
  }

  async function touch(page) {
    const cdp = await page.context().newCDPSession(page);
    return (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
      type:'touch'+type, touchPoints:points.map(([x,y],id) => ({x,y,id})),
    });
  }
  const shot=async(p,n)=>{if(process.env.PREVIEW)await p.screenshot({animations:'disabled',path:process.env.PREVIEW+'/'+n+'-'+lang+(hints?'-hints':'')+'.png'})};
  const remote = await open(origin,phone);
  await remote.locator('.scanner #code').waitFor();
  assert.equal(remote.url(),origin+'/join');
  assert.equal(sent.get(remote).length,0);
  await remote.locator('.display-link').tap();
  await remote.locator('.card').first().waitFor();
  await shot(remote,'small-home');
  const swipe = await touch(remote);
  const bounds = () => remote.evaluate(() => [
    window.scrollX, window.scrollY, visualViewport.offsetTop, document.querySelector('.card').getBoundingClientRect().top,
  ]);
  await remote.locator('.card:focus').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  const before = await bounds();
  for (const [from,to] of [[735,100],[100,735]]) {
    await swipe('Start',[75,from]);
    await swipe('Move',[81,to]);
    assert.deepEqual(await bounds(),before);
    await swipe('End');
  }
  const end=async p=>{
    await p.locator('[data-act=gear]').click();
    await p.locator('[data-act=end]').click();
    await p.locator('#approve').click();
    await p.locator('.center h1').waitFor();
  };
  await end(remote);
  const tv = await open(origin, {colorScheme:'dark',locale:lang,viewport:{width:1440,height:810}});
  const display = await tv.context().newCDPSession(tv);
  await display.send('Emulation.setAutoDarkModeOverride', {enabled:true});
  const code=await tv.locator('.game-code').textContent();
  assert.match(code,/^\d{3} \d{3}$/);
  await tv.locator('[data-act=gear]').click();
  await tv.locator('[data-act=plain]').click();
  const qr=PNG.sync.read(await tv.locator('.plain-qr').screenshot());
  const link=jsQR(new Uint8ClampedArray(qr.data),qr.width,qr.height).data;
  assert.equal(link,await tv.locator('.invite a').getAttribute('href'));
  await tv.locator('[data-act=back]').click();
  const players=[];
  for(const name of ['Mia','Leo']){
    const page=await open(name==='Mia'?link:origin+'/join',{...phone,locale:lang==='en'?'pl':'en'});
    players.push(page);
    if(name==='Leo'){
      await page.locator('#code').fill(code);
      await page.locator('#code').press('Enter');
    }
    await page.locator('#nickname').fill(name);
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    await page.locator('form .primary').tap();
    await page.locator('.waiting').waitFor();
    await tv.getByText(name,{exact:true}).waitFor();
  }
  await tv.locator('.card').last().focus();
  await tv.keyboard.press('ArrowRight');
  await tv.keyboard.press('Enter');
  for(let i=0;i<2;i++)await tv.click('#draw-roundsMinus');
  if(hints)await tv.click('#draw-hintsPlus');
  await tv.click('#draw-categoryMinus');
  await tv.locator('[data-row=rounds] output').filter({hasText:'2'}).waitFor();
  await shot(tv,'settings');
  await tv.locator('[data-act=start]').click();
  const index = await Promise.race(players.map(async(p,i)=>{await p.locator('.offer').waitFor();return i;}));
  const artist=players[index],guesser=players[1-index];
  for(let i=0;i<3;i++){
    const first=await artist.locator('.offer h1').textContent();
    await artist.locator('[data-act=swap]').tap();
    await artist.waitForFunction(word=>document.querySelector('.offer h1').textContent!==word,first);
  }
  await shot(artist,'offer');
  const answer=await artist.locator('.offer h1').textContent();
  await artist.reload();
  assert.equal(await artist.locator('.offer h1').textContent(),answer);
  await artist.locator('[data-act=accept]').tap();
  await tv.locator('canvas').waitFor();
  assert.equal(await tv.locator('.game-code, .aperture, .plain-qr').count(),0);
  assert.equal(await tv.locator('.mask').count(),Number(hints));
  if(hints) {
    // Automatic darkening can turn a bright underline almost black on the TV.
    const {data}=PNG.sync.read(await tv.locator('.mask i').first().screenshot());
    assert.ok(data.some((value,i)=>i%4===1 && value>190 && data[i+1]>160),'Visible letter slot');
  }
  await shot(guesser,'guess');
  await checkKeyboard(guesser,'#guess','.guess .identity,.answer,#guess,.mask i');
  await shot(artist,'artist');
  const surface = artist.locator('canvas');
  const drag = await touch(artist);
  const rect = await surface.boundingBox();
  const at = (x,y) => [rect.x+x*rect.width,rect.y+y*rect.height];
  assert.deepEqual((await visibleBoard(tv))(.5,.5),paper);
  assert.ok(await artist.locator('[data-op=undo]').isDisabled());
  await drag('Start',at(.1,.1));
  await drag('Start',at(.1,.1),at(.5,.5));
  await drag('Move',at(.1,.05),at(.5,.51));
  await drag('Cancel');
  await waitForPixel(artist,paper);
  assert.equal(await artist.evaluate(() => scrollY),0);
  await drag('Start',at(.01,.01));
  await drag('Move',at(.99,.99));
  await waitForPixel(tv,ink);
  await drag('End');
  await drag('Start',at(.75,.5));
  for(let i=1;i<=24;i++) {
    const angle = i*Math.PI/12;
    await drag('Move',at(.5+.25*Math.cos(angle),.5+.25*Math.sin(angle)));
  }
  await drag('End');
  const pens = [
    ['red',.2,[227,49,66,255]], ['blue',.4,[24,86,217,255]], ['green',.6,[0,132,90,255]],
  ];
  await artist.locator('[data-size="14"]').tap();
  for (const [color,x,rgba] of pens) {
    await artist.locator('[data-color="'+color+'"]').tap();
    await drag('Start',at(x,.85));
    await drag('End');
    await waitForPixel(tv,rgba,x,.85);
  }
  for (const page of [tv,artist]) {
    const pixel = await visibleBoard(page);
    assert.deepEqual(pixel(.1,.5),paper);
    assert.deepEqual(pixel(.5,.5),ink);
    for (const [color,x,rgba] of pens) assert.deepEqual(pixel(x,.85),rgba,color);
  }
  await shot(tv,'tv');
  await tv.locator('[data-act=requestExit]').click();
  await artist.locator('.decision').waitFor();
  await guesser.locator('.decision').waitFor();
  await shot(tv,'exit');
  await tv.locator('[data-act=cancelExit]').click();
  await waitForPixel(tv,ink);
  await artist.locator('[data-color=white]').tap();
  await drag('Start', at(.5,.5));
  await drag('End');
  await waitForPixel(tv,paper);
  await artist.locator('[data-op=undo]').tap();
  await waitForPixel(tv,ink);
  await artist.locator('[data-op=clear]').tap();
  await artist.locator('#decline').tap();
  await waitForPixel(artist,ink);
  await artist.locator('[data-op=clear]').tap();
  await artist.locator('#approve').tap();
  await waitForPixel(tv,paper);
  await artist.locator('[data-op=undo]').tap();
  await waitForPixel(tv,ink);
  await artist.setViewportSize({width:844,height:390});
  await artist.waitForFunction(()=>document.querySelector('main').getBoundingClientRect().height===390);
  await waitForPixel(artist,ink);
  const rotated = await surface.boundingBox();
  assert.equal(rotated.width,rotated.height);
  assert.ok(rotated.y >= 0 && rotated.y+rotated.height <= 390);
  await artist.context().setOffline(true);
  await tv.locator('.center time').waitFor();
  await artist.context().setOffline(false);
  await artist.reload();
  await waitForPixel(artist,ink);
  assert.deepEqual((await visibleBoard(tv))(.1,.5),paper);
  assert.equal(await artist.locator('h1 b').textContent(),answer);
  const guesses=()=>sent.get(guesser).filter(v=>v.input?.type==='guess');
  const input=guesser.locator('#guess');
  await input.tap();
  await input.fill('A');
  if(hints) assert.equal(await guesser.locator('.mask i').first().textContent(),'A');
  else assert.equal(await input.evaluate(el=>getComputedStyle(el).textAlign),'left');
  await shot(guesser,'typing');
  await input.fill('');
  const wrong=answer.replace(/\p{L}/gu,'X');
  if(hints) {
    await input.fill(wrong+'X');
    assert.equal(await input.inputValue(),'');
    await input.evaluate((el,text)=>{
      el.dispatchEvent(new CompositionEvent('compositionstart'));
      el.value=text;
      el.dispatchEvent(new InputEvent('input',{isComposing:true}));
    },wrong);
    assert.equal(guesses().length,0);
    await input.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend')));
  }
  if(!hints) {
    await input.fill(wrong);
    assert.equal(guesses().length,0);
    await input.press('Enter');
  }
  await guesser.waitForFunction(()=>document.querySelector('#guess')?.value==='');
  assert.equal(guesses().length,1);
  assert.ok(await input.evaluate(el=>el===document.activeElement));
  await input.fill(answer.toLocaleLowerCase(lang));
  if(!hints) await guesser.locator('.submit').tap();
  await tv.locator('.tv footer b').waitFor();
  await waitForPixel(tv,ink);
  await shot(tv,'result');
  await guesser.locator('[data-act=accept]').tap();
  const second=await guesser.locator('.artist h1 b').textContent();
  assert.notEqual(second,answer);
  await waitForPixel(tv,paper);
  await artist.locator('#guess').fill(second);
  if(!hints) await artist.locator('#guess').press('Enter');
  await tv.locator('.scores').waitFor();
  await shot(tv,'scores');
  assert.equal(await tv.locator('.scores h1').textContent(),lang==='en'?'You solved 2 of 2':'Odgadnięte hasła: 2 z 2');
  await tv.locator('[data-act=start]').click();
  await tv.locator('.choosing').waitFor();
  const late=await open(origin+'/join',phone);
  await late.locator('#code').fill(code);
  await late.locator('#code').press('Enter');
  await late.locator('.center h2').waitFor();
  await shot(late,'waiting');
  await tv.locator('[data-act=requestExit]').click();
  await tv.locator('.decision').waitFor();
  await tv.reload();
  await tv.locator('[data-act=confirmExit]').click();
  await late.locator('#nickname').waitFor();
  await tv.locator('[data-act=enlarge]').click();
  assert.equal(await tv.locator('.invite a').getAttribute('href'),link);
  await tv.locator('[data-act=back]').click();
  assert.equal(await tv.locator('.game-code').textContent(),code);
  await end(tv);
  await artist.locator('.center h1').waitFor();
  assert.deepEqual(failures,[]);
});
}
