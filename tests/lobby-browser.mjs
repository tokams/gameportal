import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {liveOrigin} from './live.mjs';

test('pan, mirror, picker draft, one camera handoff and same-room reload',{timeout:60000},async t=>{
  const origin=liveOrigin??'http://127.0.0.1:18253';
  if(!liveOrigin){
    const server=createPortal(origin,'pan',games).listen(18253,'127.0.0.1');
    t.after(()=>server.close());
  }
  const browser=await chromium.launch({channel:'chrome'});
  t.after(()=>browser.close());
  const tv=await browser.newPage({viewport:{width:1600,height:900},locale:'pl'});
  const errors=[],applies=[],messages=[],scripts=[];
  tv.on('pageerror',e=>errors.push(e.message));
  tv.on('websocket',ws=>ws.on('framesent',({payload})=>{
    const a=JSON.parse(payload);
    if(a.type==='apply')applies.push(a.settings);
  }));
  tv.setDefaultTimeout(9000);
  const button=id=>tv.locator('[data-act='+id+']');
  await tv.goto(origin);
  await tv.locator('.portal-art').waitFor();
  const code=await tv.locator('.game-code').textContent();
  const original=await tv.locator('.portal-art').elementHandle();
  const header=await tv.locator('.top').elementHandle();
  const portalAt=async x=>tv.waitForFunction(x=>{
    const box=document.querySelector('.gate').getBoundingClientRect();
    return Math.abs(box.width-box.height)<1&&Math.abs(box.x+box.width/2-x)<.5;
  },x);
  await tv.click('[data-game=category-rush]');
  await portalAt(1368);
  assert.ok(await original.evaluate(el=>el.isConnected));
  assert.ok(await header.evaluate(el=>el.isConnected));
  await button('enlarge').click();
  const invitation=await tv.locator('.invite a').getAttribute('href');
  const qr=await tv.locator('.invite .plain-qr').getAttribute('src');
  await tv.keyboard.press('Escape');
  await button('categories').click();
  await tv.click('#clear');
  assert.ok(await tv.locator('#apply').isDisabled());
  await tv.click('#pick-city');

  const phone=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
  phone.on('pageerror',e=>errors.push(e.message));
  phone.on('request',r=>{if(r.resourceType()==='script')scripts.push(new URL(r.url()).pathname);});
  phone.on('websocket',ws=>ws.on('framesent',({payload})=>messages.push(JSON.parse(payload).type)));
  phone.setDefaultTimeout(10000);
  // Feed the real room's plain matrix through a canvas video track, with native detection disabled.
  await phone.addInitScript(()=>{
    delete globalThis.BarcodeDetector;
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false)throw Error('Unexpected microphone request');
      const c=document.createElement('canvas');
      c.width=c.height=600;
      const ctx=c.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      window.paint=async src=>{
        const img=new Image();
        img.src=src;
        await img.decode();
        ctx.drawImage(img,0,0,600,600);
      };
      const stream=c.captureStream(12);
      window.camera=stream.getVideoTracks()[0];
      return stream;
    };
  });
  await phone.goto(origin);
  await phone.waitForFunction(()=>window.camera?.readyState==='live');
  assert.equal(phone.url(),origin+'/join');
  assert.deepEqual(messages,[]);
  await phone.setViewportSize({width:390,height:844});
  await phone.evaluate(src=>window.paint(src),qr);
  if(liveOrigin){
    await phone.locator('#nickname').waitFor();
    assert.deepEqual(messages.filter(x=>x==='resolve'),['resolve']);
  }else{
    // Loopback invitations use HTTP, which the scanner must refuse.
    await phone.locator('.camera [role=status]').filter({hasText:/Aim at/}).waitFor();
    await phone.locator('#code').fill('12345678');
    assert.ok(await phone.locator('form button').isDisabled());
    assert.equal(await phone.evaluate(()=>window.camera.readyState),'ended');
    await phone.locator('#code').fill(code);
    await phone.press('#code','Enter');
    await phone.locator('#nickname').waitFor();
    assert.deepEqual(messages.filter(x=>x==='code'),['code']);
  }
  assert.ok(scripts.includes('/jsqr.js'));
  assert.ok(!scripts.includes('/portal-host.js'));
  await phone.fill('#nickname','Iga');
  await phone.click('form .primary');
  await phone.locator('.waiting').waitFor();
  await tv.locator('.seat').waitFor();
  assert.equal(await tv.locator('#pick-city').getAttribute('aria-pressed'),'true');
  await tv.click('#apply');
  await tv.locator('#rush-categories:focus').waitFor();
  assert.deepEqual(applies.map(s=>s.categories),[['city']]);
  await button('gear').click();
  await button('mirror').click();
  await portalAt(232);
  await tv.keyboard.press('Escape');
  await tv.locator('[data-game=category-rush]:focus').waitFor();
  await tv.click('[data-game=tower-drop]');
  await portalAt(232);
  assert.ok(await original.evaluate(el=>el.isConnected));
  assert.equal(await tv.locator('.game-code').textContent(),code);
  await button('enlarge').click();
  assert.ok(await tv.locator('.invite a').getAttribute('href')===invitation);
  await phone.reload();
  await phone.locator('.waiting').waitFor();
  assert.equal(await phone.evaluate(()=>!!window.camera),false);
  assert.equal(messages.filter(x=>x==='resume').length,1);
  assert.deepEqual(errors,[]);
  await tv.keyboard.press('Escape');
  await button('gear').click();
  await button('end').click();
  await tv.click('#approve');
  await tv.locator('.join-link').waitFor();
});
