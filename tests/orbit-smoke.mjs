// Scan fixtures use reserved .example hosts. Startup uses the real loopback room.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {once} from 'node:events';
import {createServer} from 'node:http';
import QRCode from 'qrcode';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import jsQR from 'jsqr';
import {encodeInvitation} from '../server/invitation-qr.ts';
import {createPortal} from '../server/main.ts';
import {invitationVideos} from '../server/invitation-video.ts';
import {games} from '../server/registry.ts';

const fixtures = ['gameportal.example','dev-gameportal.example','longer-invitation-domain-for-fallback-checks.example'].map(host => {
  const link = 'https://'+host+'/join#fj0nChvQEm-BJj3h.QemnyJ7SWPr35x3UCgC8b2mPyAZVA4dz';
  return {link,qr:encodeInvitation(link)};
});
const decode = data => {
  const png = PNG.sync.read(data);
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
};

async function openBrowser(t) {
  const exe = process.env.CHROME_EXECUTABLE;
  const browser = await chromium.launch(exe?{executablePath:exe}:{channel:'chrome'});
  t.after(()=>browser.close());
  return browser;
}

test('Default encoder preserves the existing URL, mask selection, ECC M and row order', () => {
  assert.deepEqual(fixtures.slice(0,2).map(v=>v.qr.length),[37,41]);
  assert.ok(fixtures[2].qr.length > 41);
  for (const {link,qr} of fixtures) {
    const m = QRCode.create(link,{errorCorrectionLevel:'M'}).modules;
    assert.deepEqual(qr,Array.from({length:m.size},(_,y)=>
      Array.from({length:m.size},(_,x)=>m.get(y,x))));
  }
});

test('The server film reveals the exact invitation and keeps it readable throughout the loop', {timeout:90000},async t=>{
  const tickets=new Map(fixtures.slice(0,2).map((f,i)=>[String(i).repeat(32),f.qr]));
  const render=invitationVideos(key=>tickets.get(key));
  const server=createServer((req,res)=>{
    if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<body></body>');
    render(req,res);
  }).listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await openBrowser(t);
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  for(const [i,{link,qr}] of fixtures.slice(0,2).entries()) {
    const sizes=[276,416,640,896];
    const {shots,duration}=await page.evaluate(async ({key,sizes})=>{
      const response=await fetch('/invitation.mp4',{headers:{Authorization:'Bearer '+key}});
      if(!response.ok || response.headers.get('content-type')!=='video/mp4') throw Error('Expected an MP4');
      const video=document.createElement('video');
      video.muted=true;
      video.src=URL.createObjectURL(await response.blob());
      document.body.replaceChildren(video);
      await video.play();
      video.pause();
      const shots=[];
      for(const time of [.3,1.1,3.8,4.3,video.duration-.12]){
        await new Promise(resolve=>{video.onseeked=resolve;video.currentTime=time;});
        shots.push(sizes.map(size=>{
          const canvas=document.createElement('canvas');
          canvas.width=canvas.height=size;
          canvas.getContext('2d').drawImage(video,0,0,size,size);
          return canvas.toDataURL().split(',')[1];
        }));
      }
      URL.revokeObjectURL(video.src);
      return {shots,duration:video.duration};
    },{key:String(i).repeat(32),sizes});
    assert.ok(duration>4.5);
    for(const [k,size] of sizes.entries()) {
      assert.equal(new Set(shots.map(row=>row[k])).size,shots.length,'Animation froze');
      const reads=shots.map(row=>decode(Buffer.from(row[k],'base64')));
      assert.ok(reads.slice(0,2).every(v=>!v),'Loading spiral must not contain an invitation');
      assert.ok(reads.slice(2).every(v=>v===link),'Incorrect QR in '+qr.length+'-cell film at '+size+' px');
    }
  }
});

test('TV plays one private movie, loops the code, switches views and revokes retired invitations', {timeout:85000},async t=>{
  const origin='http://127.0.0.1:18126';
  const server=createPortal(origin,'orbit-opening',games).listen(18126,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await openBrowser(t);
  const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:1280,height:720}});
  page.setDefaultTimeout(24000);
  const errors=[],requests=[],workers=[];
  page.on('worker',worker=>workers.push(worker.url()));
  page.on('pageerror',error=>errors.push(error.name));
  const hold=Promise.withResolvers();
  await page.route('**/invitation.mp4',async route=>{
    requests.push(route.request());
    await hold.promise;
    await route.continue();
  });
  const click=act=>page.locator('[data-act="'+act+'"]').click();
  const back=()=>page.keyboard.press('Escape');
  await page.goto(origin);
  const water=page.locator('.portal-current');
  await water.waitFor();
  const initial=await water.evaluate(el=>getComputedStyle(el).transform);
  await page.waitForFunction(value=>getComputedStyle(document.querySelector('.portal-current')).transform!==value,initial);
  await click('gear');
  await click('plain');
  const plain=page.locator('.plain-qr');
  const link=await page.locator('.invite a').getAttribute('href');
  assert.ok(decode(await plain.screenshot())===link);
  await back();
  hold.resolve();
  const film=page.locator('video.pattern');
  const ready=page.locator('video.pattern[data-settled=true]');
  await film.waitFor();
  await water.waitFor({state:'detached'});
  assert.equal(await film.getAttribute('data-settled'),null);
  const first=await film.elementHandle();
  await ready.waitFor();
  assert.ok(decode(await page.locator('.gate .aperture').screenshot())===link);
  await click('enlarge');
  assert.ok(await first.evaluate(el=>el===document.querySelector('.expanded video')));
  assert.ok(decode(await page.locator('.expanded .aperture').screenshot())===link);
  await click('plain');
  assert.ok(await first.evaluate(el=>el.paused));
  await back();
  await page.waitForFunction(el=>!el.paused,first);
  await film.evaluate(el=>{el.currentTime=el.duration-.25;});
  await page.waitForFunction(el=>!el.paused && el.currentTime>=3.8 && el.currentTime<4.8,first);
  assert.ok(decode(await page.locator('.expanded .aperture').screenshot())===link);
  assert.equal(requests.length,1);
  assert.equal(requests[0].url(),origin+'/invitation.mp4');
  const header=await requests[0].headerValue('authorization');
  assert.ok(header);
  await back();
  await click('gear');
  await click('reset');
  await page.locator('#approve').click();
  await page.waitForFunction(el=>!el.isConnected,first);
  assert.equal((await fetch(origin+'/invitation.mp4',{headers:{Authorization:header}})).status,404);
  assert.equal((await fetch(origin+'/invitation.mp4')).status,404);
  await ready.waitFor();
  await click('enlarge');
  const next=await page.locator('.invite a').getAttribute('href');
  assert.ok(next!==link && decode(await page.locator('.expanded .aperture').screenshot())===next);
  await back();
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await film.waitFor({state:'detached'});
  await ready.waitFor();
  assert.ok(decode(await page.locator('.gate .aperture').screenshot())===next);
  assert.deepEqual(workers,[]);
  assert.deepEqual(errors,[]);
});

test('Reduced motion, blocked movies and phones keep video-independent joining',async t=>{
  const origin='http://127.0.0.1:18127';
  const server=createPortal(origin,'orbit-still',games).listen(18127,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await openBrowser(t);
  for(const mode of ['reduce','blocked','phone']) {
    const page=await browser.newPage({reducedMotion:mode==='reduce'?'reduce':'no-preference'});
    let requests=0;
    await page.route('**/invitation.mp4',route=>{requests++;return route.abort();});
    await page.goto(origin+(mode==='phone'?'/join':''));
    if(mode==='phone') await page.locator('#code').waitFor();
    else {
      await page.locator('.arcane > img').waitFor();
      await page.locator('[data-act=enlarge]').click();
      const link=await page.locator('.invite a').getAttribute('href');
      assert.ok(decode(await page.locator('.expanded .arcane > img').screenshot())===link);
    }
    assert.equal(requests,mode==='blocked'?1:0);
    assert.equal(await page.locator('.arcane canvas,video.pattern,.portal-current').count(),0);
  }
});
