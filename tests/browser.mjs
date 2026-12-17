import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { createPortal } from '../server/main.ts';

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

test('catalog and game code entry, QR, live drawing, keyboard, two turns and replay', {timeout:90000}, async t => {
  const origin = 'http://127.0.0.1:18095';
  const server = createPortal(origin, 'browser-test').listen(18095, '127.0.0.1');
  const browser = await chromium.launch({channel:'chrome'});
  t.after(async () => { await browser.close(); server.close(); });
  const failures = [];
  const sent = new Map();
  const phone = { hasTouch:true, isMobile:true, viewport:{width:390,height:844} };
  async function open(url, options = {}) {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(12500);
    page.on('pageerror', error => failures.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') failures.push(msg.text()); });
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
  const remote = await open(origin,phone);
  const swipe = await touch(remote);
  const bounds = () => remote.evaluate(() => [
    window.scrollX, window.scrollY, visualViewport.offsetTop, document.querySelector('.card').getBoundingClientRect().top,
  ]);
  const before = await bounds();
  for (const [from,to] of [[735,100],[100,735]]) {
    await swipe('Start',[75,from]);
    await swipe('Move',[81,to]);
    assert.deepEqual(await bounds(),before);
    await swipe('End');
  }
  await remote.locator('.card').tap();
  await remote.getByText('Host game').tap();
  await remote.locator('.invite a').waitFor();
  const otherCode = await remote.locator('.game-code').textContent();
  const direct = await open(origin, phone);
  await direct.getByText('Join game').tap();
  await direct.getByLabel('Game code').fill(otherCode.replace(' ',''));
  await direct.getByLabel('Game code').press('Enter');
  assert.ok(await direct.locator('#nickname').evaluate(el => el === document.activeElement));
  await direct.locator('#nickname').fill('Kai');
  await direct.getByText('Join',{exact:true}).tap();
  await remote.getByText('Kai').waitFor();
  const tv = await open(origin, {colorScheme:'dark'});
  const display = await tv.context().newCDPSession(tv);
  await display.send('Emulation.setAutoDarkModeOverride', {enabled:true});
  await tv.keyboard.press('ArrowRight');
  await tv.keyboard.press('Enter');
  await tv.getByText('Host game').waitFor();
  await tv.keyboard.press('ArrowDown');
  assert.ok(await tv.getByText('Join with code').evaluate(el => el === document.activeElement));
  await tv.keyboard.press('ArrowUp');
  await tv.keyboard.press('Enter');
  const qr = PNG.sync.read(await tv.locator('.invite img').screenshot());
  const link = jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height).data;
  assert.equal(link, await tv.locator('.invite a').getAttribute('href'));
  assert.notEqual(link, await remote.locator('.invite a').getAttribute('href'));
  const code = await tv.locator('.game-code').textContent();
  assert.match(code,/^\d{3} \d{3}$/);
  assert.notEqual(code,otherCode);
  remote.once('dialog', d => d.accept());
  await remote.getByText('Exit to catalog').tap();
  await direct.getByText('Room closed').waitFor();
  const players = [];
  for (const name of ['Mia','Leo']) {
    const page = await open(name === 'Mia' ? link : origin,phone);
    players.push(page);
    if (name === 'Leo') {
      await page.locator('.card').tap();
      await page.getByText('Join with code').tap();
      const digits = page.getByLabel('Game code');
      await digits.fill(otherCode);
      await page.locator('#nickname').fill(name);
      await page.getByText('Join',{exact:true}).tap();
      await page.getByText(/Code not found/).waitFor();
      assert.equal(await page.locator('#nickname').inputValue(),name);
      await digits.fill(code);
    } else await page.locator('#nickname').fill(name);
    await page.getByText('Join',{exact:true}).tap();
    await page.getByText('Watch the TV').waitFor();
    if (name === 'Leo') {
      await page.reload();
      await page.getByText('Watch the TV').waitFor();
    }
    await tv.getByText(name,{exact:true}).waitFor();
    assert.equal(await tv.getByText('Start',{exact:true}).isEnabled(), players.length === 2);
  }
  await tv.getByText('Start',{exact:true}).click();
  await tv.locator('canvas').waitFor();
  const index = await Promise.race(players.map(async (p,i) => {await p.locator('.artist').waitFor();return i;}));
  const artist = players[index], guesser = players[1-index];
  const answer = await artist.locator('h1 b').textContent();
  const surface = artist.locator('canvas');
  const drag = await touch(artist);
  const rect = await surface.boundingBox();
  const at = (x,y) => [rect.x+x*rect.width,rect.y+y*rect.height];
  assert.deepEqual((await visibleBoard(tv))(.5,.5),paper);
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
  await artist.getByLabel('Thick').tap();
  for (const [color,x,rgba] of pens) {
    await artist.getByLabel(color,{exact:true}).tap();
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
  await artist.getByText('Eraser').tap();
  await drag('Start', at(.5,.5));
  await drag('End');
  await waitForPixel(tv,paper);
  await artist.getByText('Undo').tap();
  await waitForPixel(tv,ink);
  artist.once('dialog', dialog => dialog.accept());
  await artist.getByText('Clear').tap();
  await waitForPixel(tv,paper);
  await artist.getByText('Undo').tap();
  await waitForPixel(tv,ink);
  await artist.setViewportSize({width:844,height:390});
  await waitForPixel(artist,ink);
  const rotated = await surface.boundingBox();
  assert.equal(rotated.width,rotated.height);
  assert.ok(rotated.y >= 0 && rotated.y+rotated.height <= 390);
  await artist.context().setOffline(true);
  await tv.getByText('Game paused').waitFor();
  await artist.context().setOffline(false);
  await artist.reload();
  await waitForPixel(artist,ink);
  assert.deepEqual((await visibleBoard(tv))(.1,.5),paper);
  assert.equal(await artist.locator('h1 b').textContent(),answer);
  const guesses = () => sent.get(guesser).filter(v=>v.type==='guess');
  const input = guesser.locator('#guess');
  await input.tap();
  await input.fill('X'.repeat(answer.length + 1));
  assert.equal(await input.inputValue(),'');
  await input.pressSequentially('X'.repeat(answer.length-1));
  assert.equal(guesses().length,0);
  await input.pressSequentially('X');
  await guesser.getByText('Try again').waitFor();
  assert.equal(guesses().length,1);
  assert.equal(await input.inputValue(),'');
  assert.ok(await input.evaluate(el => el === document.activeElement));
  await input.fill(answer.toLowerCase());
  await tv.getByText(/got it!/).waitFor();
  await waitForPixel(tv,ink);
  await artist.locator('#guess').waitFor();
  const second = await guesser.locator('h1 b').textContent();
  assert.notEqual(second,answer);
  await waitForPixel(tv,paper);
  await artist.locator('#guess').fill(second);
  await tv.getByText('You solved 2 of 2').waitFor();
  await tv.getByText('Play again').click();
  await tv.locator('.countdown').waitFor();
  await tv.locator('canvas').waitFor();
  tv.once('dialog', dialog => dialog.accept());
  await tv.getByText('Lobby').click();
  await tv.getByText('2 players connected').waitFor();
  assert.notEqual(await tv.locator('.invite a').getAttribute('href'),link);
  assert.notEqual(await tv.locator('.game-code').textContent(),code);
  tv.once('dialog', dialog => dialog.accept());
  await tv.getByText('Exit to catalog').click();
  await tv.locator('.card').waitFor();
  await artist.getByText('Room closed').waitFor();
  assert.deepEqual(failures,[]);
});
