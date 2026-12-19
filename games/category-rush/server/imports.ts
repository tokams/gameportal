import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {z} from 'zod';
import {isDeepStrictEqual} from 'node:util';
import {normalize} from './bank.ts';
import {locales} from './categories.ts';
import {csvAdapter,fileInput,identity,legacy,sameSource,selected,selection,unresolved,polishSource,type Adapter,type Row} from './sources.ts';
import {Storage,reviewBase} from './storage.ts';
import {inventory,preflight,polishVersion} from './polish.ts';

export const request=selection.extend({file:fileInput.optional(),dry:z.boolean()});
export type ImportRequest=z.infer<typeof request>;
type Change={target:string;kind:string;before:string|null;proposal:Row|null;conflicts?:string};
export function enqueue(store:Storage,actor:string,input:ImportRequest) {
  return store.transaction(()=>{
    const payload=JSON.stringify(input);
    if(!input.dry) {
      const same=store.db.prepare(`SELECT i.id FROM imports i JOIN changes c ON i.id=c.run
        WHERE bundle IS NULL AND input=? AND status='staged' AND decision IS NULL AND revision=(SELECT revision FROM state) LIMIT 1`).get(payload);
      if(same) return Number(same.id);
    }
    const id=store.run(`INSERT INTO imports(actor,input,dry,revision,status)
      SELECT ?,?,?,revision,'queued' FROM state`,actor,payload,+input.dry);
    store.audit(actor,'import',{id,dry:input.dry,source:input.file?.manifest.source_id??'legacy',
      categories:input.categories,locales:input.locales});
    return id;
  });
}
export const kinds=['added','changed','removed','ambiguous','protected','grouping','assisted','discrepancy','evidence','alias'] as const;
function addition(row:Row):typeof kinds[number] {
  const a=row.attribution;
  if(!a) return 'added';
  if(a.ai_grouping) return 'grouping';
  if(a.display_source==='ai_assisted') return 'assisted';
  if(a.normalized_key!==a.server_key) return 'discrepancy';
  if(!a.qid) return 'evidence';
  return row.alias_of?'alias':'added';
}

export function processImport(store:Storage,id:number,part?:Adapter,attempt?:number) {
  const job=store.one('SELECT * FROM imports WHERE id=?',id);
  if(!!job.bundle!==!!part) throw Error('source');
  if(job.status==='staged'||job.status==='preview') return JSON.parse(String(job.report)) as Record<string,unknown>;
  if(!['queued','failed','running'].includes(String(job.status))) throw Error('finished');
  try {
    const checkWriter=()=>{
      if(attempt!==undefined && !store.db.prepare("SELECT 1 FROM bundles WHERE id=? AND attempt=? AND status='running'")
        .get(job.bundle,attempt)) throw Error('busy');
    };
    store.transaction(()=>{
      checkWriter();
      store.run("UPDATE imports SET status='running',error=NULL WHERE id=?",id);
    });
    const scope=request.parse(JSON.parse(String(job.input)));
    const {manifest,rows}=(part??(scope.file?csvAdapter(scope.file):legacy)).read();
    const polish=manifest.source_id===polishSource;
    if(polish && (typeof manifest.filters!=='object'||!('scope' in manifest.filters)||manifest.filters.scope!=='subset'))
      throw Error('source');
    if(polish && !part && (!scope.dry || rows[0]?.attribution)) {
      // A single file may round-trip known approved evidence, never assert bundle trust.
      const known=store.db.prepare('SELECT evidence,manifest FROM labels l JOIN sources s ON l.source=s.id WHERE l.id=?');
      for(const row of rows) {
        const prior=known.get(identity(row));
        if(!row.attribution||!prior||!isDeepStrictEqual(JSON.parse(String(prior.evidence)),row)||!sameSource(manifest,JSON.parse(String(prior.manifest))))
          throw Error('source');
      }
    }
    const subset=rows.filter(r=>selected(r,scope));
    if(!subset.length) throw Error('empty');
    const source=store.source(manifest);
    const equivalent=new Set(store.all('SELECT id,manifest FROM sources WHERE source=?',manifest.source_id)
      .filter(s=>sameSource(manifest,JSON.parse(String(s.manifest)))).map(s=>s.id));
    // Use SQLite for membership and collision checks so a job never copies the live dictionary into the worker heap.
    store.db.exec(`PRAGMA temp.cache_size=-512;
      CREATE TEMP TABLE IF NOT EXISTS incoming(id TEXT PRIMARY KEY,category TEXT,locale TEXT,normalized TEXT,entity TEXT);
      CREATE INDEX IF NOT EXISTS temp.incoming_key ON incoming(category,locale,normalized);
      DELETE FROM incoming;`);
    const before=store.db.prepare(`SELECT ${reviewBase} AS snapshot,source,evidence,override FROM labels WHERE id=?`);
    const collision=store.db.prepare(`SELECT 1 FROM labels WHERE enabled AND category=? AND locale=? AND initial=?
      AND normalized=? AND entity<>? UNION ALL
      SELECT 1 FROM incoming WHERE category=? AND locale=? AND normalized=? AND entity<>? LIMIT 1`);
    const remember=store.db.prepare('INSERT INTO incoming VALUES(?,?,?,?,?)');
    const overlaps=store.db.prepare(`SELECT id,label,entity,enabled,override,priority FROM labels
      WHERE category=? AND locale=? AND initial=? AND normalized=? AND id<>?`);
    const protectedKeys=new Set<string>();
    if(polish) for(const r of store.all(`SELECT category,json_extract(evidence,'$.label') AS original
        FROM labels WHERE locale='pl' AND (override OR NOT enabled)`))
      protectedKeys.add(r.category+'/'+normalize(String(r.original)));
    const protectedParents=new Set<string>();
    // A new revision invalidates pending comparisons, not explicit decisions
    // to withhold a record from this exact inventory.
    const withheld=new Set(part?store.all(`SELECT c.target FROM changes c JOIN imports i ON i.id=c.run
      JOIN bundles b ON b.id=i.bundle WHERE b.status='superseded' AND b.dry=0 AND i.part=?
      AND b.digest=(SELECT digest FROM bundles WHERE id=?) AND c.decision IN ('reject','keep')`,
      job.part,job.bundle).map(c=>c.target):[]);
    let count=0;
    const changes:Change[]=[];
    const report={added:0,changed:0,removed:0,ambiguous:0,skipped:0,overrides:0,protected:0,grouping:0,assisted:0,discrepancy:0,evidence:0,alias:0,majorDrop:false,
      missing:(scope.locales??locales).filter(l=>!subset.some(r=>r.locale===l)),terms:unresolved(manifest)};
    let checkpoint=Number(job.checkpoint),processed=0;
    const flush=(finished=false)=>{
      const batch=changes.splice(0);
      store.transaction(()=>{
        checkWriter();
        if(store.one('SELECT revision FROM state').revision!==job.revision) throw Error('stale');
        if(store.one('SELECT checkpoint FROM imports WHERE id=?',id).checkpoint!==checkpoint) throw Error('busy');
        const insert=store.db.prepare('INSERT INTO changes(run,target,kind,before,proposal,conflicts) VALUES(?,?,?,?,?,?)');
        for(const c of batch) insert.run(id,c.target,c.kind,c.before,c.proposal?JSON.stringify(c.proposal):null,c.conflicts??null);
        store.run('UPDATE imports SET checkpoint=?,total=?,source=?,report=? WHERE id=?',
          processed,subset.length+report.removed,source,JSON.stringify(report),id);
        if(finished) store.run("UPDATE imports SET status=? WHERE id=?",scope.dry?'preview':'staged',id);
        checkpoint=processed;
      });
    };
    for(const r of subset) {
      const target=identity(r),old=before.get(target);
      const key=normalize(r.label),entity=identity(r,r.alias_of||r.record_id);
      processed++;
      if(old) count++;
      if(withheld.has(target)||(old && equivalent.has(old.source) && isDeepStrictEqual(JSON.parse(String(old.evidence)),r))) report.skipped++;
      else {
        const initial=key[0].toUpperCase();
        const matches=polish?overlaps.all(r.category,r.locale,initial,key,target):[];
        const local=protectedParents.has(entity)||old?.override||matches.some(m=>m.override||!m.enabled)||protectedKeys.has(r.category+'/'+key);
        const conflict=polish?matches.length:collision.get(r.category,r.locale,initial,key,entity,r.category,r.locale,key,entity);
        const kind=local&&polish?'protected':local||conflict?'ambiguous':old?'changed':addition(r);
        report[kind]++;
        if(local) {
          report.overrides++;
          if(!r.alias_of) protectedParents.add(entity);
        }
        if(processed>checkpoint) changes.push({target,kind,before:old?String(old.snapshot):null,proposal:r,
          conflicts:matches.length?JSON.stringify(matches):undefined});
      }
      if(!part) remember.run(target,r.category,r.locale,key,entity);
      if(processed>checkpoint && processed%250===0) flush();
    }
    // Absence is meaningful only in an explicitly declared full snapshot of selected memberships.
    const filters=manifest.filters;
    if(!part && (!scope.file || (typeof filters==='object' && 'scope' in filters && filters.scope==='full'))) {
      const absent=store.db.prepare(`SELECT id, ${reviewBase} AS snapshot,category,locale FROM labels
        WHERE source IN (SELECT id FROM sources WHERE source=?) AND enabled AND id>?
        AND NOT EXISTS (SELECT 1 FROM incoming WHERE incoming.id=labels.id) ORDER BY id LIMIT 250`);
      let cursor='';
      for(;;) {
        const batch=absent.all(manifest.source_id,cursor);
        if(!batch.length) break;
        for(const row of batch) {
          cursor=String(row.id);
          if(!selected(row as Pick<Row,'category'|'locale'>,scope)) continue;
          report.removed++;
          count++;
          processed++;
          if(processed>checkpoint) changes.push({target:cursor,kind:'removed',before:String(row.snapshot),proposal:null});
          if(processed>checkpoint && processed%250===0) flush();
        }
      }
    }
    report.majorDrop=report.removed>count*.2;
    flush(true);
    return report;
  } catch(error) {
    store.run(`UPDATE imports SET status='failed',error=? WHERE id=? AND
      (bundle IS NULL OR bundle IN (SELECT id FROM bundles WHERE attempt=? AND status='running'))`,
      error instanceof Error?error.message:'import',id,attempt??0);
    throw error;
  }
}

export function bundleSummary(store:Storage,id:number) {
  const parent=store.one('SELECT *,revision<>(SELECT revision FROM state) AS stale FROM bundles WHERE id=?',id);
  const children=store.all('SELECT id,part,status,checkpoint,total,error,report FROM imports WHERE bundle=? ORDER BY part',id);
  const totals:Record<string,number>={};
  for(const child of children) for(const [key,value] of Object.entries(JSON.parse(String(child.report))??{}))
    if(typeof value==='number') totals[key]=(totals[key]??0)+value;
  return {...parent,totals,children:children.map(({report,...job})=>job)};
}

export function processBundle(store:Storage,actor:string,folder:string,dry:boolean) {
  const plan=inventory(folder);
  const ready=store.db.prepare(`SELECT id FROM bundles WHERE digest=? AND dry=? AND
    (status='complete' OR (status IN ('preview','staged') AND revision=(SELECT revision FROM state)))`).get(plan.digest,+dry);
  if(ready) {
    // The same pinned bytes have already passed all semantic checks. Recheck
    // every input (including links) before reporting the durable run.
    for(const p of plan.parts) {
      plan.checked(p.csv,4*1024*1024);
      plan.checked(p.manifest,65536);
    }
    for(const file of ['audit/prompt-review','sources/provenance','sources/collections','sources/legacy','sources/ai_selections','sources/wikidata'])
      plan.checked(file+'.csv',48*1024*1024);
    store.audit(actor,'bundle-reuse',{id:ready.id});
    return bundleSummary(store,Number(ready.id));
  }
  const {digest,adapters,total,aliases}=preflight(store,folder);
  const id=store.transaction(()=>{
    const revision=store.one('SELECT revision FROM state').revision;
    const prior=store.db.prepare("SELECT * FROM bundles WHERE digest=? AND dry=? AND status<>'superseded'").get(digest,+dry);
    if(prior) {
      if(prior.status==='complete'||prior.revision===revision) {
        store.audit(actor,'bundle-retry',{id:prior.id,status:prior.status});
        return Number(prior.id);
      }
      // No child can be reviewed after supersession. Already applied decisions
      // stay in the draft and the publication interlock follows them.
      store.run("UPDATE bundles SET status='superseded',error='stale' WHERE id=?",prior.id);
      store.run("UPDATE imports SET status='superseded' WHERE bundle=?",prior.id);
      store.run('DELETE FROM changes WHERE decision IS NULL AND run IN (SELECT id FROM imports WHERE bundle=?)',prior.id);
    }
    const id=store.run(`INSERT INTO bundles(digest,version,actor,dry,revision,status,approved)
      VALUES(?,?,?,?,?,'running',?)`,digest,polishVersion,actor,+dry,revision,prior?.approved??0);
    for(const {part,category} of adapters) {
      const input=request.parse({dry,categories:[category],locales:['pl']});
      store.run(`INSERT INTO imports(actor,input,dry,revision,status,bundle,part) VALUES(?,?,?,?,'queued',?,?)`,
        actor,JSON.stringify(input),+dry,revision,id,part);
    }
    store.audit(actor,'bundle',{id,digest,dry,total,aliases,previous:prior?.id});
    return id;
  });
  // Fence an interrupted writer on resume. Only this attempt can advance any
  // checkpoint or report completion, including across concurrent CLI invocations.
  const parent=store.db.prepare(`UPDATE bundles SET status='running',error=NULL,attempt=attempt+1
    WHERE id=? AND status IN ('running','failed') RETURNING revision,attempt`).get(id);
  if(!parent) return bundleSummary(store,id);
  try {
    for(const {adapter,part} of adapters) {
      const job=store.one('SELECT id FROM imports WHERE bundle=? AND part=?',id,part);
      processImport(store,Number(job.id),adapter,Number(parent.attempt));
    }
    store.transaction(()=>{
      if(store.one('SELECT attempt FROM bundles WHERE id=?',id).attempt!==parent.attempt) throw Error('busy');
      if(store.one('SELECT revision FROM state').revision!==parent.revision) throw Error('stale');
      const remaining=store.one('SELECT count(*) AS n FROM changes WHERE run IN (SELECT id FROM imports WHERE bundle=?) AND decision IS NULL',id).n;
      store.run('UPDATE bundles SET status=?,remaining=? WHERE id=?',dry?'preview':remaining?'staged':'complete',remaining,id);
      store.audit(actor,'bundle-ready',{id,remaining});
    });
    return bundleSummary(store,id);
  } catch(error) {
    store.run("UPDATE bundles SET status='failed',error=? WHERE id=? AND attempt=? AND status='running'",
      error instanceof Error?error.message:'import',id,parent.attempt);
    throw error;
  }
}

if(!isMainThread && workerData?.dictionary) {
  const store=new Storage(workerData.dictionary);
  if(workerData.folder) store.db.exec('PRAGMA cache_size=-32768');
  try {parentPort!.postMessage(workerData.folder?
    processBundle(store,workerData.actor,workerData.folder,workerData.dry):processImport(store,workerData.id));}
  finally {store.close();}
}

export function runWorker(path:string,job:number|{folder:string;dry:boolean;actor:string}) {
  return new Promise<ReturnType<typeof processImport>>((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{dictionary:path,...(typeof job==='number'?{id:job}:job)},execArgv:[]});
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',code=>{if(code) reject(Error('worker '+code));});
  });
}
