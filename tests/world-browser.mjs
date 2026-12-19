import assert from 'node:assert/strict';
import {test} from 'node:test';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';
import {editor} from '../worlds/editor.mjs';

async function localPage(t,server) {
  server.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1152,height:648}});
  const errors=[];
  page.setDefaultTimeout(25000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  return {page,origin:'http://127.0.0.1:'+server.address().port};
}

test('Solvik selection, two independent drivers, recovery, course change and Polish countdown',async t=>{
  const {page,origin}=await localPage(t,createPortal('http://127.0.0.1:8080','test',games));
  const wait=label=>page.locator('#hud[aria-label*="'+label+'"]').waitFor();
  const press=async(...keys)=>{for(const key of keys)await page.keyboard.press(key);};
  const ok='Enter',down='ArrowDown',up='ArrowUp',right='ArrowRight';
  await page.goto(origin+'/fjord-run/?lang=pl&menu');
  await wait('Menu');
  await press(up,up,ok);
  await wait('Solvik. Wybór trasy. SWOBODNA JAZDA');
  await press(ok,right,down,down,down,down,ok,down,down,down,ok);
  await wait('PODZIAŁ. OK pauza');
  await page.keyboard.down('w');
  await press('ArrowLeft','c','r','f');
  await page.keyboard.up('w');
  await press(ok,up,ok,down,down,down,down,down);
  await wait('ŚNIEŻNA KORONA');
  await press(ok,down,down,down,down,ok,down,down,down,ok);
  await wait('PODZIAŁ. 3');
  await wait('PODZIAŁ. OK pauza');
  await press(ok,up,ok,'Escape');
  await wait('Menu');
  await page.goto(origin+'/fjord-run/playground?world=solvik&mode=seaSky&lang=en');
  await wait('Sea to Sky. WEBGL');
  assert.equal(await page.locator('#scene').getAttribute('width'),'480');
  assert.equal((await page.request.get(origin+'/worlds/editor.html')).status(),404);
});

test('the local editor regenerates, validates and exports the edited definition',async t=>{
  const {page,origin}=await localPage(t,editor());
  await page.goto(origin);
  await page.getByText(/Validated in/).waitFor();
  await page.selectOption('#selection',{label:'Race · Snow Crown'});
  assert.match(await page.locator('#info').textContent(),/2 × .*snow.*ice/);
  await page.check('#grid');
  await page.selectOption('#layer','Elevation');
  await page.fill('#seed','60553');
  await page.click('#build');
  await page.check('#centers');
  const b=await page.locator('#map').boundingBox();
  await page.mouse.move(b.x+b.width*469/2048,b.y+b.height*1480/2048);
  await page.mouse.down();
  await page.mouse.move(b.x+b.width*.25,b.y+b.height*.72);
  await page.mouse.up();
  const download=page.waitForEvent('download');
  await page.click('#export');
  const definition=JSON.parse(readFileSync(await (await download).path(),'utf8'));
  assert.equal(definition.seed,60553);
  assert.ok(Math.abs(definition.biomes[0].center[0]-512)<5);
  assert.equal((await page.request.get(origin+'/server/main.ts')).status(),404);
});
