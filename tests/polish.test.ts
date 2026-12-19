import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Dictionary} from '../games/category-rush/server/dictionary.ts';
import {csvAdapter,encode,identity,legacy,polishSource,sha,type FileInput,type Row} from '../games/category-rush/server/sources.ts';
import {enqueue,processImport} from '../games/category-rush/server/imports.ts';
import {match,normalize,validLabel} from '../games/category-rush/server/bank.ts';

const actor='reviewer';
function fixture(text:string,alias_of='',extended=false):Row {
  const key=normalize(text);
  return {source_id:polishSource,category:'game',locale:'pl',record_id:sha(text),label:text,alias_of,evidence_url:'',
    attribution:{digest:sha('fixture'),version:'fixture',tier:extended?'extended':'core',display_source:'wikidata',
      ai_only_key:false,ai_grouping:!!alias_of,normalized_key:key,server_key:key,priority:extended?0:15001,
      recommended:true,qid:'Q1',wikidata:[],legacy:[],suggestions:[]}};
}
const primary=fixture('Gra 3: "Góra", część +');
const extra=fixture('Gromada', '',true);
const examples=[primary,fixture('Gra 3',primary.record_id),fixture('Gracz'),fixture('Gry'),extra];
function packageFor(rows:Row[]) {
  const csv=encode(rows);
  return {csv,manifest:{...legacy.read().manifest,source_id:polishSource,provider:'test',source_url:'https://github.com/tokams/gameportal',
    version:'fixture',license:'test',filters:{scope:'subset'},sha256:sha(csv)}};
}
function stage(d:Dictionary,groups:Row[][]) {
  const parent=d.run(`INSERT INTO bundles(digest,version,actor,dry,revision,status,remaining)
    SELECT ?,'fixture',?,0,revision,'running',? FROM state`,sha('fixture'),actor,groups.flat().length);
  const ids=groups.map((rows,i)=>{
    const job=d.run(`INSERT INTO imports(actor,input,dry,revision,status,bundle,part)
      SELECT ?,?,0,revision,'queued',?,? FROM state`,actor,JSON.stringify({dry:false,locales:['pl'],categories:[rows[0].category]}),parent,i+1);
    processImport(d,job,{read:()=>({manifest:packageFor(rows).manifest,rows})});
    return d.all('SELECT id,kind FROM changes WHERE run=? ORDER BY id',job);
  });
  return {parent,ids};
}

test('bundle review requires every child, keeps exception decisions separate and checks the revision',t=>{
  const d=new Dictionary(':memory:');
  t.after(()=>d.close());
  const {parent,ids}=stage(d,[examples.slice(0,2),examples.slice(2)]);
  const first=Number(ids[0][0].id),link=Number(ids[0][1].id);
  assert.throws(()=>d.review(actor,[first],'approve'),/incomplete/);
  d.run("UPDATE bundles SET status='staged' WHERE id=?",parent);
  assert.equal(ids[0][1].kind,'grouping');
  d.review(actor,[first,link],'approve');
  assert.throws(()=>d.publish(actor,'one whole batch only'),/incomplete/);
  assert.throws(()=>d.approveAdditions(actor,parent,0),/stale/);
  assert.throws(()=>d.review(actor,Array(251).fill(first),'reject'),/size/);
  d.rule(actor,{category:'game',locale:'pl',enabled:false,excluded:'G'});
  assert.throws(()=>d.review(actor,[Number(ids[1][0].id)],'approve'),/stale/);
  assert.equal(d.version,1);
  assert.equal(d.one('SELECT count(*) AS n FROM changes WHERE decision IS NULL').n,3);
});

test('reviewed titles, scoped evidence, exact-only Extended and pinned rollback',t=>{
  const d=new Dictionary(':memory:');
  t.after(()=>d.close());
  for(const bad of ['Gra\n2','Gra\t2','Gra<2','Gra\u20282','Gra\0','!Gra','G'.repeat(97)]) assert.ok(!validLabel.test(bad));
  const {parent,ids}=stage(d,[examples]);
  d.run("UPDATE bundles SET status='staged' WHERE id=?",parent);
  assert.equal(d.approveAdditions(actor,parent,0).approved,4);
  assert.throws(()=>d.publish(actor,'not finished'),/incomplete/);
  d.review(actor,[Number(ids[0][1].id)],'approve');
  d.publish(actor,'titles');
  const p=d.active.pl.find(p=>p.category==='game')!;
  assert.equal(match(p,primary.label,'strict').decision,'exact');
  assert.equal(match(p,'Gra 3','strict').group,normalize(primary.label));
  assert.equal(match(p,primary.label.replace('3','4'),'relaxed').decision,'unknown');
  assert.equal(match(p,'Gra\n3','normal').decision,'invalid');
  assert.equal(match(p,extra.label,'strict').decision,'exact');
  assert.equal(match(p,'Gromata','relaxed').decision,'unknown');
  const file=d.export(polishSource,'pl','game','G');
  assert.deepEqual(csvAdapter(file).read().rows.find(r=>r.record_id===primary.record_id),primary);
  const replay=(file:FileInput)=>processImport(d,enqueue(d,actor,{dry:false,file}));
  assert.equal(replay(file).skipped,5);
  const forged=packageFor([{...primary,attribution:{...primary.attribution!,priority:800000}}]);
  assert.throws(()=>replay(forged),/source/);
  const raw=packageFor([{...primary,attribution:undefined}]);
  assert.throws(()=>csvAdapter(raw).read(),/row 2/);
  d.rollback(actor,1);
  assert.equal(match(p,extra.label,'strict').decision,'exact');
  assert.ok(!d.active.pl.some(p=>p.category==='game'));
  assert.equal(d.one('SELECT label FROM labels WHERE id=?',identity(primary)).label,primary.label);
});

test('a renamed, disabled local membership cannot be silently reintroduced by another source',t=>{
  const d=new Dictionary(':memory:');
  t.after(()=>d.close());
  const local=d.one("SELECT id,label FROM labels WHERE locale='pl' AND category='city' AND normalized='warszawa'");
  d.edit(actor,String(local.id),'Warszawa lokalna',50000,false);
  const incoming={...fixture(String(local.label)),category:'city' as const};
  const {parent,ids}=stage(d,[[incoming]]);
  d.run("UPDATE bundles SET status='staged' WHERE id=?",parent);
  assert.equal(ids[0][0].kind,'protected');
  assert.equal(d.approveAdditions(actor,parent,1).approved,0);
  assert.throws(()=>d.review(actor,[Number(ids[0][0].id)],'approve'),/protected/);
  d.review(actor,[Number(ids[0][0].id)],'reject');
  d.publish(actor,'preserve operator');
  const p=d.active.pl.find(p=>p.category==='city'&&p.letter==='W')!;
  assert.equal(match(p,'Warszawa','strict').decision,'unknown');
  assert.equal(d.one('SELECT priority FROM labels WHERE id=?',local.id).priority,50000);
});
