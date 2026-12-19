// Scan fixtures use reserved .example hosts. Startup uses the real loopback room.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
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

test('Water moves during loading, blends into the intro and bursts again on reload', {timeout:45000}, async t=>{
  const origin='http://127.0.0.1:18126';
  const server=createPortal(origin,'orbit-opening',games).listen(18126,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await openBrowser(t);
  const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:1280,height:720}});
  page.setDefaultTimeout(10000);
  const catalog=Promise.withResolvers(), renderer=Promise.withResolvers();
  await page.route('**/catalog.json',async route=>{await catalog.promise; await route.continue()});
  await page.route('**/portal-orbit.js',async route=>{await renderer.promise; await route.continue()});
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const water=page.locator('.portal-current');
  const original=await water.elementHandle();
  const opening=await water.boundingBox();
  // Compare the water pixels themselves. A rotating still has identical pixels.
  async function moving(canvas) {
    const previous=await canvas.evaluate(c=>c.toDataURL());
    await page.waitForFunction(({c,previous})=>c.toDataURL()!==previous,{c:canvas,previous});
  }
  await moving(original);
  catalog.resolve();
  await page.locator('.game-code').waitFor();
  assert.ok(await original.evaluate(el=>el.isConnected));
  assert.deepEqual(await water.boundingBox(),opening);
  await moving(original);
  await page.locator('[data-act=enlarge]').click();
  await page.locator('[data-act=plain]').click();
  const plain=page.locator('.plain-qr');
  assert.ok(decode(await plain.getAttribute('src'))===await page.locator('.invite a').getAttribute('href'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.ok(await original.evaluate(el=>el.isConnected));
  await page.evaluate(()=>{
    function sample(){
      const water=document.querySelector('.portal-current');
      if(!water) return;
      const opacity=Number(getComputedStyle(water).opacity);
      if(document.querySelector('.pattern') && opacity>0 && opacity<1) window.blended=true;
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  renderer.resolve();
  await water.waitFor({state:'detached'});
  assert.ok(await page.evaluate(()=>window.blended),'Opening was replaced without a blend');
  await page.locator('.pattern[data-settled=true]').waitFor();
  const spray=await page.locator('.portal-spray').elementHandle();
  await moving(spray);
  assert.ok(await spray.evaluate(c=>{
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const aperture=c.closest('.aperture').getBoundingClientRect();
    const scale=c.width/c.getBoundingClientRect().width;
    const outside=aperture.width*.4*scale;
    let lit=0;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      if(pixels[(y*c.width+x)*4+3]>120 && Math.hypot(x-c.width/2,y-c.height/2)>outside)lit++;
    }
    return lit>100;
  }),'No visible sparks beyond the portal');
  const digits=await page.locator('.game-code').textContent();
  await page.reload();
  await page.locator('.pattern:not([data-settled])').waitFor();
  assert.ok(await page.locator('.game-code').textContent()===digits,'Reload replaced the invitation');
  await page.locator('.pattern[data-settled=true]').waitFor();
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await page.locator('.portal-spray').waitFor({state:'detached'});
  await page.locator('.pattern').waitFor();
  assert.equal(await page.locator('.pattern').getAttribute('data-settled'),'true','Reconnect replayed the intro');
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

test('Orbit render, continuous motion, lifecycle, actual QR reads and plain fallback', {timeout:60000}, async t => {
  const modules = new Map(['host','current','worker','active','orbit'].map(id => {
    const name = '/portal-'+id+'.js';
    return [name,readFileSync(new URL('../public'+name,import.meta.url))];
  }));
  const server = createServer((request,response) => {
    response.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'");
    if(request.url==='/') return response.writeHead(200,{'Content-Type':'text/html'}).end(
      '<!doctype html><main><div class="aperture"></div></main><aside class="expanded"><div class="aperture"></div></aside><nav><img class="plain-qr"></nav>');
    if(!modules.has(request.url)) return response.writeHead(404).end();
    response.writeHead(200,{'Content-Type':'text/javascript'}).end(modules.get(request.url));
  });
  server.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser = await openBrowser(t);
  const page = await browser.newPage({reducedMotion:'no-preference'});
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(async fixtures=>{
    const {portal}=await import('/portal-host.js');
    window.p=portal();
    window.show=(id,selector='main',activate=false)=>window.p.show(
      {...fixtures[id],activate}, key=>key, document.querySelector(selector));
  },fixtures);

  for (const {link,qr} of fixtures.slice(0,2)) {
    const sizes = [276,416,640,896];
    const {frames,opening,leadIn,flash,wave} = await page.evaluate(async ({matrix,sizes})=>{
      const {default:style}=await import('/portal-orbit.js');
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=896;
      const renderer=style.create(canvas,matrix);
      try {
        // The spiral must keep filling the outer band before and during
        // the flash. The front of the burst moves from the core to midway out.
        function brightness(seconds) {
          renderer.draw(seconds);
          const ctx=canvas.getContext('2d');
          const pixels=ctx.getImageData(0,0,896,896).data;
          let core=0,middle=0,outer=0;
          for(let y=0;y<896;y+=4)for(let x=0;x<896;x+=4){
            const r=Math.hypot(x-448,y-448)/448;
            const green=pixels[(y*896+x)*4+1];
            if(r<.16) core+=green;
            if(r>.32 && r<.48) middle+=green;
            if(r>.62 && r<.76) outer+=green;
          }
          return {core,middle,outer};
        }
        const opening=brightness(0);
        const leadIn=[.5,.75,.9,1].map(f=>brightness(f*style.burstAt));
        const flash=brightness(style.burstAt+.1),wave=brightness(style.burstAt+.33);
        const frames=[style.settledAt,3.8,5.2,7.9,11.6,15.5,26].flatMap(seconds=>{
          renderer.draw(seconds);
          return sizes.map(side=>{
            const output = document.createElement('canvas');
            output.width = output.height = side;
            output.getContext('2d').drawImage(canvas,0,0,side,side);
            return output.toDataURL();
          });
        });
        return {frames,opening,leadIn,flash,wave};
      } finally { renderer.dispose(); }
    },{matrix:qr,sizes});
    assert.ok([...leadIn,flash,wave].every(f=>f.outer>opening.outer*.8),'Spiral shrank or dimmed');
    assert.ok(leadIn.every(f=>f.core<opening.core*1.6),'Particles gathered before launch');
    assert.ok(flash.core>opening.core*3 && wave.core<flash.core*.6 && wave.middle>flash.middle*1.3,
      'QR burst did not travel outward');
    for (const [k,side] of sizes.entries()) {
      const sample = frames.filter((_,i)=>i%sizes.length===k);
      assert.equal(new Set(sample).size,sample.length);
      const results = sample.map(decode);
      const count = results.filter(result=>result===link).length;
      t.diagnostic(qr.length+' × '+qr.length+' at '+side+' px, jsQR read '+count+' of '+sample.length);
      assert.ok(count>0, 'No stylised frame decoded');
      assert.ok(results.every(result=>result===undefined||result===link),'Wrong invitation');
    }
  }

  await page.evaluate(()=>window.show(0,'main',true));
  await page.locator('main canvas[data-renderer="orbit"][data-settled="true"]').waitFor();
  await page.evaluate(()=>{
    window.old=document.querySelector('main .pattern');
    window.show(0,'aside');
  });
  assert.ok(await page.evaluate(()=>window.old===document.querySelector('aside .pattern')));
  await page.evaluate(()=>window.show(0,'nav'));
  assert.ok(decode(await page.locator('nav img').getAttribute('src'))===fixtures[0].link);
  await page.evaluate(()=>window.show(0));
  assert.ok(await page.evaluate(()=>window.old===document.querySelector('main .pattern')));
  await page.evaluate(()=>{ window.p.hide(); window.show(0,'main',true); window.show(1); });
  await page.locator('main canvas[data-settled="true"]').waitFor();
  assert.ok(await page.evaluate(()=>window.old!==document.querySelector('main .pattern')));
  await page.evaluate(()=>window.show(1,'nav'));
  assert.ok(decode(await page.locator('nav img').getAttribute('src'))===fixtures[1].link);
  await page.evaluate(link=>window.p.show({link,qr:[[1]]},key=>key,document.querySelector('nav')), fixtures[1].link);
  assert.equal(await page.locator('nav img').getAttribute('src'),null);
  assert.equal(await page.locator('.arcane').count(),0);
  await page.evaluate(()=>window.show(2));
  const fallback=page.locator('main .arcane > img');
  await fallback.waitFor();
  assert.ok(decode(await fallback.getAttribute('src'))===fixtures[2].link);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>window.show(1,'main',true));
  assert.ok(decode(await fallback.getAttribute('src'))===fixtures[1].link);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/portal-worker.js',route=>route.abort());
  await page.evaluate(()=>window.show(0,'main',true));
  await fallback.waitFor();
  assert.ok(decode(await fallback.getAttribute('src'))===fixtures[0].link);
  await page.evaluate(()=>window.p.show({},key=>key,document.querySelector('main')));
  assert.equal(await page.locator('.arcane').count(),0);
  assert.deepEqual(errors,[]);
});
