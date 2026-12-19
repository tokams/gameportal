
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {example,fixture,first,names} from './finale-fixture.ts';
import {attach,observePage} from './tv-pairing.mjs';

test('Polish eight-seat ceremony across two TVs with personal stats and a remote replay', {timeout:400000},async t=>{
  const origin='http://127.0.0.1:18119';
  const server=createPortal(origin,'finale',games.map(g=>g.id===fixture.id?fixture:g)).listen(18119,'127.0.0.1');
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  t.after(()=>browser.close());
  const errors=[];
  async function open(phone=false) {
    const p=await browser.newPage({locale:'pl',viewport:phone?{width:320,height:710}:{width:1280,height:720},hasTouch:phone,isMobile:phone});
    p.setDefaultTimeout(14000);
    observePage(p,errors);
    p.on('pageerror',e=>{errors.push(e.message);t.diagnostic(e.message)});
    await p.goto(origin+(phone?'/join':''));
    return p;
  }
  const tv=await open(),guest=await open();
  await guest.emulateMedia({reducedMotion:'reduce'});
  await attach(tv,guest);
  const code=await tv.locator('.game-code').innerText();
  const phones=[];
  for(const name of names) {
    const p=await open(true);
    await p.fill('#code',code);
    await p.press('#code','Enter');
    await p.fill('#nickname',name);
    await p.click('form .primary');
    await p.waitForSelector('.waiting');
    phones.push(p);
  }
  const act=id=>tv.locator('[data-act="'+id+'"]').click();
  await tv.click('[data-game=category-rush]');
  await act('settings');
  await tv.check('#mode-classic');
  await tv.fill('#rounds','5');
  await tv.click('#settings .primary');
  await tv.waitForSelector('#settings',{state:'hidden'});
  assert.ok(await tv.locator('.description').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
  await act('start');
  const shot=async(p,label)=>{
    if(process.env.PREVIEW) await p.screenshot({path:process.env.PREVIEW+'/'+label+'.png'});
  };
  for(const [i,row] of example.entries()) {
    await tv.waitForSelector('.rush[data-phase=play]');
    const save=async(index)=>{
      if(!row[index]) return;
      const p=phones[index];
      await p.fill('#rush-answer',row[index]);
      await p.press('#rush-answer','Enter');
      await p.waitForSelector('.saved-answer:visible');
    };
    await save(first[i]);
    await Promise.all(phones.map((_,j)=>first[i]!==j?save(j):undefined));
    await tv.waitForSelector('.rush[data-phase=result]');
    if(i===4 && process.env.PREVIEW) {
      await tv.waitForSelector('.awards');
      await tv.screencast.start({path:process.env.PREVIEW+'/eight-players.webm',size:{width:1280,height:720}});
    }
    await Promise.all(phones.map(p=>p.locator('.vote').tap()));
    if(i<4)await tv.waitForSelector('.rush[data-phase=countdown]');
  }
  const beat=(id,p=tv)=>p.locator('.finale[data-beat='+id+']').waitFor({timeout:125000});
  await beat('stats');
  assert.equal(await tv.locator('.profiles article').count(),2);
  assert.equal(await tv.locator('.counter,.ledger,.prize,.crown').count(),0);
  assert.equal(await phones[0].locator('.player-stats').count(),1);
  await tv.waitForTimeout(3700);
  await shot(tv,'stats');
  await tv.waitForSelector('[data-award=twins]',{timeout:40000});
  const twinsArt=await tv.locator('[data-award=twins] .rush-icon path').first().getAttribute('d');
  assert.equal(await tv.locator('.prize').count(),0);
  await guest.reload();
  await guest.waitForSelector('[data-award=twins]');
  await tv.waitForTimeout(1250);
  await shot(tv,'twins');
  await beat('collection');
  await tv.waitForTimeout(3550);
  await shot(tv,'collection');
  await beat('count');
  for(const p of [tv,guest,...phones]) {
    assert.equal(await p.locator('.finale .portrait').count(),0);
    assert.equal(await p.locator('.finale .crown').count(),0);
  }
  await guest.reload();
  await beat('count',guest);
  await beat('reveal');
  await tv.waitForTimeout(1550);
  await shot(tv,'entrance');
  await beat('count');
  await tv.waitForTimeout(2500);
  await shot(tv,'curtain');
  await beat('reveal');
  await tv.waitForTimeout(390);
  await shot(tv,'opening');
  await tv.locator('[data-beat=reveal][data-rank="1"]').waitFor({timeout:65000});
  await tv.waitForTimeout(1950);
  await shot(tv,'first-place');
  await beat('podium');
  assert.equal(await tv.locator('.level-1 strong').innerText(),'Kuba');
  assert.equal(await tv.locator('.lower-places>div').count(),5);
  await tv.waitForTimeout(900);
  await shot(tv,'provisional');
  await beat('breakdown');
  const twinsBonuses=tv.locator('.ledger .earned path').filter({visible:true});
  assert.equal(await twinsBonuses.evaluateAll((paths,d)=>paths.filter(p=>p.getAttribute('d')===d).length,twinsArt),2);
  await tv.waitForTimeout(700);
  await shot(tv,'bonuses');
  await beat('move');
  await guest.reload();
  await beat('change');
  await tv.waitForTimeout(2200);
  await shot(tv,'crossing');
  await tv.waitForTimeout(2200);
  await shot(tv,'changed');
  assert.equal(await tv.locator('.revised .level-1 strong').innerText(),'Ola');
  await beat('final');
  await beat('final',guest);
  await tv.waitForTimeout(1200);
  assert.equal(await tv.locator('.level-1 strong').innerText(),'Ola');
  assert.equal(await tv.locator('.crown').count(),1);
  for(const p of [tv,guest]) {
    assert.equal(await p.locator('.ledger-row').count(),8);
    assert.ok(await p.locator('.ledger').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight));
  }
  await shot(tv,'winner');
  await shot(phones[0],'phone');
  await tv.waitForTimeout(2250);
  if(process.env.PREVIEW) await tv.screencast.stop();
  await shot(tv,'standings');
  await phones[0].click('[data-act=results-stats]');
  await phones[0].waitForSelector('.player-stats');
  assert.equal(await tv.locator('.player-stats').count(),0);
  assert.ok(await phones[0].locator('.finale').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await shot(phones[0],'phone-stats');
  await tv.locator('[data-act=start]:focus').waitFor();
  const key=async(...keys)=>{for(const k of keys)await tv.keyboard.press(k)};
  await key('ArrowUp','ArrowRight','Enter');
  await tv.waitForSelector('.award-entry');
  assert.equal(await tv.locator('.award-entry:not(:has(.seal svg))').count(),0);
  await guest.waitForSelector('.award-entry');
  await shot(tv,'awards');
  const count=await tv.locator('.award-entry').count();
  assert.ok(count>6);
  for(let i=0;i<count;i++) await key('ArrowDown');
  await tv.locator('.award-entry').last().evaluate(el=>{if(el!==document.activeElement)throw Error('Last award unreachable')});
  for(let i=0;i<count;i++) await key('ArrowUp');
  await tv.locator('[data-act=results-standings]:focus').waitFor();
  await key('ArrowRight','ArrowRight','Enter');
  await tv.waitForSelector('.player-stats');
  await key('ArrowLeft','ArrowLeft','Enter');
  await tv.waitForSelector('.ledger');
  await key('ArrowDown','Enter');
  await tv.waitForSelector('.rush[data-phase=countdown]');
  assert.equal(await tv.locator('.award-entry,.ledger,.crown').count(),0);
  assert.deepEqual(errors,[]);
});
