import {observePage} from './tv-pairing.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {liveOrigin} from './live.mjs';

const origin=liveOrigin??'http://127.0.0.1:18088';
const rush='[data-game=category-rush]';
const draw='[data-game=draw-and-guess]',reactor='[data-game=dont-press-it]';
const menu='[data-voice=menu]';
const minus='[data-step="-1"]';
const selector=id=>id.startsWith('[')||id.startsWith('#')||id.startsWith('.')?id:'[data-act="'+id+'"]';

async function focused(page,id) {
  const locator=page.locator(selector(id)+':focus');
  try { await locator.waitFor() }
  catch (error) {
    console.error('Expected',id,'but focused',await page.evaluate(()=>document.activeElement.outerHTML.slice(0,160)));
    throw error;
  }
  assert.ok(await locator.evaluate(el=>{
    const marker=el.type==='radio'?el.nextElementSibling:el.querySelector('.plaque')||el;
    const {outlineColor,outlineWidth,outlineStyle,boxShadow}=getComputedStyle(marker);
    const mint='rgb(96, 255, 211)';
    const ring=outlineColor===mint && outlineStyle==='solid' && parseFloat(outlineWidth)>=3;
    const rect=marker.getBoundingClientRect();
    return (ring || boxShadow.includes(mint)) && rect.top>=0 && rect.bottom<=innerHeight+1 &&
      rect.left>=0 && rect.right<=innerWidth+1 && !el.closest('[inert],[hidden]') && !el.disabled;
  }),'visible mint focus on '+id);
}
async function keys(page,...steps) {
  for(const [key,id] of steps) {
    if(key==='Back') await page.goBack();
    else await page.keyboard.press(key);
    if(id) await focused(page,id);
  }
}
async function setup(t,locale) {
  const server=!liveOrigin && createPortal(origin,'navigation',games).listen(18088,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  const errors=[];
  t.after(async()=>{
    await browser.close();
    if(server) server.close();
    assert.deepEqual(errors,[]);
  });
  async function open(url=origin,options={}) {
    const p=await browser.newPage({locale,reducedMotion:locale==='pl'?'reduce':'no-preference',...options});
    observePage(p,errors);
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    p.setDefaultTimeout(8000);
    await p.goto(url);
    return p;
  }
  async function join(link,name) {
    const p=await open(link);
    await p.locator('#nickname').waitFor();
    await p.keyboard.press('Tab');
    await p.keyboard.type(name);
    await p.keyboard.press('Enter');
    await p.locator('.waiting').waitFor();
    return p;
  }
  return {open,join};
}

for(const lang of ['en','pl']) test('Public and TV privacy policy in '+lang,async t=>{
  const {open,join}=await setup(t,lang);
  const tv=await open();
  await focused(tv,draw);
  await keys(tv,['ArrowDown','enlarge'],['Enter','plain']);
  const invitation=await tv.locator('.invite a').getAttribute('href');
  await keys(tv,['Back','enlarge'],['ArrowUp',draw],['ArrowUp','tvs'],['ArrowRight','roster'],
    ['ArrowRight','gear'],['Enter','plain'],['ArrowDown','privacy']);
  const path=lang==='pl'?'/privacy/pl':'/privacy';
  assert.equal(await tv.locator(':focus').getAttribute('href'),path);
  await keys(tv,['Enter','back'],['ArrowDown','back']);
  const reader=tv.locator('.privacy-reader .scroll');
  const position=await reader.evaluate(el=>el.scrollTop);
  assert.ok(position>0);
  const phone=await join(invitation,'Kim');
  await tv.locator('.seat').waitFor({state:'attached'});
  assert.equal(await reader.evaluate(el=>el.scrollTop),position);
  const policy=await open(origin+path,{javaScriptEnabled:false,viewport:{width:360,height:740}});
  assert.equal(policy.url(),origin+path);
  assert.equal(await policy.locator('html').getAttribute('lang'),lang);
  assert.equal(await policy.locator('article').innerText(),await reader.locator('article').innerText());
  assert.equal(await policy.locator('a[href^="mailto:"]').getAttribute('href'),'mailto:tom.gli@icloud.com');
  await policy.locator('a[hreflang]').click();
  assert.equal(policy.url(),origin+(lang==='pl'?'/privacy':'/privacy/pl'));
  const steps=await reader.evaluate(el=>Math.ceil(2*el.scrollHeight/el.clientHeight));
  for(let i=0;i<steps;i++) await tv.keyboard.press('ArrowDown');
  assert.ok(await reader.evaluate(el=>el.scrollHeight-el.scrollTop<=el.clientHeight+1));
  await keys(tv,['ArrowUp','back'],['Back','privacy'],['Escape','gear']);
  assert.equal(tv.url(),origin+'/');
  assert.ok(await phone.locator('.waiting').isVisible());
});

for(const lang of ['en','pl']) test('D-pad shelf, settings and rematches in '+lang,{timeout:100000},async t=>{
  const {open,join}=await setup(t,lang);
  const tv=await open();
  const go=(...steps)=>keys(tv,...steps);
  await focused(tv,draw);
  await tv.keyboard.down('ArrowRight');
  await focused(tv,reactor);
  await tv.keyboard.down('ArrowRight');
  await tv.keyboard.up('ArrowRight');
  await focused(tv,rush);
  await go(['ArrowRight','[data-game=tower-drop]'],['ArrowRight','[data-game=snout-scouts]'],['ArrowRight','[data-game=race]'],['ArrowRight',draw]);
  await go(['ArrowUp','tvs'],['ArrowLeft','lang-pl']);
  if(lang==='pl') await go(['ArrowLeft','lang-en']);
  await go(['Enter']);
  await tv.locator(lang==='en'?'html[lang=pl]':'html[lang=en]').waitFor({state:'attached'});
  await go([lang==='en'?'ArrowLeft':'ArrowRight','lang-'+lang],['Enter']);
  await tv.locator('html[lang='+lang+']').waitFor({state:'attached'});
  await go(['ArrowDown',draw],['ArrowDown','enlarge'],['Enter','plain'],['Enter','back']);
  const link=await tv.locator('.invite a').getAttribute('href');
  await go(['Back','plain'],['Escape','enlarge'],['ArrowUp',draw],['Enter','settings'],['Enter',minus]);
  await go(['Tab','#rounds'],['ArrowUp','#rounds'],['Backspace','#rounds'],['5','#rounds'],['Shift+Tab',minus]);
  assert.equal(await tv.locator('#rounds').inputValue(),'5');
  await go(['Escape','settings'],['Enter',minus]);
  await tv.keyboard.down('Enter');
  await tv.keyboard.down('Enter');
  await tv.keyboard.up('Enter');
  assert.equal(await tv.locator('#rounds').inputValue(),'3');
  await go(['Enter',minus],['Enter',minus],['ArrowDown','#hints-false'],['ArrowRight','#hints-true']);
  const a=await join(link,'Amy');
  await tv.locator('.seat').waitFor({state:'attached'});
  await focused(tv,'#hints-true');
  assert.equal(await tv.locator('#rounds').inputValue(),'1');
  await tv.context().setOffline(true);
  await tv.locator('#connection').waitFor();
  await tv.context().setOffline(false);
  await tv.locator('#connection').waitFor({state:'hidden'});
  await focused(tv,'#hints-true');
  await go(['ArrowLeft','#hints-false'],['ArrowDown','#category-mixed'],['ArrowRight','#category-noun'],
    ['ArrowDown','#difficulty-mixed'],['ArrowDown','#adult-false'],['ArrowDown','#apply'],['Tab','cancel'],
    ['Shift+Tab','#apply'],['Enter','settings']);
  const b=await join(link,'Ben');
  await tv.locator('[data-act=start]:enabled').waitFor();
  await focused(tv,'settings');
  await go(['ArrowUp','start'],['Enter','requestExit'],['ArrowLeft','#music'],['Enter','#music']);
  await tv.locator('#music[aria-pressed=false]').waitFor();
  await go(['Back','cancelExit'],['ArrowRight','confirmExit'],['Back','#music'],['ArrowRight','requestExit']);
  const artist=await Promise.race([a,b].map(async p=>{await p.locator('.offer').waitFor();return p}));
  const guesser=artist===a?b:a;
  const answer=await artist.locator('.offer h1').innerText();
  await artist.keyboard.press('Enter');
  await guesser.locator('#guess:focus').waitFor();
  await guesser.keyboard.insertText(answer);
  await guesser.keyboard.press('Enter');
  await tv.locator('.scores').waitFor({timeout:14000});
  await focused(tv,'start');
  await go(['ArrowRight','lobby'],['ArrowRight','games'],['ArrowLeft','lobby'],['ArrowLeft','start'],
    ['Enter','requestExit'],['Enter','cancelExit'],['ArrowRight','confirmExit'],['Enter','start'],
    ['ArrowLeft','more'],['ArrowLeft','games'],['Enter',draw],['ArrowRight',reactor],['Enter','start'],['Enter','requestExit']);
  await a.locator('[data-act=disconnect]').waitFor();
  await a.keyboard.press('Tab');
  await a.keyboard.press('Enter');
  await b.keyboard.press('Tab');
  await b.keyboard.press('Tab');
  for(const n of [5,6,7]) {
    await b.keyboard.press('Enter');
    await b.locator('output').filter({hasText:String(n)}).waitFor();
  }
  await b.keyboard.press('Tab');
  await b.keyboard.press('Enter');
  await tv.locator('.scores').waitFor();
  await go(['Enter','requestExit'],['Escape','cancelExit'],['Escape','requestExit'],['Enter','cancelExit'],
    ['ArrowRight','confirmExit'],['Enter','start'],['Escape',reactor]);
  const third=await join(link,'Cara');
  await tv.locator(reactor+':disabled').waitFor();
  await focused(tv,draw);
  await go(['ArrowRight',rush],['Enter','start'],['ArrowDown','settings'],['Enter',minus],
    ['ArrowDown','#seconds-30'],['ArrowRight','#seconds-45'],['ArrowDown','#settings .primary'],
    ['Enter','settings'],['Escape',rush]);
  await go(['ArrowRight','[data-game=tower-drop]'],['ArrowRight','[data-game=snout-scouts]'],['ArrowRight','[data-game=race]'],['ArrowRight',draw],['ArrowUp','tvs'],['ArrowRight','roster'],['Enter','back']);
  for(const name of ['Dot','Ellen','Fay','Greg']) await join(link,name);
  await tv.locator('.member').nth(6).waitFor();
  await tv.setViewportSize({width:320,height:375});
  await tv.waitForFunction(()=>{const list=document.querySelector('.roster');return list.scrollHeight>list.clientHeight;});
  const players=tv.locator('.roster [data-act^="kick-"]');
  for(let i=0;i<7;i++){
    await tv.keyboard.press('ArrowDown');
    assert.ok(await players.nth(i).evaluate(b=>b===document.activeElement));
  }
  assert.ok(await tv.locator('.roster').evaluate(el=>el.scrollTop>0));
  await go(['Enter','#decline'],['Escape','[data-act^="kick-"]']);
  await tv.setViewportSize({width:1280,height:720});
  await go(['Escape','roster'],['ArrowRight','gear'],['Enter','plain'],['ArrowUp','#music'],
    ['ArrowDown','plain'],['ArrowDown','privacy'],['ArrowDown','other'],['ArrowDown','reset'],['Enter','#decline'],
    ['ArrowRight','#approve'],['Escape','reset'],['ArrowDown','end'],['Enter','#decline'],
    ['ArrowRight','#approve'],['Enter','.join-link']);
  await third.locator('.join-link').waitFor();
});

async function linkTV(host,guest) {
  await keys(host,['ArrowUp','tvs'],['Enter','inviteTV'],['Enter']);
  const code=(await host.locator('.tv-code').innerText()).replace(' ','');
  assert.match(code,/^\d{8}$/);
  await focused(host,'back');
  await focused(guest,draw);
  await keys(guest,['ArrowUp','tvs'],['Enter','inviteTV'],['ArrowRight','digit1'],['Back','tvs'],
    ['Enter','inviteTV'],['ArrowRight','digit1']);
  const grid=[...'123456789'].map(n=>'digit'+n).concat(['clear','digit0','erase']);
  let index=0;
  for(const [i,digit] of [...code].entries()) {
    const next=grid.indexOf('digit'+digit);
    while(Math.floor(index/3)!==Math.floor(next/3)) {
      const step=index<next?3:-3;
      index+=step;
      await keys(guest,[step===3?'ArrowDown':'ArrowUp',grid[index]]);
    }
    while(index!==next) {
      const step=index<next?1:-1;
      index+=step;
      await keys(guest,[step===1?'ArrowRight':'ArrowLeft',grid[index]]);
    }
    await keys(guest,['Enter',i===7?'tvs':'digit'+digit]);
    if(i<7) assert.equal(await guest.locator('.televisions [role=status]').innerText(),code.slice(0,i+1).padEnd(8,'·'));
  }
  await focused(host,'tvs');
  await keys(host,['ArrowDown',draw]);
}

test('D-pad linking, guest focus, shared sound, removal and departure',{timeout:90000},async t=>{
  const {open,join}=await setup(t,'en');
  const host=await open(), guest=await open();
  await focused(host,draw);
  await linkTV(host,guest);
  await keys(guest,['ArrowRight','roster']);
  await keys(host,['ArrowRight',reactor]);
  await guest.locator(reactor+'.following').waitFor();
  await focused(guest,'roster');
  assert.equal(await guest.locator('.card:enabled, #language button:enabled').count(),0);
  for(const [tv,name] of [[host,'Ann'],[guest,'Tom']]) {
    await keys(tv,['ArrowDown','enlarge'],['Enter','plain']);
    await join(await tv.locator('.invite a').getAttribute('href'),name);
    await keys(tv,['Escape','enlarge']);
  }
  await keys(host,['ArrowUp',reactor],['Enter','start'],['Enter','requestExit']);
  await guest.locator('.machine').waitFor();
  await focused(guest,'tvs');
  await keys(host,['ArrowLeft','#music'],['ArrowLeft','matchPlayers'],['ArrowLeft','tvs'],['ArrowLeft',menu],['Enter','[data-voice=all]'],['Enter','[data-voice=all]'],
    ['ArrowDown','[data-voice=level]'],['ArrowLeft','[data-voice=level]']);
  assert.equal(await host.locator('[data-voice=all]').getAttribute('aria-pressed'),'true');
  assert.equal(await host.locator('[data-voice=level]').inputValue(),'99');
  await host.context().setOffline(true);
  await host.locator('#connection').waitFor();
  await host.context().setOffline(false);
  await host.locator('#connection').waitFor({state:'hidden'});
  await focused(host,'[data-voice=level]');
  await keys(host,['ArrowDown','[data-voice="2"]'],['Enter','[data-voice="2"]']);
  assert.equal(await host.locator('[data-voice="2"]').getAttribute('aria-pressed'),'true');
  await keys(host,['Back',menu],['ArrowRight','tvs'],['Enter','remove-2'],['Enter','#decline'],['Back','remove-2'],
    ['Back','tvs'],['ArrowRight','matchPlayers'],['ArrowRight','#music'],['ArrowRight','requestExit'],['Enter','cancelExit']);
  await guest.locator('.decision').waitFor();
  assert.equal(await guest.locator('.decision button').count(),0);
  await keys(host,['ArrowRight','confirmExit'],['Enter','start'],['Escape',reactor]);
  await guest.locator('.card').first().waitFor();
  await keys(guest,['Enter','remove-2'],
    ['Enter','#decline'],['ArrowRight','#approve'],['Enter','.join-link']);
  await host.locator('.listeners').waitFor({state:'hidden'});
  await focused(host,reactor);
  await keys(host,['ArrowLeft',draw]);
  const other=await open();
  await linkTV(host,other);
  await keys(host,['ArrowUp','tvs'],['Enter','inviteTV'],
    ['ArrowDown','remove-3'],['Enter','#decline'],['ArrowRight','#approve'],['Enter','inviteTV']);
  await focused(other,'.join-link');
  await keys(host,['Escape','tvs'],['ArrowRight','roster'],['ArrowRight','gear'],['Enter','plain'],['ArrowDown','privacy'],['ArrowDown','other'],['ArrowDown','reset'],['ArrowDown','end'],
    ['Enter','#decline'],['ArrowRight','#approve'],['Enter','.join-link']);
});
