import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {installer} from '../server/installer.ts';

const [site,mode,...extra]=process.argv.slice(2);
if(!['Dev','Production'].includes(site) || !['--plan','--apply'].includes(mode) || extra.length)
  throw Error('Usage: node deploy/publish-installer.mjs Dev|Production --plan|--apply');
const dev=site==='Dev';
const name=dev?'dev-gameportal':'gameportal';
const origin='https://'+name+'.hereme.no';
const path=new URL('../wrapper/dist/'+(dev?'Gameportal-Dev.apk':'Gameportal.apk'),import.meta.url);
const bytes=readFileSync(path);
const target=installer(origin);
target.verify(bytes);
const revision=execFileSync('git',['rev-parse',dev?'dev':'main'],{
  cwd:new URL('../',import.meta.url),encoding:'utf8'
}).trim();
const request=(path,method='GET')=>fetch(origin+path,{method,redirect:'error',signal:AbortSignal.timeout(15000)});
const ready=await request('/ready');
if(!ready.ok || (await ready.json()).revision!==revision) throw Error('Release revision mismatch');
const download='/gameportal.apk';
const before=await request(download,'HEAD');
if(before.status!==404) throw Error('Expected an unpublished installer, received HTTP '+before.status);
console.log(site,revision,path.pathname,'→',origin+download,'for 24 hours');
if(mode==='--apply') {
  const report=execFileSync('ssh.exe',[
    '-i',join(homedir(),'.ssh','dongjel_relay'),'-o','BatchMode=yes','-o','StrictHostKeyChecking=yes',
    '-o','UpdateHostKeys=no','-o','ConnectTimeout=8','dongjel@46.251.249.110',
    `test "$(hostname)" = relay && docker exec -i ${name}-web-1 node server/installer.ts ${origin} ${revision}`
  ],{input:bytes,encoding:'utf8',timeout:30000});
  console.log(report.trim());
  const response=await request(download);
  if(response.status!==200 || response.headers.get('content-type')!=='application/vnd.android.package-archive')
    throw Error('Unexpected installer response HTTP '+response.status);
  target.verify(Buffer.from(await response.arrayBuffer()));
  console.log('HTTPS download verified');
}
