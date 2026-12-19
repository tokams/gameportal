import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const cwd = new URL('../', import.meta.url);
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
const project = 'gameportal-test-' + randomUUID();
const compose = ['compose', '-f', 'deploy/compose.yaml'];

function docker(args, input) {
  return execFileSync('docker', args, {
    cwd, input, encoding: 'utf8', timeout: 180_000,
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
  assert.equal(web.volumes?.length ?? 0, 0);
  assert.equal(config.networks.ingress.external, true);
  assert.equal(config.networks.ingress.name, 'gameportal_ingress');
  assert.ok(web.networks.ingress.aliases.includes('gameportal-web'));
});

test('a shortened commit cannot produce a release image', () => {
  const build = spawnSync('docker', ['build', '--progress=plain', '--build-arg',
    'REVISION=' + revision.slice(0, 7), '.'], { cwd, encoding: 'utf8', timeout: 180_000 });
  if (build.error) throw build.error;
  assert.notEqual(build.status, 0);
  assert.match(build.stderr, /REVISION must be a full Git SHA-1/);
});

test('a healthy build serves the catalog and identifies its revision', async t => {
  local('build', 'web');
  t.after(() => local('down', '--rmi', 'all'));
  local('up', '-d', '--no-build', '--pull', 'never', '--wait', '--wait-timeout', '90');
  const base = 'http://' + local('port', 'web', '8080');

  async function get(path, status, type) {
    const response = await fetch(base + path, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, status, path);
    if (type) assert.equal(response.headers.get('content-type')?.split(';')[0], type, path);
    return response;
  }

  const ready = await get('/ready', 200, 'application/json');
  assert.equal(ready.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await ready.json(), { service: 'gameportal', revision });
  const html = await (await get('/', 200, 'text/html')).text();
  assert.match(html, /src="\/app\.js"/);
  await get('/join', 200, 'text/html');
  const catalog = await (await get('/catalog.json',200,'application/json')).json();
  for (const lang of ['en','pl']) assert.ok(catalog.draw[lang].title && catalog.reactor[lang].title && catalog.rush[lang].title && catalog.shared[lang].join);
  for (const pack of ['family','adult']) await get('/games/draw-and-guess/server/words/'+pack+'.json',404);
  for(const script of ['app','display','navigation','televisions','voice','microphone','phone','arcane','arcane-worker',
    'portal-host','portal-current','portal-worker','portal-active','portal-orbit','portal-spiral','portal-paths',
    'draw','reactor','rush'])
    await get('/'+script+'.js',200,'text/javascript');
  await get('/rush.png',200,'image/png');
  await get('/rush.css',200,'text/css');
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
});
