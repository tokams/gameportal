import {attach,observePage} from './tv-pairing.mjs';
import {liveOrigin} from './live.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {catalogs} from '../server/catalog.ts';
import {games} from '../server/registry.ts';
import {translator} from '../public/i18n.js';
import {Dictionary} from '../games/category-rush/server/dictionary.ts';
import {controlledMedia} from './controlled-media.mjs';
import {checkKeyboard,checkTargets} from './keyboard.mjs';

const prompts=new Dictionary(':memory:').active;
for(const locale of ['en','pl']) for(const classic of [false,true]) {
  test((classic?'Classic on linked TVs and eight phones, ':'Category Rush on linked TVs and two phones, ')+locale,{timeout:80000},async t=>{
    const origin=liveOrigin??'http://127.0.0.1:18105';
    const translate=translator(catalogs(games),locale);
    if(!liveOrigin) {
      const server=createPortal(origin,'rush',games).listen(18105,'127.0.0.1');
      t.after(()=>server.close());
    }
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    t.after(()=>browser.close());
    const errors=[];
    const open=async phone=>{
      const page=await browser.newPage(phone
        ?{locale:locale==='pl'?'en':'pl',isMobile:true,hasTouch:true,viewport:{width:390,height:844}}
        :{locale,viewport:{width:1440,height:810}});
      page.setDefaultTimeout(8500);
      if(phone && !liveOrigin) await page.addInitScript(controlledMedia);
      observePage(page,errors);
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin+(phone?'/join':''));
      return page;
    };
    const shot=async(page,label)=>{
      if(process.env.PREVIEW) await page.screenshot({animations:'disabled',path:process.env.PREVIEW+'/rush-'+label+'-'+locale+'.png'});
    };
    const tv=await open(false);
    const press=id=>tv.locator('[data-act='+id+']').click();
    const code=await tv.locator('.game-code').textContent();
    const guest=await open(false);
    await guest.setViewportSize({width:1280,height:720});
    if(classic) await guest.emulateMedia({reducedMotion:'reduce'});
    await attach(tv,guest);
    const guestCode=await guest.locator('.game-code').textContent();
    assert.notEqual(guestCode,code);
    const phones=[];
    for(const name of (classic?['Mia','Leo','Ana','Ben','Ewa','Max','Ola','Jan-Longlastname']:['Mia','Leo'])) {
      const p=await open(true);
      await p.locator('#code').fill(phones.length?guestCode:code);
      await p.locator('#code').press('Enter');
      await p.locator('#nickname').fill(name);
      await p.locator('form .primary').tap();
      await p.locator('.waiting').waitFor();
      assert.equal(await p.locator('html').getAttribute('lang'),locale);
      phones.push(p);
    }
    const [a,b]=phones;
    await b.setViewportSize({width:320,height:844});
    const all=[tv,guest,...phones];
    const phase=value=>Promise.all(all.map(p=>p.locator('.rush[data-phase='+value+']').waitFor({timeout:14000})));

    await tv.locator('[data-game=category-rush]').click();
    await tv.locator('.lobby').getByText(translate('rush.title'),{exact:true}).waitFor();
    assert.ok(await tv.locator('.lobby .description').evaluate(el=>el.scrollHeight<=el.clientHeight+1));

    await press('settings');
    await tv.keyboard.press('ArrowDown');
    assert.equal(await tv.evaluate(()=>document.activeElement.id),'seconds-30');
    await tv.keyboard.press('ArrowLeft');
    assert.equal(await tv.locator('#seconds-15').isChecked(),true);
    if(classic) {
      await tv.locator('#mode-classic').check();
      assert.ok(await tv.locator('#classicSeconds-10').isChecked());
      await tv.locator('#mode-rush').check();
      assert.ok(await tv.locator('#seconds-15').isChecked());
      await tv.locator('#mode-classic').check();
    }
    if(classic || liveOrigin) {
      await tv.locator('#clear').click();
      await tv.locator('#pick-city').check();
      assert.equal(await tv.locator('#settings [type=checkbox]:disabled').count(),liveOrigin && locale==='pl'?0:13);
    }
    const dense=classic && !liveOrigin;
    await tv.locator('#rounds').fill(dense?'2':'1');
    await tv.locator('#settings .primary').click();
    await tv.locator('#settings').waitFor({state:'hidden'});
    await press('start');
    await phase('countdown');
    await shot(tv,'countdown');
    const input=a.locator('#rush-answer');
    await input.tap();
    await phase('play');
    assert.ok(await input.evaluate(el=>el===document.activeElement));
    const {category,letter}=await tv.locator('.rush[data-category]').evaluate(el=>el.dataset);
    const prompt=prompts[locale].find(p=>p.category===category && p.letter===letter);
    assert.ok(prompt);
    const word=prompt.example;
    const ready=(p,button='roundReady')=>p.getByRole('button',{name:translate('rush.'+button),exact:true}).tap();
    const progress=(page,count,total)=>page.locator('.ready-progress').filter({
      hasText:translate('rush.readyProgress',{count,total})}).waitFor();
    await shot(tv,'play');
    await shot(a,'phone');
    if(classic) {
      assert.equal(category,'city');
      const typed=word.toUpperCase()===word?word.toLowerCase():word.toUpperCase();
      const others=[...new Map([...prompt.exact.values()].map(c=>[c.group,c.display])).values()].filter(x=>x!==word);
      const save=async(p,text)=>{
        await p.fill('#rush-answer',text);
        await p.press('#rush-answer','Enter');
        await p.locator('.saved-answer:visible').waitFor();
        assert.equal(await p.locator('.saved-answer strong').textContent(),text);
      };
      await input.fill('draft');
      await input.evaluate(el=>{window.original=el;el.setSelectionRange(2,3)});
      await save(b,typed);
      for(const screen of [tv,guest]) {
        await screen.locator('.rush-seat.sent').waitFor();
        assert.equal(await screen.locator('.rush-seat').count(),8);
        assert.equal(await screen.locator('.awards').count(),0);
        assert.ok(!(await screen.locator('.rush').textContent()).includes(typed));
      }
      assert.ok(await input.evaluate(el=>el===original && document.activeElement===el && el.selectionStart===2 && el.selectionEnd===3));
      assert.equal(await input.inputValue(),'draft');
      await save(a,word);
      await shot(tv,'speed');
      await shot(b,'saved');
      await Promise.all([word,others[0],others[0],others[1],others[2]??word].map((text,i)=>save(phones[i+2],text)));
      await a.reload();
      await a.locator('.saved-answer button').waitFor();
      await a.locator('.saved-answer button').tap();
      assert.ok(await a.locator('#rush-answer').evaluate(el=>el===document.activeElement));
      assert.equal(await a.inputValue('#rush-answer'),word);
      await save(a,'<unverified>');
      await shot(tv,'sent');
      await tv.evaluate(()=>{
        window.beats=[];
        new MutationObserver(()=>beats.push(performance.now())).observe(document.querySelector('.playfield'),
          {subtree:true,attributes:true,attributeFilter:['data-beat']});
      });
      await phase('result');
      await guest.locator('.awards').waitFor();
      await ready(b);
      await progress(guest,1,8);
      await tv.locator('[data-beat=shared]').waitFor();
      await shot(tv,'shared');
      await tv.locator('[data-beat=unique]').waitFor();
      await shot(tv,'unique');
      await tv.locator('[data-beat=bonus]').waitFor();
      await shot(tv,'bonus');
      await tv.locator('.awards').waitFor();
      const beats=await tv.evaluate(()=>window.beats);
      assert.equal(beats.length,4);
      for(let n=1;n<beats.length;n++) assert.ok(beats[n]-beats[n-1]>=2500,'Score reveals should stay readable');
      await tv.waitForFunction(()=>document.querySelector('.awards .total').textContent==='7');
      for(const screen of [tv,guest]) {
        const rows=screen.locator('.awards tbody tr');
        assert.equal(await rows.count(),8);
        assert.equal(await rows.first().locator('.typed').textContent(),typed);
        assert.equal(await rows.first().locator('.matched').textContent(),word);
        assert.equal(await rows.first().locator('.points').textContent(),'+7');
        assert.equal(await rows.first().locator('.matched').getAttribute('rowspan'),'2');
        assert.equal(await rows.nth(6).locator('.typed').textContent(),'<unverified>');
        assert.equal(await rows.nth(7).locator('.typed').textContent(),'—');
        assert.equal(await screen.locator('.awards unverified').count(),0);
        assert.ok(await screen.locator('.rush-stage').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
        await checkTargets(screen,'.awards tbody tr,.rush-review footer');
        await screen.locator('.awards').evaluate(el=>window.board=el);
      }
      for(const p of phones) {
        assert.equal(await p.locator('.receipt').count(),1);
        assert.ok(await p.locator('.rush').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await checkTargets(p,'.vote');
      }
      assert.equal(await a.locator('.word').textContent(),'<unverified>');
      assert.equal(await b.locator('.typed').textContent(),typed);
      assert.equal(await b.locator('.word').textContent(),word);
      await ready(b,'undoReady');
      await progress(tv,0,8);
      await Promise.all(phones.slice(0,5).map(p=>ready(p)));
      await progress(tv,5,8);
      await shot(a,'classic-miss');
      await shot(b,'classic-match');
      await shot(tv,'classic');
      await shot(guest,'720p');
      for(const screen of [tv,guest]) assert.ok(await screen.locator('.awards').evaluate(el=>el===board));
      if(dense) {
        await Promise.all(phones.slice(5).map(p=>ready(p)));
        await phase('countdown');
        await phase('play');
        const next=await tv.locator('.rush-stage').getAttribute('data-letter');
        const city=prompts[locale].find(p=>p.category==='city' && p.letter===next);
        const choices=[...new Map([...city.exact.values()].map(c=>[c.group,c.display])).values()];
        const pairs=locale==='en';
        await Promise.all(phones.map((p,i)=>save(p,choices[pairs?Math.floor(i/2):i])));
        assert.equal(await tv.locator('.rush-seat.sent').count(),8);
        await phase('result');
        await progress(guest,0,8);
        const cards=tv.locator('.reveal-cards article');
        await cards.first().waitFor();
        assert.equal(await cards.count(),pairs?4:8);
        await checkTargets(tv,'.reveal-cards article');
        await shot(tv,pairs?'four-pairs':'eight-unique');
        await Promise.all(phones.slice(0,5).map(p=>ready(p)));
      }
      await Promise.all(phones.slice(5,7).map(p=>ready(p)));
      await progress(tv,7,8);
      await phones.at(-1).close();
      await progress(tv,7,7);
      const digits=guest.locator('.return-code b');
      assert.equal((await digits.innerText()).replace(' ',''),guestCode.replace(' ',''));
      assert.equal(await tv.locator('.return-code').count(),0);
      if(process.env.PREVIEW) await guest.screenshot({mask:[digits],path:process.env.PREVIEW+'/offline-'+locale+'.png'});
      await guest.locator('[data-act=matchPlayers]').click();
      assert.equal(await guest.locator('.match-players .member').count(),8);
      assert.equal(await guest.locator('.match-players [data-act^="kick-"]').count(),0);
      await guest.keyboard.press('Escape');
      const returning=await open(true);
      await returning.fill('#code',guestCode);
      await returning.press('#code','Enter');
      await returning.fill('#return-name','Jan-Longlastname');
      await returning.press('#return-name','Enter');
      const number=await returning.locator('.tv-code').innerText();
      await tv.locator('[data-act=matchPlayers] b').waitFor();
      const remote=async(...keys)=>{for(const key of keys) await tv.keyboard.press(key)};
      await remote('ArrowLeft','ArrowLeft');
      await tv.locator('[data-act=matchPlayers]:focus').waitFor();
      await remote('Enter');
      const request=tv.locator('.seat-request strong');
      assert.equal(await request.innerText(),number);
      if(process.env.PREVIEW) await tv.screenshot({mask:[request],path:process.env.PREVIEW+'/players-'+locale+'.png'});
      await remote('Enter');
      await tv.locator('#decline:focus').waitFor();
      await remote('ArrowRight','Enter');
      await returning.locator('.receipt').waitFor();
      await progress(tv,7,8);
      await digits.waitFor({state:'hidden'});
      await remote('Escape','Enter');
      await tv.locator('.match-players [data-act=back]:focus').waitFor();
      for(let n=0;n<8;n++) await remote('ArrowDown');
      await tv.locator('.member').filter({hasText:'Jan-Longlastname'}).locator('button:focus').waitFor();
      await remote('Enter','Enter');
      assert.equal(await tv.locator('.match-players .member').count(),8);
      await remote('Enter','ArrowRight','Enter');
      await returning.getByText(translate('removed'),{exact:true}).waitFor();
      await progress(tv,7,7);
      assert.equal(await tv.locator('.match-players .member').count(),7);
      await remote('Escape');
      await ready(a,'readyContinue');
      await tv.locator('[data-act=skipFinale]').waitFor();
      assert.equal(await guest.locator('[data-act=skipFinale]').count(),0);
      await press('skipFinale');
      await tv.locator('.rush-scores').waitFor();
      assert.equal(await guest.locator('.scores button').count(),0);
      await press('games');
      assert.deepEqual(errors,[]);
      return;
    }
    const feedback=translate('rush.unknown');
    await Promise.all(phones.map(async p=>{
      const answer=p.locator('#rush-answer');
      if(!liveOrigin) await p.evaluate(()=>media.start());
      await checkKeyboard(p,'#rush-answer','#rush-answer,.rush .submit',async()=>{
        await checkTargets(p,'#rush-answer,.rush .submit,.talk,.always');
        await answer.tap();
        // A repeated letter tests private feedback without creating live dictionary reports.
        await answer.fill(liveOrigin?letter.repeat(7):letter+'zzzzzz');
        if(!liveOrigin){
          await answer.evaluate(el=>{window.original=el;el.setSelectionRange(2,2)});
          await p.locator('.always').tap();
          await p.evaluate(()=>media.permission());
          await p.evaluate(()=>media.grant({selected:media.me,speaker:media.me}));
          await p.getByText(translate('turnOff'),{exact:true}).waitFor();
          await checkTargets(p,'.talk,.always');
          await p.locator('.always').tap();
          await p.evaluate(()=>media.grant({selected:null,speaker:null}));
          await p.locator('.talk').tap();
          await p.evaluate(()=>media.permission());
          assert.ok(await answer.evaluate(el=>el===original && document.activeElement===el && el.selectionStart===2));
          assert.equal(await answer.inputValue(),letter+'zzzzzz');
        }
        await p.locator('.rush .submit').tap();
        await p.locator('.rush [role=status]').filter({hasText:feedback}).waitFor();
        await checkTargets(p,'#rush-answer,.rush .submit,.rush [role=status],.talk,.always');
        await shot(p,'keyboard-'+p.viewportSize().width);
      });
    }));
    for(const page of [tv,guest]) assert.equal(await page.getByText(feedback,{exact:true}).count(),0);
    await input.fill(word);
    await a.locator('.rush .submit').tap();
    await phase('result');
    await shot(tv,'result');
    for(const p of all) assert.equal(await p.locator('.rush-answer-word').textContent(),word);
    await ready(a);
    await progress(guest,1,2);
    await ready(a,'undoReady');
    await progress(tv,0,2);
    await ready(a);
    await ready(b);
    await phase('finale');
    assert.equal(await tv.locator('.rank-portal .portrait').count(),0);
    await press('skipFinale');
    await phase('scores');
    await shot(tv,'scores');
    for(const p of all) assert.ok((await p.locator('.rush').textContent()).includes(translate('rush.win',{name:'Mia'})));
    assert.equal(await guest.locator('.scores button').count(),0);
    await tv.locator('.scores [data-act=start]:focus').waitFor();
    await press('games');
    assert.equal(await tv.locator('.game-code').textContent(),code);
    await tv.locator('[data-game=dont-press-it]').click();
    await tv.locator('[data-act=start]:enabled').waitFor();
    assert.deepEqual(errors,[]);
  });
}
