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

test('Water loops through catalog and worker delays and fades directly to a formed code', {timeout:45000}, async t=>{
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
  assert.deepEqual(await pool.boundingBox(),opening);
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
  assert.equal(handoff.ready,'true','An unformed frame appeared');
  assert.ok(handoff.fade>0 && handoff.fade<=250,'Expected a short fade');
  assert.ok(await waterLayer.evaluate(el=>el.isConnected),'Underlying water was replaced');
  await moving(waterLayer);
  const spray=await page.locator('.portal-spray').elementHandle();
  await moving(spray);
  assert.ok(await spray.evaluate(el=>el.offsetWidth>el.closest('.aperture').offsetWidth),
    'Spray does not reach beyond the portal');
  const digits=await page.locator('.game-code').textContent();
  await page.reload();
  await page.locator('.pattern').waitFor();
  assert.equal(await page.locator('.pattern').getAttribute('data-settled'),'true');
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
  for(const name of ['water','stream']){
    const path='/portal-'+name+'.webp';
    modules.set(path,readFileSync(new URL('../public'+path,import.meta.url)));
  }
  const server = createServer((request,response) => {
    response.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'");
    if(request.url==='/') return response.writeHead(200,{'Content-Type':'text/html'}).end(
      '<!doctype html><main><div class="aperture"></div></main><aside class="expanded"><div class="aperture"></div></aside><nav><img class="plain-qr"></nav>');
    if(!modules.has(request.url)) return response.writeHead(404).end();
    const type=request.url.endsWith('.webp')?'image/webp':'text/javascript';
    response.writeHead(200,{'Content-Type':type}).end(modules.get(request.url));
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
    const frames=await page.evaluate(async ({matrix,sizes})=>{
      const {default:style}=await import('/portal-orbit.js');
      const layers=await Promise.all(['water','stream'].map(async name=>{
        const img=new Image();
        img.src='/portal-'+name+'.webp';
        await img.decode();
        return img;
      }));
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=640;
      const renderer=style.create(canvas,matrix);
      const shots=[];
      try {
        // Vary the positions of both currents under the actual QR pixels.
        // The first call must already show the code, including on a cold start.
        for(const seconds of [0,.18,1,3.8,7.9,15.5,26]){
          renderer.draw(seconds);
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
        return shots;
      } finally { renderer.dispose(); }
    },{matrix:qr,sizes});
    assert.equal(new Set(frames.map(f=>f.grid)).size,frames.length,'QR motion froze');
    assert.ok(frames[0].images.some(image=>decode(image)===link),'First frame had no readable QR');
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
