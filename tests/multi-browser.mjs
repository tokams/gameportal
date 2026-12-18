import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {liveOrigin as live} from './live.mjs';

const origin=live ?? 'http://127.0.0.1:18087';
import {attach,back,click,menu,observePage} from './tv-pairing.mjs';
async function join(tv,p,name,n){
  await click(tv,'enlarge');
  const link=await tv.locator('.invite a').getAttribute('href');
  assert.equal(new URL(link).origin,origin);
  await back(tv);
  await p.goto(link);
  await p.locator('#nickname').fill(name);
  if(n) assert.match(await p.locator('main h1').innerText(),new RegExp(' '+n+'$'));
  await p.locator('form .primary').click();
  await p.locator('.waiting').waitFor();
}
test('TV redemption, local invitations, remote play and recovery', {timeout:110000},async t=>{
  const server=!live && createPortal(origin,'multi-test',games).listen(18087,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--mute-audio']});
  t.after(async()=>{await browser.close();if(server)server.close()});
  const errors=[];
  const permitLeave=new WeakMap();
  async function page(phone=false) {
    const p=await browser.newPage({locale:'en-US',...(phone?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{})});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    permitLeave.set(p,observePage(p,errors));
    if(live) await p.addInitScript(force=>{
      const Native=window.RTCPeerConnection;
      window.meters=[];
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(node,...args){
        if(this instanceof DynamicsCompressorNode && node instanceof AudioDestinationNode){
          const meter=this.context.createAnalyser();
          window.meters.push(meter);
          connect.call(this,meter);
        }
        return connect.call(this,node,...args);
      };
      window.calls=[];
      window.RTCPeerConnection=class extends Native {
        constructor(config){
          super({...config,iceTransportPolicy:force?'relay':'all'});
          window.calls.push(this);
        }
      };
    },process.env.FORCE_TURN==='1');
    if(!phone) await p.goto(origin);
    return p;
  }
  const a=await page(),b=await page();
  await click(b,'lang-pl');
  await b.locator('html[lang=pl]').waitFor({state:'attached'});
  await attach(a,b);
  const p=await page(true),q=await page(true);
  await join(a,p,'Ada',1);
  await join(b,q,'Jan',2);
  await click(b,'roster');
  assert.match(await b.locator('.menu').innerText(),/Room 2/);
  await back(b);
  await b.reload();
  await b.locator('.seat').first().waitFor();
  assert.equal(await b.locator('.seat').count(),2);
  if(live){
    const c=await page(),r=await page(true);
    await attach(a,c);
    await join(c,r,'Kai',3);
    const fourth=await page();
    await attach(a,fourth);
    const phones=[p,q,r],tvs=[a,b,c];
    for(const phone of phones) await phone.locator('.always').click();
    for(const phone of phones) await phone.getByText('Live',{exact:true}).waitFor();
    for(const tv of tvs) {
      await tv.waitForFunction(async()=>{
        const pcs=window.calls.filter(pc=>pc.connectionState!=='closed');
        return pcs.length===2 && (await Promise.all(pcs.map(async pc=>[...(await pc.getStats()).values()].some(s=>s.type==='inbound-rtp' && s.totalAudioEnergy>0)))).every(Boolean);
      },null,{timeout:20000});
      await tv.waitForFunction(()=>window.meters.some(m=>{
        const values=new Float32Array(m.fftSize);
        m.getFloatTimeDomainData(values);
        return values.some(s=>Math.abs(s)>.0001);
      }));
      const own=['Ada','Jan','Kai'][tvs.indexOf(tv)];
      const labels=await tv.locator('.speakers').innerText();
      assert.ok(!labels.includes(own) && labels.endsWith('+1'));
      const paths=await tv.evaluate(async()=>Promise.all(window.calls.filter(pc=>pc.connectionState==='connected').map(async pc=>{
        const stats=await pc.getStats();
        const transport=[...stats.values()].find(x=>x.type==='transport' && x.selectedCandidatePairId);
        const pair=stats.get(transport.selectedCandidatePairId);
        const local=stats.get(pair.localCandidateId);
        // Chrome can label the selected socket peer-reflexive after ICE checks.
        // Match its TCP allocation to the relay gathered for this connection.
        const allocated=[...stats.values()].some(x=>x.type==='local-candidate' && x.candidateType==='relay' &&
          x.relayProtocol==='tcp' && x.port===local.port && x.url===local.url);
        return {policy:pc.getConfiguration().iceTransportPolicy,type:local.candidateType,
          rtt:pair.currentRoundTripTime,relay:local.relayProtocol,url:local.url,allocated};
      })));
      assert.equal(paths.length,2);
      if(process.env.FORCE_TURN==='1') for(const path of paths){
        assert.equal(path.policy,'relay');
        assert.equal(path.relay,'tcp');
        assert.match(path.url,/^turn:.*\?transport=tcp$/);
        assert.ok(path.allocated);
      }
      console.log(origin,await tv.locator('.speakers').innerText(),paths);
    }
    const extra=await page(true);
    await join(a,extra,'Eve',1);
    await extra.locator('.always').click();
    await extra.getByText('Live',{exact:true}).waitFor();
    await p.getByText('Mic off',{exact:true}).waitFor();
    const hold=async phone=>{
      const box=await phone.locator('.talk').boundingBox();
      await phone.mouse.move(box.x+20,box.y+20);
      await phone.mouse.down();
      await phone.getByText('Live',{exact:true}).waitFor();
    };
    await hold(p);
    await extra.getByText('Paused while Ada talks').waitFor();
    await p.mouse.up();
    await extra.getByText('Live',{exact:true}).waitFor();
    await hold(p);
    await extra.locator('.always').click();
    await p.mouse.up();
    await extra.getByText('Mic off',{exact:true}).waitFor();
    await b.locator('.speakers').filter({hasText:/^Room 3 · Kai$/}).waitFor();
    permitLeave.get(extra)();
    const leave=extra.waitForEvent('dialog').then(async d=>{assert.equal(d.message(),'Leave this session?');await d.accept()});
    await click(extra,'leave');
    await leave;
    await menu(a);
    await click(a,'remove-3');
    await a.locator('#approve').click();
    await back(a);
    await click(fourth,'roster');
    await fourth.getByText(/Room 4 · This TV/).waitFor();
    await back(fourth);
    await menu(fourth);
    await click(fourth,'remove-4');
    await fourth.locator('#approve').click();
    await fourth.locator('.join-link').waitFor();
  }
  await a.locator('[data-game=draw-and-guess]').click();
  await click(a,'start');
  const artist=await Promise.race([p,q].map(async phone=>{await phone.locator('.offer').waitFor();return phone}));
  await click(artist,'accept');
  await b.locator('canvas').waitFor();
  const box=await artist.locator('canvas').boundingBox();
  const mic=await artist.locator('.microphone').boundingBox();
  assert.ok(box.y+box.height<=mic.y);
  await artist.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  const ink=()=>{const c=document.querySelector('canvas');return c && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[0]<100};
  await a.waitForFunction(ink);
  await b.waitForFunction(ink);
  await b.reload();
  await b.waitForFunction(ink);
  await click(a,'requestExit');await click(a,'confirmExit');
  await click(a,'games');
  await a.locator('[data-game=dont-press-it]').click();
  await click(a,'start');
  await b.locator('.machine').waitFor();
  await click(p,'disconnect');
  for(let i=0;i<3;i++) await click(q,'plus');
  await click(q,'set');
  await b.locator('.scores').waitFor();
  assert.equal(await b.locator('[data-act=start]').count(),0);
  for(const tv of [a,b]){
    await menu(tv);
    await tv.locator('[data-act=remove-2]').waitFor();
    assert.equal(await tv.locator('[data-act=inviteTV]').count(),0);
    await back(tv);
    await tv.locator('[data-voice=menu]').click();
    await tv.locator('[data-voice=level]').waitFor();
    await back(tv);
  }
  await click(a,'games');
  await menu(b);
  await click(b,'remove-2');
  await b.locator('#approve').click();
  await a.locator('.seat').nth(1).waitFor({state:'detached'});
  await p.locator('.microphone').waitFor({state:'hidden'});
  if(live) assert.ok(await p.evaluate(()=>window.calls.every(pc=>pc.connectionState==='closed')));
  await click(a,'gear');await click(a,'end');
  await a.locator('#approve').click();
  assert.deepEqual(errors,[]);
});
test('TV roster, invalid entry, three-screen presence and full seats without media',{skip:!!live,timeout:70000},async t=>{
  const server=createPortal(origin,'presence',games).listen(18087,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  const errors=[];
  t.after(async()=>{await browser.close();server.close();assert.deepEqual(errors,[])});
  async function page(phone=false) {
    const p=await browser.newPage({locale:'en'});
    observePage(p,errors);
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(7000);
    if(!phone) await p.goto(origin);
    return p;
  }
  const a=await page(),b=await page(),c=await page();
  await a.locator('[data-game=category-rush]').click();
  const first=await page(true);
  await join(a,first,'Ada');
  const lost=await page(true);
  await click(b,'enlarge');
  const url=await b.locator('.invite a').getAttribute('href');
  await back(b);
  await menu(b);
  await b.keyboard.down('1');await b.keyboard.down('1');await b.keyboard.up('1');
  const status=b.locator('.televisions [role=status]');
  assert.equal(await status.textContent(),'1·······');
  await lost.goto(url);
  await lost.locator('#nickname').fill('Guest');
  await lost.locator('form .primary').click();
  await b.locator('.warning').filter({hasText:'disconnect 1 player'}).waitFor();
  assert.match(await status.textContent(),/Players changed/);
  await click(b,'inviteTV');
  const old=(await b.locator('.tv-code').textContent()).replace(' ','');
  await back(b);
  await menu(b);
  for(const digit of old) await b.keyboard.press(digit);
  await status.filter({hasText:'Check the TV code'}).waitFor();
  await lost.locator('.waiting').waitFor();
  await back(b);
  await attach(a,b);
  await lost.locator('.join-link').waitFor();
  await attach(a,c);
  const count=async (p,n)=>p.locator('[data-act=tvs]:focus').filter({hasText:String(n)}).waitFor();
  for(const tv of [a,b,c]){
    await count(tv,3);
    await tv.locator('.lobby').getByText('Category Rush',{exact:true}).waitFor();
  }
  for(const [d,n,name] of [[b,2,'Ben'],[a,1,'Eve'],[b,2,'Ian'],[c,3,'Joe']]) await join(d,await page(true),name,n);
  await first.getByText('Voice unavailable').waitFor();
  await a.locator('[data-act=tvs]').focus();
  await c.context().setOffline(true);
  await count(a,2);
  await menu(a);
  await a.locator('.tv-row').filter({hasText:'Room 3'}).getByText(/Reconnecting/).waitFor();
  await back(a);
  await b.context().setOffline(true);
  await count(a,1);
  assert.match(await a.locator('[data-act=tvs]').innerText(),/↻/);
  await b.context().setOffline(false);
  await c.context().setOffline(false);
  await count(a,3);
  for(const name of ['Jay','Sam','Tom']) await join(a,await page(true),name,1);
  await a.locator('.game-code').waitFor({state:'hidden'});
  const fourth=await page();
  await attach(a,fourth);
  assert.equal(await fourth.locator('.game-code').count(),0);
  await click(a,'start');
  await fourth.locator('.rush-stage').waitFor();
  await menu(fourth);await click(fourth,'remove-4');await fourth.locator('#approve').click();
  await fourth.locator('.join-link').waitFor();
  await menu(a);await click(a,'remove-3');await a.locator('#approve').click();
  await c.locator('.join-link').waitFor();
  await back(a);
  await count(a,2);
  await a.locator('.rush-stage').waitFor();
});
