// Run with Gameportal's installed dependencies. All payloads use reserved .example hosts.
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

const fixtures = ['gameportal.example','dev-gameportal.example','longer-invitation-domain-for-fallback-checks.example'].map(host => {
  const link = 'https://'+host+'/join#fj0nChvQEm-BJj3h.QemnyJ7SWPr35x3UCgC8b2mPyAZVA4dz';
  return {link,qr:encodeInvitation(link)};
});
const decode = data => {
  const png = PNG.sync.read(Buffer.from(data.split(',')[1],'base64'));
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
};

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
    if(!modules.has(request.url)) return response.writeHead(404).end();
    response.writeHead(200,{'Content-Type':'text/javascript'}).end(modules.get(request.url));
  });
  server.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const exe = process.env.CHROME_EXECUTABLE;
  const browser = await chromium.launch(exe?{executablePath:exe}:{channel:'chrome'});
  t.after(()=>browser.close());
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
  await page.locator('main .arcane img').waitFor();
  assert.ok(decode(await page.locator('main .arcane img').getAttribute('src'))===fixtures[2].link);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>window.show(1,'main',true));
  assert.ok(decode(await page.locator('main .arcane img').getAttribute('src'))===fixtures[1].link);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/portal-worker.js',route=>route.abort());
  await page.evaluate(()=>window.show(0,'main',true));
  await page.locator('main .arcane img').waitFor();
  assert.ok(decode(await page.locator('main .arcane img').getAttribute('src'))===fixtures[0].link);
  await page.evaluate(()=>window.p.show({},key=>key,document.querySelector('main')));
  assert.equal(await page.locator('.arcane').count(),0);
  assert.deepEqual(errors,[]);
});
