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

test('The moving water survives catalog and worker delays, then blends into the live invitation', {timeout:30000}, async t=>{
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
  await page.waitForFunction(()=>document.querySelector('.portal-current img')?.naturalWidth>0);
  const original=await water.elementHandle();
  const opening=await water.boundingBox();
  const first=await water.screenshot();
  await page.waitForFunction(()=>document.querySelector('.portal-current').getAnimations({subtree:true})
    .some(a=>a.playState==='running' && a.currentTime>400));
  assert.ok(!first.equals(await water.screenshot()),'Water froze before the catalog arrived');
  catalog.resolve();
  await page.locator('.game-code').waitFor();
  assert.ok(await original.evaluate(el=>el.isConnected));
  assert.deepEqual(await water.boundingBox(),opening);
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
  const quiet=await browser.newPage({reducedMotion:'reduce'});
  const previews=[];
  const phone=await browser.newPage({reducedMotion:'no-preference'});
  for(const p of [quiet,phone]) p.on('request',r=>{if(r.url().endsWith('/portal-current.webp'))previews.push(r.url())});
  await quiet.goto(origin);
  await quiet.locator('.arcane > img').waitFor();
  await phone.goto(origin+'/join');
  await phone.locator('#code').waitFor();
  assert.deepEqual(previews,[]);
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
  const modules = new Map(['host','worker','active','orbit'].map(id => {
    const name = '/portal-'+id+'.js';
    return [name,readFileSync(new URL('../public'+name,import.meta.url))];
  }));
  const server = createServer((request,response) => {
    response.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'");
    if(request.url==='/') return response.writeHead(200,{'Content-Type':'text/html'}).end(
      '<!doctype html><main><div class="aperture"></div></main><aside class="expanded"><div class="aperture"></div></aside><nav><img class="plain-qr"></nav>');
    if(request.url==='/portal-current.webp') return response.writeHead(200,{'Content-Type':'image/webp'})
      .end(readFileSync(new URL('../public/portal-current.webp',import.meta.url)));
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
    const frames = await page.evaluate(async ({matrix,sizes})=>{
      const {default:style}=await import('/portal-orbit.js');
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=896;
      const renderer=style.create(canvas,matrix);
      try {
        return [3.8,5.2,7.9,11.6,15.5,26].flatMap(seconds=>{
          renderer.draw(seconds);
          return sizes.map(side=>{
            const output = document.createElement('canvas');
            output.width = output.height = side;
            output.getContext('2d').drawImage(canvas,0,0,side,side);
            return output.toDataURL();
          });
        });
      } finally { renderer.dispose(); }
    },{matrix:qr,sizes});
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
    window.old=document.querySelector('main canvas');
    window.show(0,'aside');
  });
  assert.ok(await page.evaluate(()=>window.old===document.querySelector('aside canvas')));
  await page.evaluate(()=>window.show(0,'nav'));
  assert.ok(decode(await page.locator('nav img').getAttribute('src'))===fixtures[0].link);
  await page.evaluate(()=>window.show(0));
  assert.ok(await page.evaluate(()=>window.old===document.querySelector('main canvas')));
  await page.evaluate(()=>{ window.p.hide(); window.show(0,'main',true); window.show(1); });
  await page.locator('main canvas[data-settled="true"]').waitFor();
  assert.ok(await page.evaluate(()=>window.old!==document.querySelector('main canvas')));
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
