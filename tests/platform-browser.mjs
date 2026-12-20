import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {defaults,settings} from '../games/draw-and-guess/server/settings.ts';
import {duel} from './fixtures.ts';
import {translator} from '../public/i18n.js';
import {checkKeyboard} from './keyboard.mjs';

async function invitation(tv) {
  await tv.locator('[data-act=enlarge]').click();
  const link=await tv.locator('.invite a').getAttribute('href');
  await tv.locator('[data-act=back]').click();
  return link;
}

async function checkAvatarGrid(phone) {
  const layout=await phone.locator('.faces').evaluate(grid=>{
    const box=el=>el.getBoundingClientRect();
    const area=box(grid),buttons=[...grid.querySelectorAll('button')].map(box);
    return {
      belowNavigation:box(grid.previousElementSibling).bottom<=area.top+1,
      fits:buttons.every(b=>b.width>=44 && b.height>=44 && b.left>=area.left-1 && b.right<=area.right+1),
      separate:buttons.every((b,i)=>buttons.slice(i+1).every(c=>
        b.right<=c.left || c.right<=b.left || b.bottom<=c.top || c.bottom<=b.top))
    };
  });
  assert.deepEqual(layout,{belowNavigation:true,fits:true,separate:true});
}

test('only the display plays all nine M4As, reshuffles, and remembers mute', {timeout:45000},async t=>{
  const origin='http://127.0.0.1:18099';
  const server=createPortal(origin,'music',games).listen(18099,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required','--mute-audio']});
  t.after(async()=>{await browser.close();server.close()});
  const tv=await browser.newPage({locale:'en-US'});
  tv.setDefaultTimeout(6000);
  const phone=await browser.newPage();
  const errors=[],phoneMusic=[];
  tv.on('pageerror',e=>errors.push(e.message));
  tv.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text())});
  phone.on('request',req=>{if(req.url().startsWith(origin+'/music'))phoneMusic.push(req.url())});
  // Let the browser apply autoplay policy before Playwright evaluates anything on the TV.
  await Promise.all([tv.waitForRequest(req=>req.resourceType()==='media'),tv.goto(origin)]);
  assert.ok(await tv.locator('audio').evaluate(a=>a.paused));
  await phone.goto(await invitation(tv));
  await phone.locator('#nickname').fill('Leo');
  await phone.locator('form .primary').click();
  await phone.locator('.waiting').waitFor();
  await tv.locator('.card').first().click();
  await tv.locator('.lobby').waitFor();
  const audio=tv.locator('audio');
  const played=[];
  for(let i=0;i<10;i++){
    await tv.waitForFunction(last=>{
      const a=document.querySelector('audio');
      return a.currentSrc!==last && !a.paused && a.currentTime>0 && a.readyState>=2;
    },played.at(-1));
    played.push(await audio.evaluate(a=>a.currentSrc));
    if(i<9) await audio.evaluate(a=>a.currentTime=a.duration-0.18);
  }
  assert.equal(new Set(played.slice(0,9)).size,9);
  assert.notEqual(played[8],played[9]);
  await tv.locator('[data-act=games]').click();
  await tv.locator('.card').first().waitFor();
  assert.equal(await audio.evaluate(a=>a.currentSrc),played[9]);
  await tv.locator('#music').click();
  assert.ok(await audio.evaluate(a=>a.paused));
  await tv.reload();
  await tv.locator('audio').waitFor({state:'attached'});
  await tv.locator('.card').first().click();
  await tv.locator('.lobby').waitFor();
  assert.ok(await audio.evaluate(a=>a.paused && !a.currentSrc));
  await tv.locator('#music').click();
  await tv.locator('#music[aria-pressed=true]').waitFor();
  await tv.locator('[data-act=gear]').click();
  await tv.locator('[data-act=end]').click();
  await tv.locator('#approve').click();
  await tv.locator('.center h1').waitFor();
  assert.equal(await audio.count(),0);
  assert.deepEqual(phoneMusic,[]);
  assert.deepEqual(errors,[]);
});

test('TV sessions, live EN/PL changes, avatar race, browsing and separate displays', {timeout:70000},async t=>{
  const origin='http://127.0.0.1:18098';
  const game={...duel,id:'draw-and-guess',max:8,defaults,settings};
  const server=createPortal(origin,'platform',[game]).listen(18098,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome'});
  t.after(async()=>{await browser.close();server.close()});
  const errors=[];
  const frames=[];
  async function open(path,locale,phone=false){
    const p=await browser.newPage({locale,viewport:phone?{width:390,height:844}:{width:1440,height:810},hasTouch:phone,isMobile:phone});
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    p.on('websocket',socket=>frames.push(socket));
    p.setDefaultTimeout(4500);
    if(path==='/join')await p.context().grantPermissions([],{origin});
    await p.goto(origin+path);
    return p;
  }
  const tv=await open('/','en-US');
  const pl=await open('/','pl-PL');
  const code=await tv.locator('.game-code').textContent();
  assert.notEqual(await pl.locator('.game-code').textContent(),code);
  const invite=await invitation(tv);
  const shot=async(p,id)=>{if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW+'/'+id+'.png'})};
  await shot(tv,'home-en');
  await shot(pl,'home-pl');
  const p1=await open(invite.slice(origin.length),'pl-PL',true);
  const p2=await open('/join','en-US',true);
  await p2.locator('.mini-portal').waitFor();
  assert.ok(await p2.locator('.lens').isHidden());
  await checkKeyboard(p2,'#code','.entry input,.entry button,.entry label');
  assert.equal(await p2.getByRole('link',{name:'Privacy policy'}).getAttribute('href'),'/privacy');
  await shot(p2,'code');
  await p2.locator('#code').fill(code);
  await p2.locator('#code').press('Enter');
  for(const [i,p] of [p1,p2].entries()){
    await p.getByLabel('Nickname').fill('Adam'+i);
    assert.equal(await p.locator('#language').count(),0);
  }
  await shot(p1,'join-en');
  await checkKeyboard(p1,'#nickname','.entry .faces,.entry input,.entry nav',()=>checkAvatarGrid(p1));
  await p1.locator('form .primary').tap();
  await p1.locator('.waiting').waitFor();
  await p2.getByText('Already taken').waitFor();
  assert.equal(await p2.locator('.faces small').textContent(),'Adam0');
  await p2.setViewportSize({width:320,height:640});
  await checkAvatarGrid(p2);
  await p2.locator('[data-act=next]').tap();
  await checkAvatarGrid(p2);
  await p2.setViewportSize({width:390,height:844});
  await p2.locator('[data-act="pick-9"]').tap();
  await shot(p2,'picker-en');
  assert.equal(await p2.locator('#nickname').inputValue(),'Adam1');
  await p2.locator('form .primary').tap();
  await p2.locator('.waiting').waitFor();
  const p3=await open('/join','pl-PL',true);
  await p3.locator('#code').fill(code);
  await p3.locator('#code').press('Enter');
  await p3.locator('#nickname').fill('Łucja');
  await tv.locator('[data-act=lang-pl]').click();
  for(const p of [tv,p1,p2,p3]) await p.locator('html[lang=pl]').waitFor({state:'attached'});
  assert.equal(await p3.locator('#nickname').inputValue(),'Łucja');
  assert.equal(await p3.getByRole('link',{name:'Polityka prywatności'}).getAttribute('href'),'/privacy/pl');
  assert.ok(await p3.locator('#nickname').evaluate(el=>el===document.activeElement));
  await shot(p3,'join-pl');
  await p1.locator('.edit').tap();
  await shot(p1,'picker-pl');
  await p1.locator('[data-act=pick-2]').tap();
  await p1.locator('form .primary').tap();
  await tv.locator('.a2').waitFor();
  const connections=frames.length;
  for(const lang of ['pl','en']){
    if(lang==='en') {
      await tv.locator('[data-act=lang-en]').click();
      await tv.locator('html[lang=en]').waitFor({state:'attached'});
    }
    await tv.locator('.card').first().click();
    await tv.locator('.lobby').waitFor();
    await p1.locator('.summary').waitFor();
    await shot(tv,'lobby-'+lang);
    await shot(p1,'wait-'+lang);
    await tv.locator('[data-act=games]').click();
    await tv.locator('.card').first().waitFor();
    assert.equal(await tv.locator('.game-code').textContent(),code);
    await p1.locator('.waiting:not(:has(.summary))').waitFor();
  }
  assert.equal(frames.length,connections);
  await tv.reload();
  assert.equal(await tv.locator('.game-code').textContent(),code);
  await p1.reload();
  await p1.locator('.identity .a2').waitFor();
  assert.equal(await tv.locator('.seat:not(.empty)').count(),2);
  assert.equal(await pl.locator('.seat:not(.empty)').count(),0);
  // Reuse the tab as a phone camera does, including from an ended session.
  await p1.goto(invite);
  await p1.locator('.identity .a2').waitFor();
  assert.equal(await tv.locator('.seat:not(.empty)').count(),2);
  await p1.goto(await invitation(pl));
  await p1.locator('#nickname').fill('Mia');
  await p1.locator('form .primary').tap();
  await p1.locator('.waiting').waitFor();
  await pl.locator('[data-act=gear]').click();
  await pl.locator('[data-act=end]').click();
  await pl.locator('#approve').click();
  await p1.locator('.center a[href="/join"]').waitFor();
  await p1.goto(invite);
  await p1.locator('#nickname').waitFor();
  await tv.locator('.card').first().click();
  await tv.locator('#draw-roundsMinus').waitFor();
  await tv.setViewportSize({width:390,height:844});
  await tv.waitForFunction(()=>document.querySelector('main').getBoundingClientRect().height===844);
  await tv.locator('#draw-roundsMinus').click();
  await tv.locator('[data-row=rounds] output').filter({hasText:'3'}).waitFor();
  await tv.setViewportSize({width:1440,height:810});
  await tv.locator('[data-act=games]').click();
  await tv.locator('.shelf').waitFor();
  await tv.waitForFunction(()=>!document.querySelector('.landscape').getAnimations().length);
  const bundle=await (await fetch(origin+'/catalog.json')).json();
  const tr=translator(bundle,'pl');
  assert.deepEqual([1,2,5,12,22].map(count=>tr('count',{count})),['1 gracz','2 graczy','5 graczy','12 graczy','22 graczy']);
  for(const height of [720,1080]) {
    await tv.setViewportSize({width:height*16/9,height});
    await tv.waitForFunction(h=>document.querySelector('main').getBoundingClientRect().height===h,height);
    const gate=await tv.locator('.aperture').boundingBox();
    const first=await tv.locator('.card').first().boundingBox();
    for(const count of [1,2,5]) {
      await tv.evaluate(count=>{
        const shelf=document.querySelector('.shelf');
        while(shelf.children.length<count) shelf.append(shelf.firstElementChild.cloneNode(true));
        shelf.lastElementChild.scrollIntoView({inline:'end'});
      },count);
      const card=await tv.locator('.card').last().boundingBox();
      assert.ok(card.x>=0 && card.x+card.width<=height*16/9);
      assert.ok(Math.abs(card.width-first.width)<.1);
      assert.deepEqual(await tv.locator('.aperture').boundingBox(),gate);
    }
  }
  assert.deepEqual(errors,[]);
});

test('Orbit, plain invitation, two-player repairs and capacity changes share one room', {timeout:55000},async t=>{
  const origin='http://127.0.0.1:18100';
  const server=createPortal(origin,'orbit',games).listen(18100,'127.0.0.1');
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  t.after(async()=>{await browser.close();server.close()});
  const errors=[];
  const create=async phone=>{
    const p=await browser.newPage({locale:'en-US',hasTouch:phone,isMobile:phone,
      viewport:phone?{width:390,height:844}:{width:1920,height:1080}});
    p.setDefaultTimeout(6500);
    p.on('pageerror',error=>errors.push(error.message));
    return p;
  };
  const tv=await create(false);
  const press=(p,id)=>p.locator('[data-act='+id+']').click();
  const focus=p=>p.evaluate(()=>document.activeElement.dataset.act || document.activeElement.dataset.game);
  const shot=async(p,name)=>{if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW+'/'+name+'.png'})};
  await tv.goto(origin);
  await tv.locator('.card').first().waitFor();
  assert.equal(await focus(tv),'draw-and-guess');
  const code=await tv.locator('.game-code').textContent();
  await tv.keyboard.press('ArrowRight');
  await tv.keyboard.press('ArrowDown');
  assert.equal(await focus(tv),'enlarge');
  await tv.keyboard.press('ArrowUp');
  assert.equal(await focus(tv),'dont-press-it');
  await press(tv,'gear');
  assert.equal(await focus(tv),'plain');
  await press(tv,'plain');
  const link=await tv.locator('.invite a').getAttribute('href');
  await tv.keyboard.press('Escape');
  assert.equal(await focus(tv),'gear');
  await press(tv,'enlarge');
  await tv.locator('img.pattern').waitFor({timeout:22000});
  await press(tv,'plain');
  assert.equal(await tv.locator('.invite a').getAttribute('href'),link);
  await tv.goBack();
  await tv.locator('.expanded:not(.plain)').waitFor();
  assert.equal(await focus(tv),'plain');
  await press(tv,'back');
  assert.equal(await focus(tv),'enlarge');
  const phones=[];
  for(const name of ['Mia','Leo']) {
    const p=await create(true);
    await p.goto(link);
    await p.locator('#nickname').fill(name);
    await p.locator('form .primary').tap();
    await p.locator('.waiting').waitFor();
    phones.push(p);
  }
  const [a,b]=phones;
  await tv.locator('img.pattern[data-settled="true"]').waitFor({timeout:26000});
  await shot(tv,'orbit-two');
  await tv.locator('[data-game=dont-press-it]').click();
  await tv.locator('.lobby').waitFor();
  assert.equal(await tv.locator('.game-code,.aperture img').count(),0);
  await press(tv,'gear');
  assert.equal(await tv.locator('[data-act=plain]').count(),0);
  await press(tv,'back');
  await press(tv,'start');
  await tv.locator('.machine').waitFor();
  await a.getByText('Set “Banana” to 7!').waitFor();
  await b.getByText('Disconnect “Chicken”!').waitFor();
  await shot(tv,'reactor');
  await shot(a,'chicken');
  await shot(b,'banana');
  await press(b,'set');
  await b.getByText('Try again').waitFor();
  await press(a,'disconnect');
  await tv.getByText('1 / 2 repairs').waitFor();
  for(let i=5;i<=7;i++) {
    await press(b,'plus');
    await b.getByText(String(i),{exact:true}).waitFor();
  }
  await press(b,'set');
  await tv.getByText('Machine saved!').waitFor();
  await press(tv,'start');
  await b.getByText('4',{exact:true}).waitFor();
  await press(tv,'requestExit');
  await press(tv,'confirmExit');
  await press(tv,'games');
  assert.equal(await tv.locator('.game-code').textContent(),code);
  const c=await create(true);
  await c.goto(link);
  await c.locator('#nickname').fill('Nora');
  await c.locator('form .primary').click();
  await tv.locator('[data-game=dont-press-it]:disabled').waitFor();
  await press(tv,'lang-pl');
  await press(tv,'gear');
  await tv.getByText('Pokaż zwykły kod QR').waitFor();
  await press(tv,'reset');
  await tv.locator('#approve').click();
  await tv.waitForFunction(old=>document.querySelector('.game-code')?.textContent!==old,code);
  const next=await invitation(tv);
  assert.notEqual(next,link);
  assert.equal(await tv.locator('.seat').count(),3);
  const expired=await create(true);
  await expired.goto(link);
  await expired.locator('.recovery').waitFor();
  await press(expired,'manual');
  await expired.locator('#code').fill(await tv.locator('.game-code').textContent());
  await expired.locator('form .primary').tap();
  await expired.locator('#nickname').fill('Finn');
  await expired.locator('form .primary').tap();
  await tv.getByText('Finn',{exact:true}).waitFor();
  await shot(tv,'orbit-four');
  assert.deepEqual(errors,[]);
});
