// Scan fixtures use reserved .example hosts. Startup uses the real loopback room.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {renderInvitation} from '../server/invitation-gif.ts';
import QRCode from 'qrcode';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import jsQR from 'jsqr';
import {encodeInvitation} from '../server/invitation-qr.ts';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';

const fixtures = ['gameportal.example','dev-gameportal.example','longer-invitation-domain-for-fallback-checks.example'].map(host => {
  const link = 'https://'+host+'/join#fj0nChvQEm-BJj3h.QemnyJ7SWPr35x3UCgC8b2mPyAZVA4dz';
  return {link,qr:encodeInvitation(link)};
});
const decode = data => {
  const png = PNG.sync.read(Buffer.from(data.split(',')[1],'base64'));
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
};

async function openBrowser(t) {
  const exe = process.env.CHROME_EXECUTABLE;
  const browser = await chromium.launch(exe?{executablePath:exe}:{channel:'chrome'});
  t.after(()=>browser.close());
  return browser;
}

test('Water loops through loading, then gives way to the swirl before the code settles', {timeout:45000}, async t=>{
  const origin='http://127.0.0.1:18126';
  const server=createPortal(origin,'orbit-opening',games).listen(18126,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await openBrowser(t);
  const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:1280,height:720}});
  page.setDefaultTimeout(10000);
  const catalog=Promise.withResolvers(), renderer=Promise.withResolvers();
  await page.route('**/catalog.json',async route=>{await catalog.promise; await route.continue()});
  const requests=[],workers=[],errors=[];
  page.on('worker',worker=>workers.push(worker.url()));
  page.on('pageerror',error=>errors.push(error.name));
  await page.route('**/invitation*.gif',async route=>{
    requests.push(route.request());
    await renderer.promise;
    await route.continue();
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const water=page.locator('.portal-current');
  const original=await water.elementHandle();
  const pool=page.locator('.portal-pool');
  const opening=await pool.boundingBox();
  async function moving(layer) {
    const initial=await layer.evaluate(el=>getComputedStyle(el).transform);
    await page.waitForFunction(({el,initial})=>getComputedStyle(el).transform!==initial,{el:layer,initial});
  }
  await moving(original);
  const waterLayer=await page.locator('.portal-water').elementHandle();
  await moving(waterLayer);
  const before=await pool.screenshot();
  await moving(original);
  assert.ok(!before.equals(await pool.screenshot()),'Loading water froze');
  catalog.resolve();
  await page.locator('.game-code').waitFor();
  assert.ok(await original.evaluate(el=>el.isConnected));
  const mounted=await pool.boundingBox();
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(mounted[key]-opening[key])<.1,'Subpixel portal alignment');
  assert.equal(await page.locator('.pattern').count(),0);
  await moving(original);
  await page.locator('[data-act=enlarge]').click();
  await page.locator('[data-act=plain]').click();
  const plain=page.locator('.plain-qr');
  assert.ok(decode(await plain.getAttribute('src'))===await page.locator('.invite a').getAttribute('href'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.ok(await original.evaluate(el=>el.isConnected));
  await page.evaluate(()=>{
    const foam=document.querySelector('.portal-current');
    window.handoff=new Promise(resolve=>{
      const observer=new MutationObserver(()=>{
        const qr=document.querySelector('.pattern');
        if(!qr)return;
        observer.disconnect();
        const fade=foam.getAnimations().find(a=>a.effect.getKeyframes().some(f=>f.opacity!==undefined));
        resolve({ready:qr.dataset.settled,fade:fade?.effect.getTiming().duration});
      });
      observer.observe(document.querySelector('.arcane'),{childList:true});
    });
  });
  renderer.resolve();
  await water.waitFor({state:'detached'});
  const handoff=await page.evaluate(()=>window.handoff);
  assert.notEqual(handoff.ready,'true','Loading skipped straight to the finished QR');
  assert.ok(handoff.fade>0 && handoff.fade<=250,'Expected a short fade');
  assert.ok(await waterLayer.evaluate(el=>el.isConnected),'Underlying water was replaced');
  await moving(waterLayer);
  const spray=await page.locator('.portal-spray').elementHandle();
  await moving(spray);
  assert.ok(await spray.evaluate(el=>el.offsetWidth>el.closest('.aperture').offsetWidth),
    'Spray does not reach beyond the portal');
  await page.locator('.pattern[data-settled=true]').waitFor();
  const image=await page.locator('img.pattern').elementHandle();
  assert.equal(await page.locator('.arcane canvas,video').count(),0);
  await page.locator('[data-act=enlarge]').click();
  await page.locator('[data-act=plain]').click();
  await page.keyboard.press('Escape');
  assert.ok(await image.evaluate(el=>el===document.querySelector('.expanded .pattern')));
  await page.keyboard.press('Escape');
  assert.deepEqual(requests.map(r=>r.url()),[origin+'/invitation-intro.gif',origin+'/invitation.gif']);
  const authorization=await requests[0].headerValue('authorization');
  assert.ok(authorization);
  const digits=await page.locator('.game-code').textContent();
  await page.reload();
  await page.locator('.pattern').waitFor();
  assert.notEqual(await page.locator('.pattern').getAttribute('data-settled'),'true','Reload skipped the swirl');
  assert.ok(await page.locator('.game-code').textContent()===digits,'Reload replaced the invitation');
  await page.locator('.pattern[data-settled=true]').waitFor();
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await page.locator('.portal-spray').waitFor({state:'detached'});
  await page.locator('.pattern').waitFor();
  assert.equal(await page.locator('.pattern').getAttribute('data-settled'),'true','Reconnect replayed the intro');
  await page.locator('[data-act=gear]').click();
  await page.locator('[data-act=reset]').click();
  await page.locator('#approve').click();
  await page.locator('.pattern:not([data-settled])').waitFor();
  assert.notEqual(await page.locator('.game-code').textContent(),digits,'Reset reused the old invitation');
  await page.locator('.pattern[data-settled=true]').waitFor();
  for(const url of ['/invitation.gif','/invitation-intro.gif']){
    assert.equal((await fetch(origin+url,{headers:{authorization}})).status,404);
    assert.equal((await fetch(origin+url)).status,404);
  }
  assert.deepEqual(workers,[]);
  assert.deepEqual(errors,[]);
  const quiet=await browser.newPage({reducedMotion:'reduce'});
  const phone=await browser.newPage({reducedMotion:'no-preference'});
  await quiet.goto(origin);
  await quiet.locator('.arcane > img').waitFor();
  await phone.goto(origin+'/join');
  await phone.locator('#code').waitFor();
  for(const p of [quiet,phone]) assert.equal(await p.locator('.portal-current,.portal-spray,.pattern').count(),0);
});

test('Default encoder preserves the existing URL, mask selection, ECC M and row order', () => {
  assert.deepEqual(fixtures.slice(0,2).map(v=>v.qr.length),[37,41]);
  assert.ok(fixtures[2].qr.length > 41);
  for (const {link,qr} of fixtures) {
    const m = QRCode.create(link,{errorCorrectionLevel:'M'}).modules;
    assert.deepEqual(qr,Array.from({length:m.size},(_,y)=>
      Array.from({length:m.size},(_,x)=>m.get(y,x))));
  }
});

test('The GIFs preserve the rotating arms, gradual landing and scannable moving grid',{timeout:90000}, async t=>{
  const browser=await openBrowser(t);
  const page=await browser.newPage();
  await page.route('http://localhost/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
    if(/^\/portal-(water|stream)\.webp$/.test(path))
      return route.fulfill({contentType:'image/webp',body:readFileSync(new URL('../public'+path,import.meta.url))});
    const match=/^\/(0|1)-(intro|loop)\.gif$/.exec(path);
    if(!match)return route.fulfill({status:404});
    const bytes=Buffer.concat(await Array.fromAsync(renderInvitation(fixtures[match[1]].qr,match[2])));
    assert.equal(bytes.includes(Buffer.from('NETSCAPE2.0')),match[2]==='loop');
    return route.fulfill({contentType:'image/gif',body:bytes});
  });
  await page.goto('http://localhost/');
  for (const [id,{link,qr}] of fixtures.slice(0,2).entries()) {
    const sizes = [276,416,640,896];
    const {motion,frames}=await page.evaluate(async ({id,matrix,sizes})=>{
      const layers=await Promise.all(['water','stream'].map(async name=>{
        const img=new Image();
        img.src='/portal-'+name+'.webp';
        await img.decode();
        return img;
      }));
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      async function open(part) {
        const response=await fetch('/'+id+'-'+part+'.gif');
        const decoder=new ImageDecoder({type:'image/gif',data:await response.arrayBuffer()});
        await decoder.tracks.ready;
        return decoder;
      }
      async function draw(decoder,frameIndex) {
        const {image}=await decoder.decode({frameIndex});
        canvas.width=canvas.height=image.displayWidth;
        ctx.drawImage(image,0,0);
        image.close();
      }
      function sample(){
        const half=canvas.width/2;
        const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        let re=0,im=0,weight=0;
        for(let y=-half;y<half;y+=3)for(let x=-half;x<half;x+=3){
          const radius=Math.hypot(x,y)/half;
          if(radius<.56||radius>.67)continue;
          const opacity=pixels[4*((y+half)*canvas.width+x+half)+3]/255;
          const angle=4*Math.atan2(y,x);
          re+=opacity*Math.cos(angle);
          im+=opacity*Math.sin(angle);
          weight+=opacity;
        }
        // Measure the light/dark contrast at the expected QR cell centres.
        const cell=canvas.width/(matrix.length*1.46+15.8);
        const centre=(matrix.length-1)/2;
        let contrast=0;
        matrix.forEach((row,y)=>row.forEach((dark,x)=>{
          const i=4*(Math.floor(half+(y-centre)*cell)*canvas.width+Math.floor(half+(x-centre)*cell));
          contrast+=(dark?-1:1)*pixels[i+1]*pixels[i+3]/255;
        }));
        return {phase:Math.atan2(im,re),strength:Math.hypot(re,im)/weight,contrast:contrast/matrix.length**2};
      }
      const motion=[],shots=[];
      const intro=await open('intro');
      for (const i of [0,8,16,63]) {
        await draw(intro,i);
        motion.push(sample());
      }
      intro.close();
      const loop=await open('loop');
      try {
        for(const i of [0,3,14,27,42,60,loop.tracks.selectedTrack.frameCount-1]){
          await draw(loop,i);
          if(!i)motion.push(sample());
          const seconds=i*.07;
          const grid=canvas.toDataURL();
          const images=sizes.map(side=>{
            const output=document.createElement('canvas');
            output.width=output.height=side;
            const c=output.getContext('2d');
            for(const [i,layer] of layers.entries()){
              c.save();
              c.translate(side/2,side/2);
              c.rotate(-seconds*(i+1)*.43);
              c.drawImage(layer,-side/2,-side/2,side,side);
              c.restore();
            }
            c.drawImage(canvas,0,0,side,side);
            return output.toDataURL();
          });
          shots.push({grid,images});
        }
        return {motion,frames:shots};
      } finally { loop.close(); }
    },{id,matrix:qr,sizes});
    const [start,turn,swirl,landing,settled]=motion;
    for(const [a,b] of [[start,turn],[turn,swirl]]){
      const delta=b.phase-a.phase;
      assert.ok(a.strength>.3 && b.strength>.3,'Lost the four spiral arms');
      assert.ok(Math.atan2(Math.sin(delta),Math.cos(delta))< -1,'Droplets stopped circling');
    }
    assert.ok(Math.abs(start.contrast)<10 && Math.abs(swirl.contrast)<10,'QR appeared before the swirl');
    assert.ok(landing.contrast>10 && landing.contrast<settled.contrast-10,'QR cells did not land gradually');
    assert.equal(new Set(frames.map(f=>f.grid)).size,frames.length,'QR motion froze');
    assert.ok(frames[0].images.some(image=>decode(image)===link),'First settled frame had no readable QR');
    for (const [k,side] of sizes.entries()) {
      const sample=frames.map(f=>f.images[k]);
      assert.equal(new Set(sample).size,sample.length);
      const results = sample.map(decode);
      const count = results.filter(result=>result===link).length;
      t.diagnostic(qr.length+' × '+qr.length+' at '+side+' px, jsQR read '+count+' of '+sample.length);
      assert.ok(count>0, 'No stylised frame decoded');
      assert.ok(results.every(result=>result===undefined||result===link),'Wrong invitation');
    }
  }

});

test('Blocked GIFs leave a readable server PNG and plain joining',async t=>{
  const origin='http://127.0.0.1:18127';
  const server=createPortal(origin,'orbit-still',games).listen(18127,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await openBrowser(t);
  for (const path of ['invitation-intro.gif','invitation.gif']) {
    const page=await browser.newPage({reducedMotion:'no-preference'});
    await page.route('**/'+path,route=>route.abort());
    await page.goto(origin);
    const fallback=page.locator('.arcane > img:not(.pattern)');
    await fallback.waitFor();
    await page.locator('[data-act=enlarge]').click();
    const link=await page.locator('.invite a').getAttribute('href');
    assert.ok(decode(await fallback.getAttribute('src'))===link);
    assert.equal(await page.locator('.pattern,.portal-current').count(),0);
    await page.close();
  }
});
