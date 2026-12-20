import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {click,back,attach,observePage} from './tv-pairing.mjs';
import {liveOrigin} from './live.mjs';

test('one host panel manages the same linked seats through every game', {timeout:240000},async t=>{
  const origin=liveOrigin??'http://127.0.0.1:18252';
  if(!liveOrigin){
    const server=createPortal(origin,'controls-test',games).listen(18252,'127.0.0.1');
    t.after(()=>server.close());
  }
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  async function page(phone=false){
    const p=await browser.newPage({locale:'en-US',...(phone?{isMobile:true,hasTouch:true,viewport:{width:390,height:844}}:{})});
    p.setDefaultTimeout(16000);
    observePage(p,errors);
    p.on('pageerror',e=>errors.push(e.message));
    if(!phone)await p.goto(origin);
    return p;
  }
  const host=await page(),guest=await page();
  await attach(host,guest);
  async function join(tv,name){
    await click(tv,'enlarge');
    const link=await tv.locator('.invite a').getAttribute('href');
    await back(tv);
    const p=await page(true);
    await p.goto(link);
    await p.locator('#nickname').fill(name);
    await p.locator('form .primary').tap();
    await p.locator('.waiting').waitFor();
    return p;
  }
  const first=await join(host,'Ewa');
  const ids=await host.locator('.card[data-game]').evaluateAll(els=>els.map(el=>el.dataset.game));
  assert.equal(ids.length,games.length+1);
  const preview=process.env.PREVIEW;
  async function shot(p,id){
    if(preview)await p.screenshot({path:preview+'/ui-'+id+'.png',mask:[p.locator('.gate,.rim,[data-act=enlarge]')]});
  }
  for(const id of ids){
    const second=await join(guest,'Ada');
    await host.locator('[data-game="'+id+'"]:enabled').click();
    await host.locator('[data-act=start]').waitFor();
    await first.reload();
    await first.locator(id==='race'?'.garage':id==='snout-scouts'?'.sc-select':'.waiting').waitFor();
    await click(guest,'roster');
    await guest.locator('.roster .member').nth(1).waitFor();
    assert.equal(await guest.locator('.roster [data-act^=kick-]').count(),0);
    await back(guest);
    await click(host,'roster');
    const row=host.locator('.roster .member').filter({hasText:'Ada'});
    await row.getByText(/Connected.*Room 2/).waitFor();
    await host.locator('.roster .member').filter({hasText:'Ewa'}).getByText(/Connected.*Room 1/).waitFor();
    await row.locator('[data-act^=kick-]').click();
    await host.locator('#decline').click();
    await row.waitFor();
    await back(host);
    if(id==='category-rush'){
      await host.locator('#rush-spellingPlus').focus();
      await host.keyboard.press('ArrowRight');
      await click(host,'categories');
      await host.locator('#clear').click();
      assert.ok(await host.locator('#apply').isDisabled());
      await host.locator('.categories [role=alert]').filter({hasText:/categor/i}).waitFor();
      await host.locator('#all').click();
      await shot(host,'settings');
      await click(host,'cancel');
    }
    const ready=id==='race'?'#race-ready':id==='snout-scouts'?'#sc-ready':null;
    if(ready)for(const p of [first,second])await p.locator(ready).tap();
    await host.locator('[data-act=start]:enabled').waitFor();
    await shot(host,id);
    await shot(first,id+'-phone');
    await click(host,'start');
    await click(host,'matchPlayers');
    await row.locator('[data-act^=kick-]').focus();
    await host.keyboard.press('Enter');
    await host.locator('#question').filter({hasText:'Ada'}).waitFor();
    await host.locator('#approve').click();
    await second.locator('.join-link').waitFor();
    await host.locator('[data-act=games]').waitFor();
    if(await host.locator('.roster').isVisible())await back(host);
    await click(host,'games');
    await first.locator('.waiting').waitFor();
    await host.locator('.seat').waitFor();
    assert.equal(await host.locator('.playfield,.gp-settings,.confirmation,.roster').count(),0);
    await second.close();
  }
});
