import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdtempSync,readdirSync,rmSync,statSync,utimesSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {installer,installerWindow} from '../server/installer.ts';

test('only the two configured TV sites accept installer publication',()=>{
  assert.ok(installer('https://dev-gameportal.hereme.no'));
  assert.ok(installer('https://gameportal.hereme.no'));
  assert.equal(installer('https://other.example'),undefined);
  assert.equal(installer('http://127.0.0.1:8080'),undefined);
});

test('each reader enforces the original 24-hour window for the approved installer',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'gameportal-installer-'));
  t.after(()=>rmSync(directory,{recursive:true}));
  const bytes=Buffer.from('installer payload');
  const digest=createHash('sha256').update(bytes).digest('hex');
  const publisher=installerWindow(directory,digest);
  const server=createServer((req,res)=>installerWindow(directory,digest).serve(res)).listen(0,'127.0.0.1');
  t.after(()=>{server.close()});
  await once(server,'listening');
  const address=server.address();
  assert.ok(address && typeof address!=='string');
  const url='http://127.0.0.1:'+address.port+'/gameportal.apk';
  assert.throws(()=>publisher.publish(Buffer.from('wrong artifact')),/SHA-256/);
  assert.equal((await fetch(url)).status,404);
  const release=publisher.publish(bytes);
  const file=join(directory,digest+'.apk');
  assert.equal(Date.parse(release.expires),Math.floor(statSync(file).mtimeMs)+86400000);
  assert.throws(()=>publisher.publish(bytes),{code:'EEXIST'});
  const head=await fetch(url,{method:'HEAD'});
  assert.equal(head.status,200);
  assert.equal(head.headers.get('content-type'),'application/vnd.android.package-archive');
  assert.equal(head.headers.get('content-length'),String(bytes.length));
  assert.deepEqual(Buffer.from(await (await fetch(url)).arrayBuffer()),bytes);
  const expired=new Date(Date.now()-86401000);
  utimesSync(file,expired,expired);
  assert.equal((await fetch(url)).status,404);
  publisher.expire();
  assert.deepEqual(readdirSync(directory),[]);
});
