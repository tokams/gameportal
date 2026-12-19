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
      if(process.env.PREVIEW) await page.screenshot({path:process.env.PREVIEW+'/rush-'+label+'-'+locale+'.png'});
    };
    const tv=await open(false);
    const press=id=>tv.locator('[data-act='+id+']').click();
    const code=await tv.locator('.game-code').textContent();
    const guest=await open(false);
    await attach(tv,guest);
    const guestCode=await guest.locator('.game-code').textContent();
    assert.notEqual(guestCode,code);
    const phones=[];
    for(const name of (classic?['Mia','Leo','Ana','Ben','Ewa','Max','Ola','Jan']:['Mia','Leo'])) {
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
    const phase=value=>Promise.all(all.map(p=>p.locator('.rush[data-phase='+value+']').waitFor()));
    await shot(tv,'shelf');
    await tv.locator('[data-game=category-rush]').click();
    await tv.locator('.lobby').getByText(translate('rush.title'),{exact:true}).waitFor();
    assert.ok(await tv.locator('.lobby .description').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    await shot(tv,'lobby');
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
      await tv.locator('#clear').click();
      await tv.locator('#pick-city').check();
      assert.equal(await tv.locator('#settings [type=checkbox]:disabled').count(),13);
    }
    await tv.locator('#rounds').fill('1');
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
    await shot(tv,'play');
    await shot(a,'phone');
    if(classic) {
      assert.equal(category,'city');
      const typed=word.toUpperCase()===word?word.toLowerCase():word.toUpperCase();
      await Promise.all(phones.slice(0,-1).map(async p=>{
        await p.fill('#rush-answer',p===b?typed:word);
        await p.press('#rush-answer','Enter');
        await p.getByText(translate('rush.saved')).waitFor();
      }));
      for(const screen of [tv,guest]) {
        assert.equal(await screen.locator('.rush').getAttribute('data-phase'),'play');
        assert.equal(await screen.locator('.awards').count(),0);
      }
      await a.reload();
      await a.locator('#rush-answer').waitFor();
      assert.equal(await a.inputValue('#rush-answer'),word);
      await a.fill('#rush-answer','<unverified>');
      await a.press('#rush-answer','Enter');
      await tv.locator('.awards').waitFor({timeout:14000});
      await phase('result');
      const cells=row=>row.locator('td').allTextContents();
      const missed=['Mia','<unverified>',translate('rush.noMatch'),translate('rush.incorrect'),'+0','0'];
      const shared=['Leo',typed,word,translate('rush.duplicate'),'+5','5'];
      const blank=['Jan','—','—',translate('rush.blank'),'+0','0'];
      for(const screen of [tv,guest]) {
        const rows=screen.locator('.awards tbody tr');
        assert.equal(await rows.count(),8);
        assert.equal(await screen.getByText('+5',{exact:true}).count(),6);
        assert.ok(await screen.locator('.rush-stage').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
        assert.deepEqual((await screen.locator('.awards th').allTextContents()).slice(1,3),
          [translate('rush.typed'),translate('rush.matched')]);
        for(const expected of [missed,shared,blank]) {
          assert.deepEqual(await cells(rows.filter({has:screen.getByRole('cell',{name:expected[0],exact:true})})),expected);
        }
        assert.equal(await screen.locator('.awards unverified').count(),0);
      }
      for(const p of phones) assert.equal(await p.locator('.awards tbody tr').count(),1);
      for(const [p,expected] of [[a,missed],[b,shared],[phones.at(-1),blank]]) {
        assert.deepEqual(await cells(p.locator('.awards tbody tr')),expected);
        assert.ok(await p.locator('.rush').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      }
      await shot(a,'classic-miss');
      await shot(b,'classic-match');
      await shot(tv,'classic');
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
