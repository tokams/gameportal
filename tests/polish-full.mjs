// Explicit offline rehearsal only. Never accepts a database or uses service configuration.
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,statSync,symlinkSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {RushStudio} from '../games/category-rush/server/studio.ts';
import {runWorker} from '../games/category-rush/server/imports.ts';
import {csvAdapter,fields,sha} from '../games/category-rush/server/sources.ts';
import {inventory} from '../games/category-rush/server/polish.ts';
import {normalize,match} from '../games/category-rush/server/bank.ts';
import {categoryRush,classic} from '../games/category-rush/server.ts';
import {setup,inbox} from './fixtures.ts';
import {Room,action} from '../server/room.ts';

const mb=bytes=>+(bytes/1048576).toFixed(2);
const elapsed=start=>+(performance.now()-start).toFixed(1);
function disk(path) {
  return Object.fromEntries(['','-wal','-shm'].map(s=>[s||'db',mb(statSync(path+s,{throwIfNoEntry:false})?.size??0)]));
}
function english(d) {
  return sha(JSON.stringify(d.active.en.map(p=>[p.category,p.letter,p.example,[...p.exact.values()]])));
}

// Exercise the same digest gate used for initial staging and repeat runs, with
// private copies of the inventory and one part. Never edit the input directory.
export function corruptions(folder) {
  const root=mkdtempSync(join(tmpdir(),'pl-input-'));
  try {
    for(const file of ['SHA256SUMS.txt','bundle.json']) copyFileSync(join(folder,file),join(root,file));
    const plan=inventory(root),part=plan.parts[1];
    const path=join(root,part.csv);
    mkdirSync(dirname(path),{recursive:true});
    assert.throws(()=>plan.checked(part.csv,4194304),/ENOENT/);
    const csv=readFileSync(join(folder,part.csv),'utf8'),lines=csv.split('\n');
    for(const broken of [csv+' ',csv.replace(lines[2],lines[1]),csv.replace(lines[1].split(',')[1],'bad-parent'),
      csv.replace(lines[1],'"unclosed')]) {
      assert.notEqual(broken,csv);
      writeFileSync(path,broken);
      assert.throws(()=>plan.checked(part.csv,4194304),/checksum/);
    }
    const manifest=JSON.parse(readFileSync(join(folder,part.manifest),'utf8'));
    manifest.filters.scope='full';
    writeFileSync(join(root,part.manifest),JSON.stringify(manifest));
    assert.throws(()=>plan.checked(part.manifest,65536),/checksum/);
    symlinkSync(resolve(folder,'sources'),join(root,'sources'),'junction');
    try {assert.throws(()=>plan.checked('sources/collections.csv',65536),/path/);}
    finally {unlinkSync(join(root,'sources'));}
    writeFileSync(join(root,'SHA256SUMS.txt'),'untrusted');
    assert.throws(()=>inventory(root),/unverified/);
  } finally {
    assert.equal(dirname(resolve(root)),resolve(tmpdir()));
    rmSync(root,{recursive:true});
  }
}

async function rehearse(folder) {
  corruptions(folder);
  const dir=mkdtempSync(join(tmpdir(),'gameportal-pl-')),path=join(dir,'rehearsal.sqlite');
  console.log('Isolated rehearsal',dir);
  const s=new RushStudio(path),d=s.store;
  const before=english(d),rules=d.rules(),base=d.version;
  const actor='offline-rehearsal',act=(op,args={})=>s.execute(actor,{op,...args});
  const membership=()=>d.one('SELECT count(*) AS n FROM labels').n;
  const original=membership();
  const jobs=()=>d.one('SELECT count(*) AS n FROM imports').n;
  const run=async dry=>{
    const start=performance.now();
    const result=await runWorker(path,{folder,dry,actor});
    console.log({status:result.status,ms:elapsed(start),rssPeakMiB:mb(process.resourceUsage().maxRSS*1024),diskMiB:disk(path)});
    assert.equal(result.children.length,49);
    assert.equal(result.children.reduce((n,j)=>n+j.checkpoint,0),405530);
    assert.equal(result.totals.removed,0);
    assert.equal(result.totals.changed,0);
    assert.equal(d.version,base);
    assert.deepEqual(d.rules(),rules);
    assert.equal(english(d),before);
    return result;
  };
  try {
    const preview=await run(true);
    assert.equal(preview.status,'preview');
    assert.equal(membership(),original);
    d.db.exec(`CREATE TRIGGER interrupt BEFORE INSERT ON changes
      WHEN (SELECT checkpoint=250 AND part=3 AND NOT dry FROM imports WHERE id=NEW.run)
      BEGIN SELECT RAISE(ABORT,'interruption'); END`);
    await assert.rejects(run(false),/interruption/);
    assert.equal(d.one('SELECT checkpoint FROM imports WHERE part=3 AND NOT dry').checkpoint,250);
    const early=d.one('SELECT c.id FROM changes c JOIN imports i ON i.id=c.run WHERE part=1 AND NOT dry LIMIT 1');
    assert.throws(()=>d.review(actor,[early.id],'approve'),/incomplete/);
    d.db.exec('DROP TRIGGER interrupt');
    const staged=await run(false);
    assert.equal(staged.status,'staged');
    assert.deepEqual(staged.totals,preview.totals);
    console.log(staged.totals);
    assert.equal(membership(),original);
    assert.equal((await run(false)).id,staged.id);
    assert.equal(jobs(),98);
    const [bundle]=await act('bundles');
    assert.equal(bundle.remaining,405530);
    assert.equal(bundle.pending.protected??0,0);
    assert.throws(()=>act('approveAdditions',{id:bundle.id,revision:bundle.revision}));
    const start=performance.now();
    const bulk=await act('approveAdditions',{id:bundle.id,revision:bundle.revision,confirm:true});
    assert.equal(bulk.approved,bundle.pending.added);
    console.log('Straightforward approval ms',elapsed(start));
    assert.throws(()=>d.publish(actor,'incomplete'),/incomplete/);
    // Simulate explicit acceptance of the remaining reviewed queues only in this
    // new, disposable store. Production has no approve-all operation.
    for(const child of bundle.children) for(;;) {
      const page=d.all('SELECT id,kind FROM changes WHERE run=? AND decision IS NULL ORDER BY id LIMIT 250',child.id);
      if(!page.length) break;
      assert.ok(page.every(r=>['ambiguous','alias','grouping','assisted','discrepancy','evidence'].includes(r.kind)));
      await act('review',{ids:page.map(r=>r.id),decision:'approve'});
    }
    console.log('Total approval ms',elapsed(start));
    assert.equal(membership(),original+405530);
    const entities=d.one('SELECT count(*) AS n FROM entities').n;
    const repeat=await run(false);
    assert.equal(repeat.status,'complete');
    assert.equal(repeat.approved,405530);
    assert.equal(repeat.remaining,0);
    assert.equal(membership(),original+405530);
    assert.equal(d.one('SELECT count(*) AS n FROM entities').n,entities);
    assert.equal(jobs(),98);
    await exerciseRelease(s,folder);
  } finally {s.close();}
}

if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length,3,'Expected the extracted Polish bundle folder');
  await rehearse(resolve(process.argv[2]));
}

function cases(d,folder) {
  const plan=inventory(folder);
  const load=(name,n)=>plan.checked('reports/'+name+'.csv',65536).trimEnd().split(/\r?\n/).slice(1).map(l=>fields(l,n));
  const samples=load('sample_checks',9),pairs=load('matching_cases',4);
  assert.equal(samples.length,200);
  assert.equal(pairs.length,56);
  const excluded=new Set(),failed=[];
  const lookup=d.db.prepare(`SELECT b.normalized AS canonical FROM snapshots a JOIN snapshots b
    ON a.entity=b.id AND b.release=a.release WHERE a.release=? AND a.locale='pl' AND a.category=?
    AND a.initial=? AND a.normalized=? AND a.enabled AND b.enabled ORDER BY a.alias DESC LIMIT 1`);
  const find=(category,text)=>{
    const normalized=normalize(text),letter=normalized[0]?.toUpperCase();
    if(!letter) return;
    const prompt=d.active.pl.find(p=>p.category===category&&p.letter===letter);
    if(prompt) return match(prompt,text,'strict').group;
    const row=lookup.get(d.version,category,letter,normalized);
    if(row) excluded.add(category+'/'+text);
    return row?.canonical;
  };
  for(const [category,sample,folded,,primary] of samples)
    if([sample,folded].some(text=>find(category,text)!==normalize(primary))) failed.push([category,sample]);
  for(const [category,a,b,expected] of pairs) {
    const x=find(category,a),y=find(category,b);
    if(expected==='no_exact_match'?x:!x||!y||((x===y)!==(expected==='same_group'))) failed.push([category,a,b,expected]);
  }
  console.log({samples:samples.length,pairs:pairs.length,excluded:[...excluded],failed});
  assert.deepEqual(failed,[]);
  const prompt=(c,l)=>d.active.pl.find(p=>p.category===c&&p.letter===l);
  for(const [category,initial,a,b,c] of [['vegetable','M','marchew','marchewka','maniok'],
    ['game','G','GTA 5','Grand Theft Auto V','GTA 4']]) {
    const p=prompt(category,initial);
    const points=texts=>classic(p,texts,'strict',d.reject.bind(d)).map(r=>r.points);
    assert.deepEqual(points([a,b,c,'']),[5,5,10,0]);
    assert.deepEqual(points([a,'','']),[15,0,0]);
    assert.deepEqual(points([a,b,c,'',a,b,'Z','']),[5,5,10,0,5,5,0,0]);
  }
  assert.equal(match(prompt('city','L'),'lodz','strict').answer,'Łódź');
  const u=prompt('country','U'),s=prompt('country','S');
  assert.equal(match(u,'USA','strict').group,match(s,'Stany Zjednoczone','strict').group);
  assert.equal(match(s,'USA','relaxed').decision,'initial');
  assert.equal(match(u,'Stany Zjednoczone','relaxed').decision,'initial');
  assert.equal(match(prompt('game','W'),'Wiedźmin 3: Dziki Gon','strict').decision,'exact');
  assert.equal(match(prompt('game','W'),'Wiedźmin 9: Dziki Gon','relaxed').decision,'unknown');
  const exported=d.export('gameportal-pl-ai','pl','country','U');
  const data=csvAdapter(exported).read().rows;
  assert.ok(data.some(r=>!r.evidence_url&&r.attribution.digest===plan.digest));
  return exported;
}

function benchmark(d) {
  const bucket=d.one(`SELECT initial,count(*) AS n FROM labels WHERE locale='pl' AND category='celebrity'
    GROUP BY initial ORDER BY n DESC LIMIT 1`);
  const p=d.active.pl.find(p=>p.category==='celebrity'&&p.letter===bucket.initial);
  const extended=d.one("SELECT label FROM labels WHERE locale='pl' AND category='celebrity' AND initial=? AND extended=1 LIMIT 1",p.letter);
  let typo;
  for(const {key} of p.exact.values()) {
    const text=key.slice(0,-2)+key.at(-1)+key.at(-2);
    if(match(p,text,'normal').decision==='fuzzy') {typo=text;break;}
  }
  const timings={};
  const stats=times=>{
    times.sort((a,b)=>a-b);
    return [.5,.95].map(q=>+times[Math.floor(times.length*q)].toFixed(2));
  };
  for(const [decision,text] of Object.entries({exact:extended.label,fuzzy:typo,unknown:p.letter+'zzzzzzzzzzz'})) {
    assert.ok(text);
    const single=[],burst=[];
    for(let i=-50;i<500;i++) {
      const start=performance.now();
      for(let j=0;j<8;j++) {
        const at=performance.now();
        assert.equal(match(p,text,'normal').decision,decision);
        if(i>=0) single.push((performance.now()-at)*1000);
      }
      if(i>=0) burst.push((performance.now()-start)*1000);
    }
    timings[decision]={singleUs:stats(single),eightUs:stats(burst)};
  }
  console.log('Largest celebrity bucket',bucket,'fuzzy candidates',p.exact.size,JSON.stringify(timings));
}

export function linkedClassic(d,category,letter,answers) {
  const pairs=new Map(),tv=inbox(),other=inbox(),game=categoryRush(()=>d);
  const room=new Room('https://example.org',tv.peer,0,()=> '123456','pl',[game],pairs);
  const guest=new Room('https://example.org',other.peer,0,()=> '654321','pl',[game],pairs);
  const send=(client,type,fields,now)=>room.dispatch(client.peer,action.parse({type,rev:client.view().rev,...fields}),now);
  send(tv,'inviteTV',{request:crypto.randomUUID()},1);
  guest.dispatch(other.peer,action.parse({type:'pair',code:tv.view().pairing.code,rosterRev:other.view().rosterRev,rev:other.view().rev}),2);
  const phones=Array.from({length:8},(_,i)=>{
    const p=inbox();
    room.resolve({code:(i%2?other:tv).view().code},p.peer,3);
    send(p,'join',{name:'P'+i,avatar:i},4);
    return p;
  });
  send(tv,'select',{game:game.id},5);
  assert.equal(tv.view().options.playable.length,20);
  send(tv,'apply',{settings:{rounds:24,mode:'classic',categories:[category],spelling:'strict'}},6);
  send(tv,'start',{},10);
  let now=3010;
  room.tick(now);
  // The real draw exhausts the category before repeating an initial.
  for(let i=1;i<24 && tv.view().letter!==letter;i++) {
    room.tick(now+=10000);
    for(const p of phones) room.dispatch(p.peer,action.parse({
      type:'game',match:tv.view().match,input:{type:'roundReady',round:i,ready:true}
    }),++now);
    room.tick(now+=3000);
  }
  assert.equal(tv.view().letter,letter);
  const {round,match}=tv.view();
  const submit=(i,text,attempt,dt)=>room.dispatch(phones[i].peer,
    action.parse({type:'game',match,input:{type:'answer',round,attempt,text}}),now+dt);
  answers.forEach((text,i)=>submit(i,text,2,50));
  submit(0,answers[2],1,60);
  assert.equal(phones[0].view().confirmed,answers[0]);
  for(const screen of [tv,other,...phones]) for(const key of ['awards','answer','exact','lengths','groups'])
    assert.ok(!(key in screen.view()));
  submit(1,answers[2],3,10000);
  room.tick(now+10000);
  assert.deepEqual(tv.view().awards,other.view().awards);
  assert.deepEqual(phones.map(p=>p.view().awards[0].points),[7,5,10,0,0,0,0,0]);
  assert.ok(phones.every(p=>p.view().awards.length===1));
  assert.equal(phones[0].view().awards[0].typed,answers[0]);
  assert.ok(phones[0].view().awards[0].answer);
}

export async function exerciseRelease(s,folder) {
  const d=s.store,path=s.path,actor='offline-rehearsal',base=d.version;
  const before=english(d);
  const game=categoryRush(()=>d);
  const {tv,send,join,room}=setup([game]);
  join(0);join(1);
  send(tv,'language',{locale:'pl'});
  send(tv,'select',{game:game.id});
  send(tv,'apply',{settings:{rounds:1,seconds:15,categories:['city']}});
  send(tv,'start');
  room.tick(3010);
  const pinned=d.active.pl.find(p=>p.category==='city'&&p.letter===tv.view().letter).example;
  const start=performance.now(),candidate=d.validate();
  console.log('Draft build ms',elapsed(start),'prompts',candidate.pl.length);
  const published=performance.now();
  const release=await s.execute(actor,{op:'publish',summary:'Local full PL rehearsal'});
  console.log('Publish ms',elapsed(published),'disk MiB',disk(path));
  assert.notEqual(release,base);
  room.tick(18010);
  assert.equal(tv.view().answer,pinned);
  assert.equal(english(d),before);
  assert.equal(new Set(d.active.pl.map(p=>p.category)).size,20);
  linkedClassic(d,'vegetable','M',['marchew','marchewka','maniok','']);
  linkedClassic(d,'game','G',['GTA 5','Grand Theft Auto V','GTA 4','']);
  assert.equal(d.active.pl.length,410);
  assert.ok(d.active.pl.every(p=>p.groups.size>=3&&!/[QVX]/.test(p.letter)));
  const eligible=new Set(d.active.pl.map(p=>p.category+'/'+p.letter));
  let playable=0,unique=0;
  for(const row of d.all("SELECT category,initial,count(DISTINCT normalized) AS n FROM labels WHERE enabled AND locale='pl' GROUP BY category,initial")) {
    unique+=row.n;
    if(eligible.has(row.category+'/'+row.initial)) playable+=row.n;
  }
  console.log({unique,playable});
  const file=cases(d,folder);
  const {enqueue}=await import('../games/category-rush/server/imports.ts');
  const replay=await runWorker(path,enqueue(d,actor,{dry:false,file,locales:['pl'],categories:['country']}));
  assert.equal(replay.skipped,csvAdapter(file).read().rows.length);
  const live=d.active;
  global.gc();
  const heap=process.memoryUsage().heapUsed;
  const restart=performance.now(),second=new RushStudio(path);
  console.log('Restart ms',elapsed(restart));
  try {
    global.gc();
    console.log({extraIndexMiB:mb(process.memoryUsage().heapUsed-heap),rssMiB:mb(process.memoryUsage().rss)});
    assert.equal(second.store.version,release);
    assert.equal(english(second.store),before);
    cases(second.store,folder);
    benchmark(second.store);
  } finally {second.close();}
  const rollback=performance.now();
  await s.execute(actor,{op:'rollback',id:base});
  console.log('Restore ms',elapsed(rollback),'peak MiB',mb(process.resourceUsage().maxRSS*1024));
  assert.equal(d.version,base);
  assert.equal(new Set(d.active.pl.map(p=>p.category)).size,7);
  assert.equal(d.validate().pl.length,410);
  assert.equal(english(d),before);
  const old=live.pl.find(p=>p.category==='celebrity'&&p.letter==='A');
  const example=d.one("SELECT label FROM labels WHERE category='celebrity' AND extended=1 AND initial='A' LIMIT 1");
  assert.equal(match(old,example.label,'strict').decision,'exact');
  d.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  console.log('Final disk MiB',disk(path));
}
