import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {attach,back,click,observePage} from './tv-pairing.mjs';
import {liveOrigin} from './live.mjs';

const origin=liveOrigin??'http://127.0.0.1:18251';
test('Snout Scouts shares the house, keeps duplicate dog picks, freezes and resumes', {timeout:110000},async t=>{
  if(!liveOrigin){
    const server=createPortal(origin,'scout-test',games).listen(18251,'127.0.0.1');
    t.after(()=>server.close());
  }
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],frames=new Map(),shots=process.env.PREVIEW;
  const shot=(p,name)=>shots&&p.screenshot({path:shots+'/'+name+'.png'});
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  async function open(phone=false){
    const page=await browser.newPage({locale:'en-US',...(phone?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{})});
    page.setDefaultTimeout(16000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
    observePage(page,errors);
    frames.set(page,new Map());
    page.on('websocket',s=>s.on('framereceived',({payload})=>{
      const msg=JSON.parse(payload);
      if(msg.type==='snoutFrame')frames.get(page).set(msg.frame.tick,msg.frame);
    }));
    if(!phone)await page.goto(origin);
    return page;
  }
  async function join(tv,name){
    const p=await open(true);
    await click(tv,'enlarge');
    const link=await tv.locator('.invite a').getAttribute('href');
    await back(tv);
    await p.goto(link);
    await p.locator('#nickname').fill(name);
    await p.locator('form .primary').click();
    await p.locator('.waiting').waitFor();
    return p;
  }
  const host=await open(),guest=await open();
  await attach(host,guest);
  const phones=[];
  for(const name of ['Ada','Jan','Michał','Ola','Ania'])phones.push(await join(host,name));
  const other=await join(guest,'Pola');
  await host.locator('[data-game=snout-scouts]').click();
  await host.locator('#sc-versus').click();
  await host.locator('[data-row=seconds] output').filter({hasText:'Off'}).waitFor();
  await host.locator('#sc-pack').click();
  await host.locator('[data-row=seconds] output').filter({hasText:'3 min'}).waitFor();
  await guest.locator('#sc-pack:disabled').waitFor();
  await phones[4].locator('#sc-role:disabled').waitFor();
  await click(host,'lang-pl');
  await phones[0].locator('h1').filter({hasText:'Wybierz psa'}).waitFor();
  await shot(phones[0],'select');
  for(const p of [phones[0],phones[1],other]){
    await p.locator('[data-value=Fredziu]').click();
    await p.locator('[data-value=Fredziu][aria-pressed=true]').waitFor();
  }
  await Promise.all([...phones.slice(0,4),other].map(p=>p.locator('#sc-ready').click()));
  await host.locator('[data-act=start]:enabled').waitFor();
  await shot(host,'lobby');
  await click(host,'start');
  await host.locator('.sc-pane').nth(3).waitFor();
  await guest.locator('.sc-pane').waitFor();
  await host.locator('.sc-banner').waitFor({state:'hidden'});
  await phones[0].locator('.sc-wait').waitFor({state:'hidden'});
  await shot(phones[0],'portrait');
  await phones[0].setViewportSize({width:844,height:390});
  await shot(phones[0],'phone');
  await shot(host,'four');
  await shot(guest,'solo');
  await phones[0].locator('#sc-sniff').tap();
  await phones[0].locator('.sc-hint strong').waitFor();
  const pad=await phones[0].locator('.sc-stick').boundingBox();
  const jump=await phones[0].locator('#sc-jump').boundingBox();
  const touches=await phones[0].context().newCDPSession(phones[0]);
  const stick={id:1,x:pad.x+pad.width/2,y:pad.y+10};
  const press={id:2,x:jump.x+jump.width/2,y:jump.y+jump.height/2};
  const touch=(type,...touchPoints)=>touches.send('Input.dispatchTouchEvent',{type,touchPoints});
  const since=[...frames.get(host).keys()].at(-1);
  await touch('touchStart',stick);
  await phones[0].waitForTimeout(160);
  await touch('touchStart',stick,press);
  await phones[0].waitForTimeout(520);
  await touch('touchEnd');
  const jumped=()=>[...frames.get(host).values()].some(f=>f.tick>since&&f.dogs[0].air&&f.dogs[0].pose[5]>0);
  for(let i=0;i<40&&!jumped();i++)await phones[0].waitForTimeout(50);
  assert.ok(jumped(),'Touching Jump while driving must produce forward airborne motion');
  const common=[...frames.get(host).keys()].filter(k=>frames.get(guest).has(k));
  assert.ok(common.length>3);
  const frame=frames.get(host).get(common.at(-1));
  assert.deepEqual(frame,frames.get(guest).get(frame.tick));
  assert.ok(frame.dogs[0].pose[2]<7.2);
  assert.equal(frames.get(phones[0]).size,0);
  await click(host,'requestExit');await click(host,'cancelExit');
  await phones[1].reload();
  await phones[1].locator('.sc-phone').waitFor();
  await host.locator('.sc-banner').waitFor({state:'hidden'});
  await click(host,'requestExit');await click(host,'confirmExit');
  await phones[0].locator('#sc-ready').waitFor();
  await host.locator('[data-act=start]:disabled').waitFor();
  await click(host,'games');
  await phones[4].locator('.waiting').waitFor();
});
