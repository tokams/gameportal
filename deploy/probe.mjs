import { createHash } from 'node:crypto';
import { get } from 'node:https';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function request(path, options) {
  return new Promise((resolve, reject) => {
    get({ path, ...options, signal: AbortSignal.timeout(10000) }, async response => {
      try {
        const chunks = [];
        for await (const chunk of response) chunks.push(chunk);
        resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) });
      } catch (error) { reject(error); }
    }).on('error', reject);
  });
}

function probeSocket(revision, options) {
  return new Promise((resolve, reject) => {
    const target = options.hostname + (options.port ? ':' + options.port : '');
    const socket = new WebSocket('wss://' + target + '/socket', {
      ...options, origin: 'https://' + (options.servername ?? options.hostname), handshakeTimeout: 8000,
    });
    const deadline = setTimeout(() => socket.terminate(), 10000);
    socket.on('error', reject);
    socket.once('open', () => socket.send(JSON.stringify({ type:'probe' })));
    socket.once('message', data => {
      try {
        assert.deepEqual(JSON.parse(data.toString()), { type:'ready', revision });
        resolve();
      } catch (error) { reject(error); }
      finally { socket.close(); }
    });
    socket.once('close', () => {
      clearTimeout(deadline);
      reject(new Error('WebSocket closed before readiness'));
    });
  });
}

export async function verifyPublic({ verify, files }, options) {
  const [ready, missing, page, css] = await Promise.all(
    ['/ready', '/missing.css', '/', '/style.css'].map(path => request(path, options)));
  assert.equal(ready.status, 200);
  assert.equal(ready.headers['cache-control'], 'no-store');
  assert.deepEqual(JSON.parse(ready.body), { service: 'gameportal', revision: verify });
  assert.equal(missing.status, 404);
  // A retained static release has no game protocol to probe on rollback.
  if (files['/app.js']) {
    assert.match(page.body.toString(), /src="\/app\.js"/);
    const script = await request('/app.js', options);
    assert.equal(script.status, 200);
    assert.equal(sha(script.body), files['/app.js']);
    if (files['/platform.js']) {
      const catalog = await request('/catalog.json', options);
      assert.equal(catalog.status, 200);
      const {shared,draw,tower} = JSON.parse(catalog.body);
      for (const locale of ['en','pl']) assert.ok(shared[locale].join && draw[locale].title);
      if(files['/landscape.webp']){
        for(const path of ['/landscape.webp','/landscape-tv.webp','/lobby-stars.svg']){
          const landscape=await request(path,options);
          assert.equal(landscape.status,200);
          assert.equal(sha(landscape.body),files[path]);
        }
      }
      if(files['/lobby.js']){
        for(const locale of ['en','pl'])assert.ok(shared[locale].scanHeading && shared[locale].lobbyRules);
        for(const path of ['/entry.css','/lobby.css','/jsqr.js','/jsqr-license.txt','/snout/pack.png','/tower/preview.js']){
          const asset=await request(path,options);
          assert.equal(asset.status,200,path);
          if(files[path])assert.equal(sha(asset.body),files[path],path);
        }
      }
      if(files['/tower.js']){
        for(const locale of ['en','pl'])assert.ok(tower[locale].title && tower[locale].breakaway);
        for(const name of ['scene.js','sprites.js','hud.js','geometry.js','style.css','night-valley.png','crack.wav']){
          assert.equal((await request('/tower/'+name,options)).status,200,name);
        }
      }
      await Promise.all(Object.keys(files).filter(path => path.endsWith('.js') && path !== '/app.js')
        .map(async path => {
          const response = await request(path,options);
          assert.equal(response.status,200);
          assert.equal(sha(response.body),files[path],path);
        }));
    }
    await probeSocket(verify, options);
  }
  for (const [path, response] of [['/', page], ['/style.css', css]]) {
    assert.equal(response.status, 200);
    assert.equal(sha(response.body), files[path], 'Unexpected response for ' + path);
  }
}

const [hostname, verify, hashes] = process.argv.slice(2);
await verifyPublic({ verify, files: JSON.parse(hashes) }, { hostname });
const foreign = hostname.startsWith('dev-') ? hostname.slice(4) : 'dev-' + hostname;
await new Promise((resolve, reject) => {
  const ws = new WebSocket('wss://' + hostname + '/socket', {
    origin: 'https://' + foreign, handshakeTimeout: 8000,
  });
  const deadline = setTimeout(() => ws.terminate(), 10000);
  ws.on('error', reject);
  ws.once('open', () => { ws.close(); reject(new Error('Accepted foreign origin')); });
  ws.once('unexpected-response', (_, response) => {
    clearTimeout(deadline);
    response.destroy();
    if (response.statusCode === 403) resolve();
    else reject(new Error('Expected an explicit origin rejection'));
  });
});
