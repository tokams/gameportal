import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { get } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

export function destination(environment) {
  assert.ok(['dev', 'production'].includes(environment), 'Select Dev or Production');
  const project = environment === 'dev' ? 'dev-gameportal' : 'gameportal';
  return { project, hostname: project + '.hereme.no', base: '/home/dongjel/services/' + project,
    branch: environment === 'dev' ? 'dev' : 'main' };
}
const root = fileURLToPath(new URL('../', import.meta.url));
const target = 'dongjel@46.251.249.110';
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
      const {shared,draw} = JSON.parse(catalog.body);
      for (const locale of ['en','pl']) assert.ok(shared[locale].join && draw[locale].title);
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

// The relay holds its lock until this workstation acknowledges the candidate.
// A failed check can be followed by a second request for the restored release.
export async function transact(command, args, options) {
  const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
  const finished = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  const lines = createInterface({ input: child.stdout });
  let failure;
  for await (const line of lines) {
    try {
      const message = JSON.parse(line);
      const hostname = destination(message.dev ? 'dev' : 'production').hostname;
      const endpoint = options?.port
        ? { ...options, servername: hostname, headers: { Host: hostname } }
        : { hostname };
      await verifyPublic(message, endpoint);
      console.log('Verified HTTPS', message.verify);
      child.stdin.write(message.verify + '\n');
    } catch (error) {
      failure = error;
      console.error(error);
      child.stdin.write('reject\n');
    }
  }
  const code = await finished;
  if (failure) throw failure;
  assert.equal(code, 0, 'Release transaction failed. Inspect the relay diagnostics and pending record.');
}

export function archive(repo, revision, file) {
  execFileSync('git', ['archive', '--format=tar.gz', '--output=' + file, revision], { cwd: repo });
  return sha(readFileSync(file));
}

// Transport the reviewed controller independently of the release being restored.
export function controllerCommand(directory, project, edge, ...args) {
  const source = deflateSync(readFileSync(join(root, 'deploy/release.py'))).toString('base64');
  const params = [directory, project, edge, ...args];
  for (const value of params) assert.match(value, /^[a-z0-9_/-]+$/);
  const loader = "import base64,sys,zlib;exec(compile(zlib.decompress(base64.b64decode(sys.argv.pop(1))),'deploy/release.py','exec'))";
  return `python3 -u -c "${loader}" '${source}' ` +
    params.join(' ');
}

async function main([action, mode, key, environment]) {
  const { project, hostname, base, branch } = destination(environment);
  assert.ok(['bootstrap', 'promote', 'deploy', 'rollback', 'verify', 'recover'].includes(action));
  assert.ok(['plan', 'apply'].includes(mode));
  const upload = ['bootstrap', 'deploy'].includes(action);
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const revision = git('rev-parse', 'HEAD');
  assert.match(revision, /^[a-f0-9]{40}$/);
  const run = randomUUID().replaceAll('-', '');
  const current = git('branch', '--show-current');
  console.log({ action, environment, current, requiredBranch: upload ? branch : undefined, target, base, revision, hostname,
    image: upload ? project + '-web:' + revision : 'from relay release record',
    directory: upload ? base + '/releases/' + revision + '-' + run : 'from relay release record',
    clean: !git('status', '--porcelain', '--untracked-files=all'),
    checks: 'SSH host key, relay identity, ingress, image ID, health, private HTTP, HTTPS after promotion' });
  if (mode === 'plan') return;

  if (upload) assert.equal(current, branch, 'Deploy ' + environment + ' from ' + branch);
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Use a clean operator checkout');
  const ssh = ['-i', key, '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
    '-o', 'UpdateHostKeys=no', '-o', 'ConnectTimeout=8', '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=3'];
  const guard = 'set -eu; umask 077; test "$(hostname)" = relay; ';
  const args = [action];
  if (upload) {
    const temp = mkdtempSync(join(tmpdir(), 'gameportal-'));
    try {
      const file = join(temp, run + '.tar.gz');
      args.push(revision, run, archive(root, revision, file));
      execFileSync('ssh.exe', [...ssh, target, guard + 'mkdir -p ' + base], { timeout: 30000 });
      execFileSync('scp.exe', [...ssh, file, target + ':' + base + '/' + run + '.tar.gz'], { timeout: 120000 });
    } finally {
      rmSync(temp, { recursive: true });
    }
  }
  await transact('ssh.exe', [...ssh, target, guard + controllerCommand(base, project, 'hereme_edge', ...args)]);
  console.log('Completed', action);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
