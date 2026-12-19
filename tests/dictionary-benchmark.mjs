import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Dictionary} from '../games/category-rush/server/dictionary.ts';
import {enqueue,runWorker} from '../games/category-rush/server/imports.ts';
import {match} from '../games/category-rush/server/bank.ts';
import {classic} from '../games/category-rush/server.ts';

const dir=mkdtempSync(join(tmpdir(),'dictionary-benchmark-')),path=join(dir,'category-rush.sqlite');
const d=new Dictionary(path);
const mb=bytes=>+(bytes/1048576).toFixed(2);
const round=value=>+value.toFixed(3);
function distribution(times) {
  const sorted=times.sort((a,b)=>a-b);
  return {median:round(sorted[Math.floor(sorted.length*.5)]),p95:round(sorted[Math.floor(sorted.length*.95)])};
}
try {
  d.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  global.gc();
  const before=process.memoryUsage().heapUsed;
  const start=performance.now();
  const index=d.index(d.version);
  const build=performance.now()-start;
  global.gc();
  const usage=process.memoryUsage();
  console.log({databaseMiB:mb(statSync(path).size),buildMs:round(build),indexHeapMiB:mb(usage.heapUsed-before),rssMiB:mb(usage.rss)});
  const examples={exact:[],fuzzy:[],unknown:[]};
  for(const prompt of [...index.pl,...index.en]) {
    for(const {display} of prompt.exact.values()) {
      if(display.length<5) continue;
      const typo=display.slice(0,-2)+display.at(-1)+display.at(-2);
      if(match(prompt,typo,'normal').decision!=='fuzzy') continue;
      const miss=prompt.letter+'zzzzzzz';
      if(match(prompt,miss,'normal').decision!=='unknown') continue;
      examples.exact.push([prompt,display]);
      examples.fuzzy.push([prompt,typo]);
      examples.unknown.push([prompt,miss]);
      break;
    }
  }
  for(const [kind,cases] of Object.entries(examples)) {
    const single=[],bursts=[];
    for(let i=-50;i<500;i++) {
      const [prompt,text]=cases[Math.abs(i)%cases.length];
      const burst=performance.now();
      for(let j=0;j<8;j++) {
        const at=performance.now(),r=match(prompt,text,'normal');
        if(i>=0) single.push((performance.now()-at)*1000);
        assert.equal(r.decision,kind);
      }
      if(i>=0) bursts.push((performance.now()-burst)*1000);
    }
    console.log(kind,{prompts:cases.length,lookupUs:distribution(single),burst8Us:distribution(bursts)});
  }
  const ticks=[];
  let at=performance.now();
  const timer=setInterval(()=>{
    const now=performance.now();
    ticks.push(now-at);at=now;
    const [p,word]=examples.fuzzy[ticks.length%examples.fuzzy.length];
    const results=classic(p,Array(8).fill(word),'normal',d.reject.bind(d));
    assert.ok(results.every(r=>r.points===5));
  },10);
  try {
    const report=await runWorker(path,enqueue(d,'benchmark',{dry:true}));
    assert.ok(ticks.length>0);
    console.log({rows:report.skipped,roundsDuringImport:ticks.length,maxIntervalMs:round(Math.max(...ticks))});
  } finally {clearInterval(timer);}
} finally {d.close();rmSync(dir,{recursive:true});}
