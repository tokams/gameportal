import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {attach,observePage} from './tv-pairing.mjs';

for(const linked of [false,true])test(linked?'Wieża · eight players on three TVs':'Tower Drop · two phones, results and replay',
  {timeout:95000},async t=>{
  const origin='http://127.0.0.1:18135';
  const server=createPortal(origin,'tower',games).listen(18135,'127.0.0.1');
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  t.after(()=>browser.close());
  const errors=[],snapshots=new Map(),sent=[],locale=linked?'pl':'en';
  async function open(phone=false){
    const page=await browser.newPage({
      locale,viewport:phone?{width:432,height:888}:{width:1920,height:1080},hasTouch:phone,isMobile:phone
    });
    page.setDefaultTimeout(12000);
    observePage(page,errors);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('websocket',ws=>{
      ws.on('framereceived',({payload})=>{
        const data=JSON.parse(payload);
        if(data.type==='view')snapshots.set(page,{...data,received:performance.now()});
      });
      ws.on('framesent',({payload})=>{
        const data=JSON.parse(payload);
        if(data.type==='game')sent.push(data);
      });
    });
    await page.goto(origin+(phone?'/join':''));
    return page;
  }
  const tv=await open(),displays=[tv],phones=[];
  const current=()=>snapshots.get(tv);
  async function capture(page,name){
    if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW+'/'+locale+'-'+name+'.png'});
  }
  const phase=async name=>{
    await Promise.all(displays.map(page=>page.locator('.tower-tv[data-phase='+name+']').waitFor()));
    for(const page of displays.slice(1)){
      assert.equal(snapshots.get(page).turnId,current().turnId);
      assert.deepEqual(snapshots.get(page).poses,current().poses);
      assert.deepEqual(snapshots.get(page).rows,current().rows);
    }
  };
  if(linked)for(let i=0;i<2;i++){
    const guest=await open();
    await guest.setViewportSize({width:1280,height:720});
    if(i)await guest.emulateMedia({reducedMotion:'reduce'});
    await attach(tv,guest);
    displays.push(guest);
  }
  await tv.locator('[data-game=tower-drop]').click();
  await tv.locator('.tower-lobby canvas').waitFor();
  await tv.locator('.steps').click();
  await tv.locator('.invite a').waitFor();
  await tv.keyboard.press('Escape');
  await tv.locator('.tower-lobby canvas').waitFor();
  const names=['Lena','Kuba','Ola','Maks','Iga','Jan','Nina','Łucja-1234567890'];
  for(const name of names.slice(0,linked?8:2)){
    const p=await open(true);
    const local=displays[phones.length%displays.length];
    await p.locator('#code').fill(await local.locator('.game-code').textContent());
    await p.locator('#code').press('Enter');
    await p.locator('#nickname').fill(name);
    await p.locator('form .primary').tap();
    await p.locator('.waiting').waitFor();
    phones.push(p);
  }
  await tv.locator('#tower-roundsMinus').click();
  await tv.locator('#tower-roundsMinus:disabled').waitFor();
  if(linked){
    await tv.locator('#tower-breakaway').click();
    await tv.locator('#tower-breakaway[aria-pressed=true]').waitFor();
    await tv.locator('#tower-modePlus').click();
    await tv.locator('#tower-modePlus[aria-label*="Różne"]').waitFor();
    assert.equal(await displays[1].locator('.tower-lobby button:enabled').count(),0);
    await capture(tv,'lobby');
  }
  await tv.locator('#tower-start').focus();
  await tv.keyboard.press('Enter');
  await phase('count');
  const first=current();
  assert.equal(first.settings.variant,linked?'breakaway':'classic');
  await phase('aim');
  const firstPhone=phones[first.p];
  if(!linked){
    await tv.keyboard.press('Escape');
    await tv.locator('[data-act=cancelExit]').waitFor();
    await tv.keyboard.press('Escape');
    await phase('aim');
    await firstPhone.context().setOffline(true);
    await tv.locator('.tower-tv[data-paused=true]').waitFor();
    await firstPhone.context().setOffline(false);
    await tv.locator('.tower-tv[data-paused=false]').waitFor();
    assert.equal(first.turnId,current().turnId);
  }
  for(let i=0;i<(linked?2:6);i++){
    await phase('aim');
    const {p,next,turnId}=current(),active=phones[p];
    await active.locator('#tower-drop:enabled').waitFor();
    if(!i){
      await phones[next].locator('#tower-drop:disabled').waitFor();
      await phones[next].touchscreen.tap(215,530);
      assert.equal(sent.length,0);
      await capture(active,'active');
      await capture(phones[next],'waiting');
      await capture(tv,'aim');
    }
    // Align to the server's actual swing, including time spent reconnecting or capturing art.
    const keyboard=i===1;
    if(keyboard)await active.locator('#tower-drop').focus();
    const {received,startsAt,time}=snapshots.get(active);
    const start=received+startsAt-time;
    const desired=linked && i===1?1150:1065;
    let target=start+desired;
    while(target<performance.now()+80)target+=2400;
    await active.waitForTimeout(Math.max(0,target-performance.now()-8));
    if(keyboard)await active.keyboard.press('Enter');
    else await active.touchscreen.tap(215,530);
    await active.touchscreen.tap(215,530);
    await phase('feedback');
    assert.equal(current().turnId,turnId);
    assert.equal(sent.length,i+1);
    assert.equal(current().rows.reduce((n,r)=>n+r.attempts,0),i+1);
    if(i===1){
      assert.equal(current().result.kind,'placement');
      if(linked)assert.ok(current().poses.every(b=>b.width>0));
      await tv.waitForTimeout(180);
      await capture(tv,'placed');
    }
  }
  if(linked){
    await tv.keyboard.press('Escape');
    await tv.locator('[data-act=confirmExit]').click();
    await tv.locator('#tower-classic').click();
    await tv.locator('#tower-classic[aria-pressed=true]').waitFor();
  }else{
    await phase('scores');
    await tv.waitForTimeout(120);
    await capture(tv,'results');
    await tv.locator('#tower-start:focus').waitFor();
    await tv.keyboard.press('Enter');
    await phase('count');
    assert.notEqual(current().match,first.match);
    assert.equal(current().p,first.next);
    assert.deepEqual(current().poses,[]);
    await tv.keyboard.press('Escape');
    await tv.locator('[data-act=confirmExit]').click();
  }
  await tv.locator('#tower-games').click();
  await tv.locator('[data-game=draw-and-guess]').click();
  await tv.locator('.lobby').waitFor();
  assert.deepEqual(errors,[]);
});
