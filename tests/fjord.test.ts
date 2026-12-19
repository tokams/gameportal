import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';

const root = new URL('../public/fjord-run/', import.meta.url);
const types = {html:'text/html',css:'text/css',js:'text/javascript',gz:'application/gzip'};

for (const [origin,race,tools] of [
  ['https://dev-gameportal.hereme.no',true,true],
  ['http://127.0.0.1:8080',true,true],
  ['https://gameportal.hereme.no',true,false],
  ['https://other.example',false,false],
] as const) {
  test('Race assets and WebAssembly permission follow the configured origin '+origin,async t=>{
    const server = createPortal(origin,'test',games).listen(0,'127.0.0.1');
    t.after(()=>{ server.close(); });
    await once(server,'listening');
    const address = server.address();
    assert.ok(address && typeof address!=='string');
    const base = 'http://127.0.0.1:'+address.port;
    const portal = await fetch(base+'/');
    const policy = portal.headers.get('content-security-policy');
    assert.ok(policy?.includes("default-src 'self'"));
    assert.doesNotMatch(policy!,/unsafe-eval/);
    assert.doesNotMatch(await portal.text(),/fjord-run/);
    const catalog=await (await fetch(base+'/catalog.json')).json();
    assert.equal('race' in catalog,race);
    if(race) for(const locale of ['en','pl']) assert.ok(catalog.race[locale].title);
    for (const [path,mime] of [
      ['catalog.json','application/json'],['rapier.js','text/javascript'],['rapier-license.txt','text/plain'],
      ['playground','text/html'],['physics','text/html'],
      ['playground?mode=quick','text/html'],['playground?mode=sprint','text/html'],
    ]) {
      const response=await fetch(base+'/fjord-run/'+path);
      assert.equal(response.status,tools ? 200 : 404,path);
      const wasm=tools && mime==='text/html';
      assert.equal(response.headers.get('content-security-policy'),wasm?
        policy+"; script-src 'self' 'wasm-unsafe-eval'":policy);
      if (!tools) continue;
      assert.equal(response.headers.get('content-type')?.split(';')[0],mime);
      if (wasm) assert.equal(await response.text(),readFileSync(new URL('index.html',root),'utf8'));
      if (path.endsWith('.txt')) assert.match(await response.text(),/Apache License/);
      if (path==='rapier.js') assert.deepEqual(Buffer.from(await response.arrayBuffer()),
        readFileSync(new URL(import.meta.resolve('@dimforge/rapier3d-compat'))));
    }
    for (const name of ['',...readdirSync(root)]) {
      const file = name || 'index.html';
      const response = await fetch(base+'/fjord-run/'+name+'?test');
      const standalone=['index.html','main.js','style.css','playground.js','local-race.js','island-race.js',
        'events.js','event-hud.js','hud.js','island-map.js','language.js'].includes(file);
      const enabled=standalone ? tools : race;
      assert.equal(response.status,enabled ? 200 : 404,file);
      if (!enabled) continue;
      const ext = file.split('.').at(-1) as keyof typeof types;
      assert.equal(response.headers.get('content-type')?.split(';')[0],types[ext]);
      assert.equal(response.headers.get('content-security-policy'),policy);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync(new URL(file,root)));
    }
    for (const path of ['fjord-run/unknown.js','fjord-run/app.js','fjord-run/%2e%2e%2fapp.js','fjord-run/Fjord-Run-TV.apk',
      'fjord-run/island-solvik.bin','games/race/island-solvik.bin'])
      assert.equal((await fetch(base+'/'+path)).status,404);
  });
}
