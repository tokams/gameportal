import {z} from 'zod';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {match,normalize,spelling} from './bank.ts';
import {categories,locales} from './categories.ts';
import {Dictionary} from './dictionary.ts';
import {bundleSummary,kinds,enqueue,request,runWorker} from './imports.ts';

const locale=z.enum(locales),category=z.enum(categories),id=z.int().positive();
const initial=z.string().regex(/^[A-Z]?$/);
const page=z.int().min(0).max(100000).default(0);
const commands=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('overview')}),
  z.strictObject({op:z.literal('settings')}),
  z.strictObject({op:z.literal('validate')}),
  z.strictObject({op:z.literal('records'),locale,category:category.optional(),initial,source:z.string(),
    search:z.string().max(192),status:z.enum(['all','enabled','disabled','aliases','overrides','primary']),page}),
  z.strictObject({op:z.literal('edit'),id:z.string(),label:z.string(),enabled:z.boolean(),priority:z.int().min(0).max(1000000),entity:z.string().optional()}),
  z.strictObject({op:z.literal('rule'),locale,category,enabled:z.boolean(),excluded:z.string().max(26)}),
  z.strictObject({op:z.literal('export'),source:z.string(),locale,category,initial}),
  request.extend({op:z.literal('import')}),
  z.strictObject({op:z.literal('retry'),id}),
  z.strictObject({op:z.literal('jobs')}),
  z.strictObject({op:z.literal('bundles')}),
  z.strictObject({op:z.literal('approveAdditions'),id,revision:z.int().nonnegative(),confirm:z.literal(true)}),
  z.strictObject({op:z.literal('changes'),id,bundle:z.boolean().optional(),kind:z.enum(['all',...kinds]),page}),
  z.strictObject({op:z.literal('review'),ids:z.array(id).min(1).max(250),decision:z.enum(['approve','reject','keep'])}),
  z.strictObject({op:z.literal('reports'),locale,category:category.optional(),page}),
  z.strictObject({op:z.literal('resolve'),id}),
  z.strictObject({op:z.literal('test'),locale,category,initial,guess:z.string().max(192),spelling:z.enum(spelling),draft:z.boolean()}),
  z.strictObject({op:z.literal('releases')}),
  z.strictObject({op:z.literal('publish'),summary:z.string().trim().min(1).max(512)}),
  z.strictObject({op:z.literal('rollback'),id})
]);

const history=(where='')=>`SELECT id,at,actor,dry,checkpoint,total,status,report,error,bundle,part,
  (SELECT status FROM bundles WHERE id=bundle) AS parent FROM imports ${where} ORDER BY id DESC`;
const diff=`SELECT l.id,l.label,s.label AS previous,l.priority,l.enabled,l.entity FROM labels l
  LEFT JOIN snapshots s ON s.id=l.id AND s.release=(SELECT active FROM state)
  WHERE s.id IS NULL OR l.label<>s.label OR l.entity<>s.entity OR l.priority<>s.priority OR
  l.enabled<>s.enabled OR l.source<>s.source OR l.override<>s.override`;

export class RushStudio {
  store:Dictionary;
  path:string;
  client=new URL('./studio/',import.meta.url);
  private job?:Promise<void>;
  private readers=new Set<Promise<void>>();
  constructor(path:string) {
    this.path=path;
    this.store=new Dictionary(path);
  }
  close() {
    if(this.job||this.readers.size) void Promise.all([this.job,...this.readers]).then(()=>this.store.close());
    else this.store.close();
  }
  private start(id:number) {
    const d=this.store;
    this.job=runWorker(this.path,id).then(()=>{},error=>{
      d.run("UPDATE imports SET status='failed',error='worker' WHERE id=? AND status IN ('queued','running')",id);
      console.error('Dictionary import failed',id,error.name);
    }).finally(()=>{this.job=undefined;});
    return {id};
  }
  private background(actor:string,input:z.infer<typeof commands>) {
    const release=input.op==='publish'||input.op==='rollback';
    const writing=release||input.op==='approveAdditions';
    if(writing?this.job:this.readers.size) throw Error('busy');
    if(release) this.store.pauseReports();
    const result=new Promise<unknown>((resolve,reject)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:{studio:this.path,input,actor},execArgv:[]});
      worker.once('message',({result,index})=>{
        try {
          if(release) this.store.active=this.store.attach(index,result);
          resolve(result);
        } catch(error) {reject(error);}
      });
      worker.once('error',reject);
      worker.once('exit',code=>{if(code) reject(Error('worker '+code));});
    }).finally(()=>{
      if(writing) this.job=undefined;
      else this.readers.delete(done);
      if(release) this.store.flushReports();
    });
    // Keep the store open until the request settles. The caller receives any failure.
    const done=Promise.allSettled([result]).then(()=>{});
    if(writing) this.job=done;
    else this.readers.add(done);
    return result;
  }
  execute(actor:string,data:unknown):unknown {
    const input=commands.parse(data),d=this.store;
    if(isMainThread && this.path!==':memory:' && d.db.prepare('SELECT 1 FROM bundles LIMIT 1').get()) {
      if(['approveAdditions','publish','rollback','validate','export','records','releases','bundles','changes'].includes(input.op)
        || input.op==='overview'
        || (input.op==='test' && input.draft)) return this.background(actor,input);
      if(this.job && ['review','edit','rule','resolve'].includes(input.op)) throw Error('busy');
    }
    switch(input.op) {
      case 'bundles':return d.all("SELECT id FROM bundles WHERE status<>'superseded' ORDER BY id DESC").map(r=>{
        const bundle=bundleSummary(d,Number(r.id));
        const counts=d.all(`SELECT kind,count(*) AS n FROM changes WHERE decision IS NULL AND
          run IN (SELECT id FROM imports WHERE bundle=?) GROUP BY kind`,r.id);
        return {...bundle,pending:Object.fromEntries(counts.map(c=>[c.kind,c.n]))};
      });
      case 'approveAdditions':return d.approveAdditions(actor,input.id,input.revision);
      case 'settings':return {rules:d.rules()};
      case 'overview': {
        const rules=d.rules(),live=d.rules(d.version);
        return {active:d.version,coverage:d.coverage(),rules,
          pending:Number(d.one('SELECT count(*) AS n FROM ('+diff+')').n)+
            rules.filter((r,i)=>r.enabled!==live[i].enabled||r.excluded!==live[i].excluded).length,
          review:d.one("SELECT count(*) AS n FROM changes JOIN imports ON imports.id=run WHERE status='staged' AND decision IS NULL").n,
          latest:d.all(history()+' LIMIT 1')[0]};
      }
      case 'validate':return d.coverage(d.validate(),0);
      case 'records': {
        const status={all:'1',enabled:'enabled',disabled:'NOT enabled',aliases:'alias',overrides:'override',primary:'NOT alias'};
        return d.all(`SELECT l.*,s.manifest FROM labels l JOIN sources s ON l.source=s.id
          WHERE locale=? AND category LIKE ? AND initial LIKE ? AND (?='' OR s.source=?)
          AND (instr(label,?) OR instr(normalized,?)) AND ${status[input.status]}
          ORDER BY normalized,l.id LIMIT 51 OFFSET ?`,input.locale,input.category??'%',input.initial||'%',
          input.source,input.source,input.search,normalize(input.search),50*input.page);
      }
      case 'edit':return d.edit(actor,input.id,input.label,input.priority,input.enabled,input.entity);
      case 'rule':return d.rule(actor,input);
      case 'export':return d.export(input.source,input.locale,input.category,input.initial);
      case 'import': {
        if(this.job) throw Error('busy');
        const {op,...args}=input;
        return this.start(enqueue(d,actor,args));
      }
      case 'retry': {
        if(this.job) throw Error('busy');
        const r=d.one("SELECT revision FROM imports WHERE id=? AND bundle IS NULL AND status IN ('queued','failed','running')",input.id);
        if(r.revision!==d.one('SELECT revision FROM state').revision) throw Error('stale');
        d.audit(actor,'retry',{id:input.id});
        return this.start(input.id);
      }
      case 'jobs':return d.all(history(`WHERE bundle IS NOT NULL OR id IN (SELECT id FROM imports ORDER BY id DESC LIMIT 50)
        OR (status='staged' AND EXISTS (SELECT 1 FROM changes WHERE run=imports.id AND decision IS NULL))`));
      case 'changes': {
        const scope=input.bundle?'c.run IN (SELECT id FROM imports WHERE bundle=?)':'c.run=?';
        const kind=input.kind==='all'?'':' AND kind=?';
        return d.all(`SELECT c.*,i.status,s.manifest FROM changes c JOIN imports i ON c.run=i.id
          JOIN sources s ON s.id=i.source WHERE ${scope}${kind} AND decision IS NULL ORDER BY c.id LIMIT 51 OFFSET ?`,
          input.id,...(input.kind==='all'?[]:[input.kind]),50*input.page);
      }
      case 'review':return d.review(actor,input.ids,input.decision);
      case 'reports':return d.all(`SELECT rowid AS id,* FROM rejected WHERE locale=? AND category LIKE ? AND resolved=0
        ORDER BY count DESC,last DESC LIMIT 51 OFFSET ?`,input.locale,input.category??'%',50*input.page);
      case 'resolve':return d.change(actor,'resolve',{id:input.id},()=>d.run('UPDATE rejected SET resolved=1 WHERE rowid=?',input.id));
      case 'test': {
        const key=normalize(input.guess),letter=input.initial||key[0]?.toUpperCase();
        const prompt=(input.draft?d.index():d.active)[input.locale].find(p=>p.category===input.category&&p.letter===letter);
        return prompt?match(prompt,input.guess,input.spelling):{key,letter,decision:'unplayable'};
      }
      case 'releases':return {active:d.version,changes:d.all(diff+' LIMIT 100'),rules:d.rules(),live:d.rules(d.version),
        history:d.all('SELECT id,at,actor,summary FROM releases ORDER BY id DESC'),audit:d.all('SELECT * FROM audit ORDER BY id DESC LIMIT 50')};
      case 'publish':return d.publish(actor,input.summary);
      case 'rollback':return d.rollback(actor,input.id);
    }
  }
}

if(!isMainThread && workerData?.studio) {
  const {studio:path,actor,input}=workerData;
  const studio=new RushStudio(path);
  try {
    if(input.op==='approveAdditions') studio.store.db.exec('PRAGMA cache_size=-16384');
    const result=studio.execute(actor,input);
    const index=['publish','rollback'].includes(input.op)?studio.store.active:undefined;
    // SQLite statements remain local to each connection.
    if(index) for(const prompt of index.pl) delete prompt.extended;
    parentPort!.postMessage({result,index});
  } finally {studio.close();}
}
