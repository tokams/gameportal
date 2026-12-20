import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {checkTargets} from './keyboard.mjs';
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
  const landscape=await tv.locator('.landscape>img').elementHandle();
  await landscape.evaluate(img=>img.decode());
  const [path]=await Promise.all([tv.evaluate(async()=>{
    const terrain=document.querySelector('.landscape>img'),portal=document.querySelector('.gate');
    const logo=document.querySelector('.top .brand'),origin=logo.getBoundingClientRect();
    const frames=[];
    const end=performance.now()+9000;
    do{
      await new Promise(requestAnimationFrame);
      const world=terrain.getBoundingClientRect(),ring=portal.getBoundingClientRect();
      const brand=logo.getBoundingClientRect();
      const x=ring.left+ring.width/2;
      frames.push({x,scale:ring.width/world.width,aligned:
        Math.abs(world.left+world.width/2-x)<.5&&Math.abs(world.top+world.height/2-ring.top-ring.height/2)<.5&&
        world.left<=0&&world.right>=innerWidth&&world.top<=0&&world.bottom>=innerHeight&&
        brand.left===origin.left&&brand.top===origin.top});
      if(Math.abs(x-1368)<.5)break;
    }while(performance.now()<end);
    return frames;
  }),tv.click('[data-game=category-rush]')]);
  assert.ok(path.some(f=>f.x>801&&f.x<1367),'the camera moves through intermediate views');
  assert.ok(path.every(f=>f.aligned&&Math.abs(f.scale-path[0].scale)<.0001),'the terrain follows the ring while the header stays fixed');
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
      window.paint=async (src,size)=>{
        const img=new Image();
        img.src=src;
        await img.decode();
        ctx.fillRect(0,0,600,600);
        ctx.drawImage(img,(600-size)/2,(600-size)/2,size,size);
      };
      const stream=c.captureStream();
      // Start playback before displaying a code so the user can choose zoom first.
      ctx.fillStyle='white';
      ctx.fillRect(0,0,600,600);
      window.camera=stream.getVideoTracks()[0];
      return stream;
    };
  });
  await phone.goto(origin);
  await phone.waitForFunction(()=>window.camera?.readyState==='live');
  assert.equal(phone.url(),origin+'/join');
  assert.deepEqual(messages,[]);
  const zoom=phone.getByRole('group',{name:'Camera zoom'});
  await zoom.getByRole('button',{name:'1×',pressed:true}).waitFor();
  await checkTargets(phone,'.zoom button');
  const changeZoom=async level=>{
    await zoom.getByRole('button',{name:level+'×'}).tap();
    await zoom.getByRole('button',{name:level+'×',pressed:true}).waitFor();
    const ratio=await phone.locator('video').evaluate(el=>el.getBoundingClientRect().width/el.offsetWidth);
    assert.ok(Math.abs(ratio-level)<.03);
  };
  await changeZoom(4);
  await phone.setViewportSize({width:390,height:844});
  await checkTargets(phone,'.zoom button');
  await changeZoom(1);
  if(!liveOrigin){
    // A frame-filling QR must disappear from detection when the preview crops it.
    await phone.evaluate(src=>window.paint(src,600),qr);
    await phone.locator('.camera [role=status]').filter({hasText:/Aim at/}).waitFor();
    await changeZoom(2);
    await phone.locator('.camera [role=status]').filter({hasText:/Looking for/}).waitFor();
  }
  await changeZoom(3);
  const full=(await phone.locator('.lens').boundingBox()).height;
  const track=await phone.evaluateHandle(()=>window.camera);
  await phone.tap('#code');
  await phone.setViewportSize({width:390,height:285});
  await checkTargets(phone,'.lens,#code,form button');
  assert.ok((await phone.locator('.lens').boundingBox()).height<full);
  assert.ok(await zoom.isHidden());
  assert.equal(await track.evaluate(t=>t.readyState),'live');
  // Keyboard dismissal can resize the viewport without a native blur.
  await phone.setViewportSize({width:390,height:844});
  await zoom.getByRole('button',{name:'3×',pressed:true}).waitFor();
  assert.equal((await phone.locator('.lens').boundingBox()).height,full);
  assert.ok(await track.evaluate(t=>t===document.querySelector('video').srcObject.getVideoTracks()[0]));
  await phone.evaluate(src=>window.paint(src,200),qr);
  if(liveOrigin){
    await phone.locator('#nickname').waitFor();
    assert.deepEqual(messages.filter(x=>x==='resolve'),['resolve']);
  }else{
    // Loopback invitations use HTTP, which the scanner must refuse.
    await phone.locator('.camera [role=status]').filter({hasText:/Aim at/}).waitFor();
    await phone.locator('#code').fill('12345678');
    assert.ok(await phone.locator('form button').isDisabled());
    assert.equal(await track.evaluate(t=>t.readyState),'live');
    assert.ok(await zoom.isHidden());
    await phone.locator('#code').fill(code);
    await phone.tap('form button');
    await phone.locator('#nickname').waitFor();
    assert.deepEqual(messages.filter(x=>x==='code'),['code']);
    assert.equal(await track.evaluate(t=>t.readyState),'ended');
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
  assert.ok(await landscape.evaluate(el=>el.isConnected));
  await tv.emulateMedia({reducedMotion:'reduce'});
  await tv.keyboard.press('Escape');
  await tv.locator('[data-game=category-rush]:focus').waitFor();
  await tv.click('[data-game=tower-drop]');
  await portalAt(232);
  assert.equal(await landscape.evaluate(el=>el.parentElement.getAnimations().length),0);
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

test('TV loads only the compact scenery and can reverse a pan before settings appear',{timeout:35000},async t=>{
  const origin=liveOrigin??'http://127.0.0.1:18253';
  if(!liveOrigin){
    const server=createPortal(origin,'reverse',games).listen(18253,'127.0.0.1');
    t.after(()=>server.close());
  }
  const browser=await chromium.launch({channel:'chrome'});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:720},
    userAgent:'Mozilla/5.0 (Linux; Android 12; Chromecast) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'});
  page.setDefaultTimeout(9000);
  const textures=new Set();
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if(path.endsWith('.webp')&&path.includes('landscape'))textures.add(path);
  });
  await page.goto(origin);
  const card=page.locator('[data-game=tower-drop]');
  await card.waitFor();
  const painting=page.locator('.room .landscape>img');
  await painting.evaluate(img=>img.decode());
  assert.equal(await painting.evaluate(img=>img.naturalWidth),2560);
  assert.deepEqual([...textures],['/landscape-tv.webp']);
  await card.click();
  await page.waitForFunction(()=>{
    const box=document.querySelector('.gate').getBoundingClientRect();
    return box.width<330&&box.width>220;
  });
  await page.keyboard.press('Escape');
  await page.locator('[data-game=tower-drop]:focus').waitFor();
  await page.waitForFunction(()=>!document.querySelector('.landscape').getAnimations().length);
  const portal=await page.locator('.gate').boundingBox();
  assert.ok(Math.abs(portal.x+portal.width/2-640)<.1);
  assert.ok(await page.locator('.editor').evaluate(el=>el.inert));
  await page.click('[data-act=gear]');
  await page.click('[data-act=end]');
  await page.click('#approve');
  await page.locator('.join-link').waitFor();
});
