import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { archive, controllerCommand, transact } from '../deploy/operator.mjs';

const prod = 'gptest' + randomUUID().replaceAll('-', '').slice(0, 12);
const project = 'dev-' + prod;
const edge = project + '_edge';
const controller = project + '_controller';
const network = project + '_ingress';
const host = 'gameportal.hereme.no';
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', timeout: 180000 }).trim();
const exec = (...args) => docker('exec', controller, ...args);
const state = (name = project) => JSON.parse(exec('cat', '/work/' + name + '/releases.json'));

test('private start, HTTPS promotion, A to B to A and automatic recovery', { timeout: 420000 }, async () => {
  assert.ok(!process.env.DOCKER_HOST);
  assert.match(docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'), /^(unix|npipe):/);
  const dir = mkdtempSync(join(tmpdir(), project));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  let tls;
  const command = (...args) => controllerCommand('/work/' + project, project, edge, ...args);
  const invoke = (...args) => transact('docker', ['exec', '-i', controller, 'sh', '-ec', command(...args)], tls);
  const production = (action, upload = []) => {
    if (upload.length) docker('cp', join(dir, upload[1] + '.tar.gz'), controller + ':/work/' + prod + '/');
    return transact('docker', ['exec', '-i', controller, 'sh', '-ec',
      controllerCommand('/work/' + prod, prod, edge, action, ...upload)], tls);
  };
  const sources = ['public', 'deploy', 'games', 'server', 'package.json', 'package-lock.json', 'tsconfig.json', 'Dockerfile', '.dockerignore'];
  function upload(label) {
    const file = join(dir, 'public/index.html');
    // Vary the served HTML hash without inserting untranslated copy in the UI.
    writeFileSync(file, readFileSync(file, 'utf8').replace('</head>', '<!-- release ' + label + ' --></head>'));
    git('add', ...sources);
    git('-c', 'user.name=Rehearsal', '-c', 'user.email=test@example.invalid', 'commit', '-qm', label);
    const revision = git('rev-parse', 'HEAD');
    const run = randomUUID().replaceAll('-', '');
    const tar = join(dir, run + '.tar.gz');
    const hash = archive(dir, revision, tar);
    docker('cp', tar, controller + ':/work/' + project + '/' + run + '.tar.gz');
    return [revision, run, hash];
  }

  try {
    git('init', '-q');
    git('config', 'core.autocrlf', 'false');
    for (const name of sources) {
      cpSync(new URL('../' + name, import.meta.url), join(dir, name), { recursive: true });
    }
    docker('build', '-t', controller, '-f', 'tests/controller.Dockerfile', 'tests');
    docker('run', '-d', '--name', controller, '--network', 'none',
      '-v', '/var/run/docker.sock:/var/run/docker.sock', '-w', '/work', controller, 'sleep', '600');
    exec('mkdir', project, prod);
    const a = upload('A');
    await assert.rejects(invoke('bootstrap', a[0], a[1], '0'.repeat(64)), /transaction failed/);
    await invoke('bootstrap', ...a);
    const original = state().active;
    assert.equal(original.revision, a[0]);
    assert.equal(state().public, false);

    await assert.rejects(production('bootstrap', a), /transaction failed/);
    // Only this disposable Caddy instance publishes a loopback port.
    writeFileSync(join(dir, 'Caddyfile'), '{\n local_certs\n}\n' + host +
      ' {\n reverse_proxy ' + prod + '-web:8080\n}\ndev-' + host + ' {\n reverse_proxy ' + project + '-web:8080\n}\n');
    docker('create', '--name', edge, '-p', '127.0.0.1::443',
      '--label', 'com.docker.compose.project=' + edge, '--label', 'com.docker.compose.service=edge',
      'caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0');
    docker('cp', join(dir, 'Caddyfile'), edge + ':/etc/caddy/Caddyfile');
    docker('network', 'connect', network, edge);
    docker('start', edge);
    const cert = '/data/caddy/pki/authorities/local/root.crt';
    docker('exec', edge, 'sh', '-ec', 'for n in 1 2 3 4 5; do test ! -f ' + cert + ' || exit 0; sleep 1; done; exit 1');
    tls = { hostname: '127.0.0.1', port: Number(docker('port', edge, '443/tcp').split(':')[1]),
      servername: host, headers: { Host: host }, ca: docker('exec', edge, 'cat', cert) };
    await invoke('promote');
    assert.equal(state().public, true);
    await production('bootstrap', a);
    docker('network', 'connect', prod + '_ingress', edge);
    await production('promote');
    assert.equal(state(prod).active.image, original.image);
    // A competing operator must fail without replacing the verified container.
    assert.throws(() => exec('python3', '-c',
      "import fcntl,os,sys; f=open('" + project + "/deploy.lock','a'); fcntl.flock(f,fcntl.LOCK_EX); os.set_inheritable(f.fileno(),True); os.execl('/bin/sh','sh','-c',sys.argv[1])",
      command('verify')), /BlockingIOError/);
    const b = upload('B');
    await assert.rejects(production('deploy', b), /transaction failed/);
    assert.equal(state(prod).active.revision, a[0]);
    await invoke('deploy', ...b);
    await production('deploy', b);
    assert.equal(state(prod).active.image, state().active.image);
    assert.equal(state().active.revision, b[0]);
    docker('tag', original.tag, project + '-web:preserved');
    docker('tag', state().active.image, original.tag);
    await assert.rejects(invoke('rollback'), /transaction failed/);
    assert.equal(state().active.revision, b[0]);
    assert.equal(state().pending, null);
    docker('tag', project + '-web:preserved', original.tag);
    await invoke('rollback');
    assert.deepEqual(state().active, original);

    await production('verify');
    assert.equal(state(prod).active.revision, b[0]);
    await production('rollback');
    // Disconnect after private cutover. No public ACK for B or for recovery to A.
    assert.throws(() => execFileSync('docker', ['exec', controller, 'sh', '-ec', command('rollback')],
      { stdio: 'pipe', timeout: 150000 }), /operator disconnected/);
    assert.equal(state().pending.revision, b[0]);
    await assert.rejects(invoke('rollback'), /transaction failed/);
    await invoke('recover');
    assert.equal(state().pending, null);
    assert.deepEqual(state().active, original);

    const config = join(dir, 'server/main.ts');
    writeFileSync(config, readFileSync(config, 'utf8').replace("if (path === '/ready')",
      "if (path === '/style.css') return res.writeHead(503).end(); if (path === '/ready')"));
    const bad = upload('C');
    await assert.rejects(invoke('deploy', ...bad), /503/);
    assert.deepEqual(state().active, original);
    assert.equal(state().pending, null);
    await invoke('verify');
    const web = docker('ps', '-q', '--filter', 'label=com.docker.compose.project=' + project);
    docker('stop', web);
    await assert.rejects(invoke('verify'), /transaction failed/);
    assert.equal(docker('inspect', '--format', '{{.State.Running}}', edge), 'true');
    docker('start', web);
    for (let i = 0; i < 30 && docker('inspect', '--format', '{{.State.Health.Status}}', web) !== 'healthy'; i++) {
      await delay(500);
    }
    await invoke('verify');
  } finally {
    for (const name of [prod, project]) {
      const ids = docker('ps', '-aq', '--filter', 'label=com.docker.compose.project=' + name);
      if (ids) docker('rm', '-f', ...ids.split(/\s+/));
    }
    const names = docker('ps', '-a', '--format', '{{.Names}}').split(/\r?\n/);
    for (const name of [edge, controller]) if (names.includes(name)) docker('rm', '-fv', name);
    for (const network of [prod + '_ingress', project + '_ingress']) if (docker('network', 'ls', '--format', '{{.Name}}').split(/\r?\n/).includes(network)) docker('network', 'rm', network);
    const images = docker('image', 'ls', '--format', '{{.Repository}}:{{.Tag}}').split(/\r?\n/)
      .filter(s => s.startsWith(project + '-web:') || s.startsWith(prod + '-web:') || s === controller + ':latest');
    if (images.length) docker('image', 'rm', ...images);
    rmSync(dir, { recursive: true });
  }
});
