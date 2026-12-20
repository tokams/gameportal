import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { once } from 'node:events';
import WebSocket from 'ws';

const cwd = new URL('../', import.meta.url);
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
const project = 'gameportal-test-' + randomUUID();
const compose = ['compose', '-f', 'deploy/compose.yaml'];

function docker(args, input) {
  return execFileSync('docker', args, {
    cwd, input, encoding: 'utf8', timeout: 600_000,
    env: { ...process.env, REVISION: revision },
  }).trim();
}

// Keep test images, network and loopback binding separate from the relay's resources.
function local(...args) {
  return docker([...compose, '-f', '-', '-p', project, ...args], JSON.stringify({
    services: { web: { image: project + ':local', ports: ['127.0.0.1::8080'] } },
    networks: { ingress: { name: project, external: false } },
  }));
}

test('production uses private ingress only', () => {
  const config = JSON.parse(docker([...compose, 'config', '--format', 'json']));
  const { web } = config.services;
  assert.equal(web.image, 'gameportal-web:' + revision);
  assert.equal(web.ports?.length ?? 0, 0);
  assert.deepEqual(web.volumes.map(v=>[v.type,v.target]),[['volume','/var/lib/gameportal']]);
  assert.equal(config.networks.ingress.external, true);
  assert.equal(config.networks.ingress.name, 'gameportal_ingress');
  assert.ok(web.networks.ingress.aliases.includes('gameportal-web'));
});

test('a shortened commit cannot produce a release image', () => {
  const build = spawnSync('docker', ['build', '--progress=plain', '--build-arg',
    'REVISION=' + revision.slice(0, 7), '.'], { cwd, encoding: 'utf8', timeout: 600_000 });
  if (build.error) throw build.error;
  assert.notEqual(build.status, 0);
  assert.match(build.stderr, /REVISION must be a full Git SHA-1/);
});

test('a healthy build serves the catalog and identifies its revision', async t => {
  local('build', 'web');
  t.after(() => local('down', '--volumes', '--rmi', 'all'));
  local('up', '-d', '--no-build', '--pull', 'never', '--wait', '--wait-timeout', '90');
  const base = 'http://' + local('port', 'web', '8080');

  async function get(path, status, type) {
    const response = await fetch(base + path, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, status, path);
    if (type) assert.equal(response.headers.get('content-type')?.split(';')[0], type, path);
    return response;
  }

  await get('/admin',503);
  await get('/admin/category-rush/client.js',503);
  const ready = await get('/ready', 200, 'application/json');
  assert.equal(ready.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await ready.json(), { service: 'gameportal', revision });
  const html = await (await get('/', 200, 'text/html')).text();
  assert.match(html, /src="\/app\.js"/);
  await get('/join', 200, 'text/html');
  const catalog = await (await get('/catalog.json',200,'application/json')).json();
  for (const lang of ['en','pl']) assert.ok(catalog.draw[lang].title && catalog.reactor[lang].title && catalog.rush[lang].title && catalog.race[lang].title && catalog.tower[lang].title && catalog.snout[lang].title && catalog.shared[lang].join);
  await get('/fjord-run/portal.js',200,'text/javascript');
  await get('/fjord-run/playground',404);
  for (const pack of ['family','adult']) await get('/games/draw-and-guess/server/words/'+pack+'.json',404);
  for(const script of ['app','display','covers','navigation','televisions','voice','microphone','phone','arcane','arcane-worker',
    'portal-host','portal-current',
    'draw','reactor','rush','rush-review','rush-finale','rush-icons','match-players','tower','tower/geometry','tower/hud','tower/scene','tower/sprites'])
    await get('/'+script+'.js',200,'text/javascript');
  for (const path of ['/invitation.gif','/invitation-intro.gif','/orbit-41-loop.orbit','/portal-worker.js','/portal-orbit.js','/invitation.mp4'])
    await get(path,404);
  await get('/snout/scene.js',200,'text/javascript');
  await get('/snout/three.module.min.js',200,'text/javascript');
  await get('/snout/sunpatch.png',200,'image/png');
  for(const name of ['sunpatch','Kaziu','Dobi','Fredziu'])await get('/snout/'+name+'.gz',200,'application/gzip');
  await get('/snout/Sunpatch-Colliders.json',404);
  await get('/tower.png',200,'image/png');
  await get('/tower/night-valley.png',200,'image/png');
  await get('/tower/style.css',200,'text/css');
  for(const sound of ['release','crack','land','miss','placed','perfect','collapse'])
    await get('/tower/'+sound+'.wav',200,'audio/wav');
  await get('/rush.png',200,'image/png');
  await get('/rush.css',200,'text/css');
  await get('/rush-finale.css',200,'text/css');
  for(const fabric of ['curtain','valance','wing']) await get('/rush-'+fabric+'.svg',200,'image/svg+xml');
  for(const sound of ['submit','fast','close','shared','unique','bonus','totals','ready','allready','count','tick','land','twins','rise','crown'])
    await get('/rush-'+sound+'.wav',200,'audio/wav');
  for(const face of ['titanone','nunito']) {
    await get('/'+face+'.ttf',200,'font/ttf');
    await get('/'+face+'-OFL.txt',200,'text/plain');
  }
  for (const file of ['bank','places','words']) await get('/games/category-rush/server/'+file+'.ts',404);
  const plate=await get('/plate.gz',200,'application/gzip');
  assert.deepEqual(Buffer.from(await plate.arrayBuffer()),readFileSync(new URL('../public/plate.gz',import.meta.url)));
  const tracks=await (await get('/music.json',200,'application/json')).json();
  assert.equal(new Set(tracks).size,9);
  for(const path of tracks) {
    assert.match(path,/^\/music\/[\w-]+\.m4a$/);
    const response=await fetch(base+path,{headers:{Range:'bytes=0-31'}});
    const original=readFileSync(new URL('../public'+path,import.meta.url));
    assert.equal(response.status,206);
    assert.equal(response.headers.get('content-type'),'audio/mp4');
    assert.equal(response.headers.get('content-range'),'bytes 0-31/'+original.length);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),original.subarray(0,32));
  }
  await get('/manifest.webmanifest', 200, 'application/manifest+json');
  assert.match(html, /href="\/style\.css"/);
  const css = await (await get('/style.css', 200, 'text/css')).text();
  assert.ok(css.length > 0);
  for (const [, path] of (html + css).matchAll(/(?:src=|url\()"([^"]+)"/g)) {
    if (path.endsWith('.js')) continue;
    assert.match(path, /^\/[\w.-]+\.(png|svg|webp)$/);
    const type = path.endsWith('.svg') ? 'image/svg+xml' : 'image/'+path.split('.').at(-1);
    const image = await get(path, 200, type);
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), readFileSync(new URL('../public' + path, import.meta.url)));
  }
  await get('/missing.css', 404);
  await get('/.env', 404);
  const readVersion="const d=new (require('node:sqlite').DatabaseSync)('/var/lib/gameportal/production/category-rush.sqlite');";
  local('exec','-T','web','node','-e',readVersion+"d.exec(\"INSERT INTO audit(actor,action) VALUES('tester','replace')\")");
  local('up','-d','--no-build','--force-recreate','--pull','never','--wait','--wait-timeout','90');
  assert.equal(local('exec','-T','web','node','-e',readVersion+
    "console.log(d.prepare(\"SELECT count(*) AS n FROM audit WHERE action='replace'\").get().n)"),'1');
});

for(const origin of ['https://dev-gameportal.hereme.no','https://gameportal.hereme.no'])
test(origin+' can start an eight-kart race within relay limits and keep a second room usable',async t=>{
  local('build','web');
  const id=docker(['run','-d','--memory=128m','--memory-swap=128m','--cpus=0.5','--cap-drop=ALL',
    '--security-opt=no-new-privileges:true','-p','127.0.0.1::8080','-e','PORTAL_ORIGIN='+origin,project+':local']);
  const peers=[];
  t.after(()=>{
    for(const p of peers)p.ws.terminate();
    const state=JSON.parse(docker(['inspect','-f','{{json .State}}',id]));
    docker(['rm','-f',id]);
    docker(['image','rm',project+':local']);
    assert.ok(!state.OOMKilled && state.Running,'Web container must survive the race');
  });
  const host=docker(['port',id,'8080/tcp']);
  for(let i=0;i<40;i++) {
    try {
      const ready=await fetch('http://'+host+'/ready',{signal:AbortSignal.timeout(2000)});
      assert.equal((await ready.json()).revision,revision);
      break;
    }catch(error){
      if(i===39 || !['ECONNRESET','ECONNREFUSED','UND_ERR_SOCKET'].includes(error.cause?.code))throw error;
      await sleep(500);
    }
  }
  for(const path of ['/catalog.json','/fjord-run/island-solvik.gz']){
    const res=await fetch('http://'+host+path);
    assert.equal(res.status,200);
    await res.arrayBuffer();
  }
  async function waitFor(check,label){
    const end=performance.now()+20000;
    while(!check()){
      if(peers.some(p=>p.ws.readyState!==WebSocket.OPEN)){
        const state=JSON.parse(docker(['inspect','-f','{{json .State}}',id]));
        assert.fail(label+': connection closed, container '+state.Status+', OOMKilled='+state.OOMKilled);
      }
      assert.ok(performance.now()<end,label);
      await sleep(40);
    }
  }
  async function open(hello){
    const ws=new WebSocket('ws://'+host+'/socket',{origin});
    const p={ws,send:input=>ws.send(JSON.stringify(input))};
    peers.push(p);
    ws.on('message',raw=>{
      const data=JSON.parse(raw);
      if(data.type==='view')p.view=data;
      if(data.type==='raceFrame'||data.type==='snoutFrame')p.frame=data.frame;
      if(data.type==='notice')p.notice=data.key;
    });
    await once(ws,'open');
    p.send(hello);
    await waitFor(()=>p.view,'initial view');
    return p;
  }
  async function setup(){
    const tv=await open({type:'create',locale:'en'});
    const phone=await open({type:'code',device:randomUUID().replaceAll('-',''),code:tv.view.code});
    phone.send({type:'join',rev:phone.view.rev,avatar:0,name:'Driver'});
    await waitFor(()=>tv.view.players.length,'join');
    tv.send({type:'select',game:'race',rev:tv.view.rev});
    await waitFor(()=>phone.view.setup,'selection');
    phone.send({type:'configure',rev:phone.view.rev,input:{op:'ready'}});
    await waitFor(()=>tv.view.canStart,'ready');
    return tv;
  }
  // Fill the remaining TV allowance and exercise the encoder before worker startup.
  const otherRooms=[];
  for(let i=0;i<6;i++)otherRooms.push(await open({type:'create',locale:'en'}));
  for(const room of otherRooms){
    const invitation=await fetch('http://'+host+'/invitation-intro.gif',{
      headers:{Authorization:'Bearer '+room.view.qr.gif},signal:AbortSignal.timeout(18000)
    });
    assert.equal(invitation.status,200);
    await invitation.arrayBuffer();
  }
  const a=await setup(),b=await setup();
  const tower=await open({type:'create',locale:'en'});
  const phones=[];
  for(let i=0;i<2;i++){
    const p=await open({type:'code',device:randomUUID().replaceAll('-',''),code:tower.view.code});
    p.send({type:'join',rev:p.view.rev,avatar:i,name:'Builder'+i});
    await waitFor(()=>p.view.self,'tower join');
    phones.push(p);
  }
  tower.send({type:'select',game:'tower-drop',rev:tower.view.rev});
  await waitFor(()=>tower.view.canStart,'tower lobby');
  const start=tv=>tv.send({type:'start',rev:tv.view.rev});
  start(a);
  await waitFor(()=>a.view.match,'load');
  a.send({type:'displayGame',match:a.view.match,input:{op:'loaded'}});
  await waitFor(()=>a.frame?.tick>120,'moving field');
  assert.equal(a.frame.cars.length,8);
  assert.ok(a.frame.cars.some(car=>car.speed>1));
  start(tower);
  await waitFor(()=>tower.view.phase==='aim','tower aim during race');
  await sleep(1050);
  phones[tower.view.p].send({type:'game',match:tower.view.match,input:{op:'drop',turnId:tower.view.turnId,inputId:randomUUID()}});
  await waitFor(()=>tower.view.phase==='feedback','tower settlement during race');
  assert.equal(tower.view.result.kind,'placement');
  const tick=a.frame.tick;
  for(const path of ['/invitation-intro.gif','/invitation.gif']) {
    const gif=await fetch('http://'+host+path,{
      headers:{Authorization:'Bearer '+b.view.qr.gif},signal:AbortSignal.timeout(18000)
    });
    assert.equal(gif.status,200);
    assert.equal(gif.headers.get('content-type'),'image/gif');
    assert.equal(gif.headers.get('cache-control'),'no-store');
    const data=Buffer.from(await gif.arrayBuffer());
    assert.equal(data.toString('ascii',0,6),'GIF89a');
    assert.equal(data.at(-1),0x3b);
  }
  assert.ok(a.frame.tick>tick,'The race must keep moving during encoding');
  start(b);
  await waitFor(()=>b.notice,'capacity notice');
  assert.equal(b.notice,'race.busy');
  assert.equal(b.view.canStart,true);
  const hunt=await open({type:'create',locale:'en'});
  hunt.send({type:'select',game:'snout-scouts',rev:hunt.view.rev});
  await waitFor(()=>hunt.view.setup,'hunt setup');
  for(let i=0;i<4;i++){
    const phone=await open({type:'code',device:randomUUID().replaceAll('-',''),code:hunt.view.code});
    phone.send({type:'join',rev:phone.view.rev,avatar:i,name:'Scout'+i});
    await waitFor(()=>phone.view.self,'scout join');
  }
  for(const p of peers.filter(p=>p.view.self&&p.view.game==='snout-scouts'))
    p.send({type:'configure',rev:p.view.rev,input:{op:'ready',value:true}});
  await waitFor(()=>hunt.view.canStart,'hunt ready');
  start(hunt);
  await waitFor(()=>hunt.notice,'race excludes a hunt');
  assert.equal(hunt.notice,'snout.busy');
  assert.equal(hunt.view.canStart,true);
  a.send({type:'requestExit',rev:a.view.rev});
  await waitFor(()=>a.view.phase==='confirmExit','confirm');
  a.send({type:'confirmExit',rev:a.view.rev});
  await waitFor(()=>a.view.phase==='lobby','worker retirement');
  for(let i=0;i<20 && !b.view.match;i++){
    await sleep(150);
    b.notice=undefined;
    start(b);
    await waitFor(()=>b.view.match || b.notice,'retry');
  }
  await Promise.all([
    waitFor(()=>b.view.frame,'second room loads'),
    ...['/world.png','/snout/three.core.min.js','/snout/sunpatch.png','/avatars.png','/plate.gz'].map(async path=>{
      const res=await fetch('http://'+host+path);
      assert.equal(res.status,200);
      const bytes=Buffer.from(await res.arrayBuffer());
      const file=path==='/snout/three.core.min.js'?new URL('./three.core.min.js',import.meta.resolve('three')):
        new URL('../public'+path,import.meta.url);
      assert.deepEqual(bytes,readFileSync(file));
      assert.equal(bytes.length,Number(res.headers.get('content-length')));
    })
  ]);
  b.send({type:'requestExit',rev:b.view.rev});
  await waitFor(()=>b.view.phase==='confirmExit','race exit');
  b.send({type:'confirmExit',rev:b.view.rev});
  await waitFor(()=>b.view.phase==='lobby','second retirement');
  for(let i=0;i<20&&!hunt.view.match;i++){
    await sleep(150);
    hunt.notice=undefined;
    start(hunt);
    await waitFor(()=>hunt.view.match||hunt.notice,'hunt admission');
  }
  await waitFor(()=>hunt.view.frame,'hunt loads after race');
  hunt.send({type:'displayGame',match:hunt.view.match,input:{op:'loaded',revision:1}});
  await waitFor(()=>hunt.frame?.tick>120,'moving dogs');
  assert.equal(hunt.frame.dogs.length,4);
  assert.equal(hunt.frame.props.length,11);
  b.notice=undefined;
  const driver=peers.find(p=>p.view.self&&p.view.game==='race'&&p.view.setup.entries[0].id===b.view.setup.entries[0].id);
  driver.send({type:'configure',rev:driver.view.rev,input:{op:'ready'}});
  await waitFor(()=>b.view.canStart,'race ready during hunt');
  start(b);
  await waitFor(()=>b.notice,'hunt excludes a race');
  assert.equal(b.notice,'race.busy');
});
