import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';

const live=process.env.GAMEPORTAL_LIVE==='dev';
const origin=live?'https://dev-gameportal.hereme.no':'http://127.0.0.1:18087';
const click=(page,id)=>page.locator('[data-act="'+id+'"]').click();
const menu=async p=>{await click(p,'gear');await click(p,'tvs')};
const back=async p=>{await p.keyboard.press('Escape')};
async function attach(host,tv){
  await menu(host);
  await click(host,'inviteTV');
  const code=(await host.locator('.televisions>h2').innerText()).replace(' ','');
  assert.match(code,/^\d{8}$/);
  await menu(tv);
  await click(tv,'linkTV');
  for(const digit of code) await tv.keyboard.press(digit);
  await click(tv,'pair');
  await host.locator('[data-act=approveTV]').waitFor();
  await tv.locator('[data-act=cancelTV]').waitFor();
  assert.equal(await tv.locator('.televisions>h2').innerText(),await host.locator('.televisions>h2').innerText());
  await click(host,'approveTV');
  await click(tv,'confirmTV');
  await tv.locator('.televisions').waitFor({state:'hidden'});
  await host.locator('[data-act=remove-2]').waitFor();
  await back(host);await back(host);
}
async function join(tv,p,name,n){
  await click(tv,'enlarge');
  const link=await tv.locator('.invite a').getAttribute('href');
  assert.equal(new URL(link).origin,origin);
  await back(tv);
  await p.goto(link);
  await p.locator('#nickname').fill(name);
  assert.match(await p.locator('main h1').innerText(),new RegExp(' '+n+'$'));
  await p.locator('form .primary').click();
  await p.locator('.waiting').waitFor();
}
test('TV approval, local invitations, remote play and recovery', {timeout:110000},async t=>{
  const server=!live && createPortal(origin,'multi-test',games).listen(18087,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--mute-audio']});
  t.after(async()=>{await browser.close();if(server)server.close()});
  const errors=[];
  async function page(phone=false) {
    const p=await browser.newPage({locale:'en-US',...(phone?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{})});
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.on('dialog',d=>d.accept());
    if(live) await p.addInitScript(force=>{
      const Native=window.RTCPeerConnection;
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
    const phones=[p,q,r],tvs=[a,b,c];
    for(const phone of phones) await phone.locator('.always').click();
    for(const phone of phones) await phone.getByText('Live',{exact:true}).waitFor();
    for(const tv of tvs) {
      await tv.waitForFunction(async()=>{
        const pcs=window.calls.filter(pc=>pc.connectionState!=='closed');
        return pcs.length===2 && (await Promise.all(pcs.map(async pc=>[...(await pc.getStats()).values()].some(s=>s.type==='inbound-rtp' && s.totalAudioEnergy>0)))).every(Boolean);
      },null,{timeout:20000});
      console.log(await tv.locator('.listeners summary').innerText(),await tv.evaluate(async()=>Promise.all(window.calls.filter(pc=>pc.connectionState==='connected').map(async pc=>{
        const stats=await pc.getStats();
        const pair=[...stats.values()].find(x=>x.type==='candidate-pair' && x.nominated);
        return [stats.get(pair.localCandidateId).candidateType,pair.currentRoundTripTime];
      }))));
    }
    await menu(a);
    await click(a,'remove-3');
    await back(a);await back(a);
  }
  await a.locator('[data-game=dont-press-it]').click();
  await click(a,'start');
  await b.locator('.machine').waitFor();
  await click(p,'disconnect');
  for(let i=0;i<3;i++) await click(q,'plus');
  await click(q,'set');
  await b.locator('.scores').waitFor();
  assert.equal(await b.locator('[data-act=start]').count(),0);
  await click(a,'games');
  await menu(b);
  await click(b,'remove-2');
  await a.locator('.seat').nth(1).waitFor({state:'detached'});
  await click(a,'gear');await click(a,'end');
  assert.deepEqual(errors,[]);
});
