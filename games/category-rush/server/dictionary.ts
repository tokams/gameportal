import type {Locale} from '../../../server/module.ts';
import {buildIndex,normalize,validLabel,type Index,type Label,type Prompt,type Candidate} from './bank.ts';
import {alphabet,type Rule} from './categories.ts';
import {compareLegacy,encode,legacy,sameSource,sha,maxBytes,type Manifest,type Row} from './sources.ts';
import {Storage,reviewBase} from './storage.ts';

export type DictionaryView={active:Index;reject:(prompt:Prompt,key:string)=>void};
export class Dictionary extends Storage implements DictionaryView {
  active!:Index;
  constructor(path:string,bootstrap=true) {
    super(path);
    if(this.version) this.active=this.index(this.version);
    else if(bootstrap) this.seed();
  }
  get version(){return Number(this.one('SELECT active FROM state').active);}
  rules(version=0):Rule[] {
    if(version) return JSON.parse(String(this.one('SELECT rules FROM releases WHERE id=?',version).rules));
    return this.all('SELECT * FROM categories').map(r=>({...r,enabled:!!r.enabled})) as Rule[];
  }
  index(version=0) {
    const table=version?'snapshots':'labels';
    const filter=version?' AND a.release=?':'';
    const join=version?' AND b.release=a.release':'';
    const params=version?[version]:[];
    if(this.db.prepare(`SELECT 1 FROM ${table} a LEFT JOIN ${table} b ON a.entity=b.id AND b.alias=0 AND b.enabled ${join}
      WHERE a.enabled AND a.alias AND b.id IS NULL ${filter} LIMIT 1`).get(...params)) throw Error('label');
    const rows=this.db.prepare(`SELECT a.category,a.locale,a.label,a.priority,b.label AS canonical,
        s.source AS origin,a.override AS manual,json_extract(a.evidence,'$.attribution.recommended') AS recommended,
        a.alias AND json_array_length(a.evidence,'$.attribution.legacy')>0 AND NOT a.override AS linked
      FROM ${table} a JOIN ${table} b ON a.entity=b.id AND b.alias=0 AND b.enabled ${join}
      JOIN sources s ON s.id=a.source
      WHERE a.enabled AND a.extended=0 ${filter} ORDER BY linked IS TRUE,a.id`).iterate(...params);
    const index=buildIndex(rows as unknown as Iterable<Label>,this.rules(version));
    return this.attach(index,version);
  }
  attach(index:Index,version:number) {
    const table=version?'snapshots':'labels';
    const filter=version?' AND a.release=?':'';
    const join=version?' AND b.release=a.release':'';
    const params=version?[version]:[];
    // Pin the lookup to this immutable snapshot, including after publication or rollback.
    const exact=this.db.prepare(`SELECT a.label,b.normalized AS canonical,b.label AS display FROM ${table} a
      JOIN ${table} b ON a.entity=b.id AND b.alias=0 AND b.enabled ${join}
      WHERE a.extended=1 AND a.enabled AND a.locale='pl' AND a.category=? AND a.initial=? AND a.normalized=? ${filter}
      ORDER BY a.alias,a.id LIMIT 1`);
    if(this.db.prepare(`SELECT 1 FROM ${table} a WHERE a.extended=1 AND a.enabled ${filter} LIMIT 1`).get(...params))
      for(const prompt of index.pl) prompt.extended=(key:string):Candidate|undefined=>{
        const row=exact.get(prompt.category,prompt.letter,key,...params);
        if(!row) return;
        const group=String(row.canonical);
        return {key,group,display:String(group[0]===key[0]?row.display:row.label)};
      };
    return index;
  }
  seed() {
    if(this.version) return this.version;
    const {manifest,rows}=legacy.read();
    const index=this.transaction(()=>{
      if(this.version) return this.index(this.version);
      const source=this.source(manifest),write=this.writer();
      let priority=rows.length;
      for(const row of rows) write(row,source,priority--);
      const candidate=this.index();
      const comparison=compareLegacy(rows,candidate);
      if(comparison.previouslyPlayable!==comparison.retained) throw Error('Missing playable legacy labels');
      this.audit('setup','migrate',comparison);
      this.snapshot('setup','legacy');
      return candidate;
    });
    this.active=index;
    return this.version;
  }
  private snapshot(actor:string,summary:string) {
    const id=this.run('INSERT INTO releases(actor,summary,rules) VALUES(?,?,?)',actor,summary,JSON.stringify(this.rules()));
    this.run('INSERT INTO snapshots SELECT ?,* FROM labels',id);
    this.run('UPDATE state SET active=?',id);
    this.audit(actor,'publish',{id,summary});
  }
  validate() {
    if(this.db.prepare(`SELECT 1 FROM bundles WHERE approved>0 AND status NOT IN ('complete','superseded')
      UNION ALL SELECT 1 FROM imports i WHERE bundle IS NULL AND status='staged'
      AND EXISTS (SELECT 1 FROM changes WHERE run=i.id AND decision='approve')
      AND EXISTS (SELECT 1 FROM changes WHERE run=i.id AND decision IS NULL) LIMIT 1`).get()) throw Error('incomplete');
    return this.index();
  }
  publish(actor:string,summary:string) {
    this.active=this.transaction(()=>{
      const candidate=this.validate();
      this.snapshot(actor,summary);
      return this.attach(candidate,this.version);
    });
    return this.version;
  }
  rollback(actor:string,id:number) {
    this.active=this.transaction(()=>{
      const candidate=this.index(id);
      this.audit(actor,'rollback',{from:this.version,to:id});
      this.run('UPDATE state SET active=?',id);
      return candidate;
    });
    return this.version;
  }
  change(actor:string,action:string,details:unknown,apply:()=>void) {
    this.transaction(()=>{
      apply();
      this.run('UPDATE state SET revision=revision+1');
      this.audit(actor,action,details);
    });
  }
  rule(actor:string,r:Rule) {
    if([...r.excluded].some(l=>!alphabet[r.locale].includes(l))) throw Error('initial');
    this.change(actor,'rule',r,()=>this.run('UPDATE categories SET enabled=?,excluded=? WHERE category=? AND locale=?',
      +r.enabled,r.excluded,r.category,r.locale));
  }
  edit(actor:string,id:string,label:string,priority:number,enabled:boolean,entity?:string) {
    if(!validLabel.test(label)) throw Error('label');
    const before=this.one('SELECT * FROM labels WHERE id=?',id);
    const key=normalize(label),parent=entity??String(before.entity);
    if(parent!==id) this.one('SELECT id FROM labels WHERE id=? AND alias=0 AND category=? AND locale=? AND source IN (SELECT id FROM sources WHERE source=?)',
      parent,before.category,before.locale,id.split('/')[0]);
    this.change(actor,'edit',{id,previous:before.label,label,priority,enabled,parent},()=>{
      if(parent===id) this.run('INSERT INTO entities VALUES(?) ON CONFLICT DO NOTHING',id);
      this.run(`UPDATE labels SET label=?,normalized=?,initial=?,priority=?,enabled=?,override=1,entity=?,alias=? WHERE id=?`,
        label,key,key[0].toUpperCase(),priority,+enabled,parent,+(parent!==id),id);
    });
  }
  review(actor:string,ids:number[],decision:'approve'|'reject'|'keep',expectedRevision?:number) {
    if(!ids.length||ids.length>250) throw Error('size');
    this.change(actor,decision,{ids},()=>{
      const write=this.writer();
      const change=this.db.prepare(`SELECT c.*,i.source,i.report,i.bundle,b.status,b.revision FROM changes c
        JOIN imports i ON i.id=c.run LEFT JOIN bundles b ON b.id=i.bundle
        WHERE c.id=? AND i.status='staged' AND c.decision IS NULL`);
      const before=this.db.prepare(`SELECT ${reviewBase} AS snapshot FROM labels WHERE id=?`);
      const decide=this.db.prepare('UPDATE changes SET decision=? WHERE id=?');
      const revision=this.one('SELECT revision FROM state').revision;
      if(expectedRevision!==undefined && revision!==expectedRevision) throw Error('stale');
      const parents=new Map<number,number>();
      for(const id of ids) {
        const c=change.get(id);
        if(!c) throw Error('missing');
        if(c.bundle) {
          if(c.status!=='staged') throw Error('incomplete');
          if(c.revision!==revision) throw Error('stale');
          const parent=Number(c.bundle);
          parents.set(parent,(parents.get(parent)??0)+1);
        }
        if(decision==='approve') {
          if(JSON.parse(String(c.report)).terms) throw Error('terms');
          if(c.kind==='protected') throw Error('protected');
          if((before.get(c.target)?.snapshot??null)!==c.before) throw Error('stale');
          if(c.proposal) {
            const row:Row=JSON.parse(String(c.proposal));
            write(row,Number(c.source),row.attribution?.priority);
          } else this.run('UPDATE labels SET enabled=0,override=1 WHERE id=?',c.target);
        } else if(decision==='keep' && !(c.bundle && !c.before)) {
          this.one('SELECT id FROM labels WHERE id=?',c.target);
          this.run('UPDATE labels SET override=1 WHERE id=?',c.target);
        }
        decide.run(decision,id);
      }
      for(const [parent,count] of parents) this.run(`UPDATE bundles SET remaining=remaining-?,revision=revision+1,
        approved=approved+?,status=CASE WHEN remaining=? THEN 'complete' ELSE status END WHERE id=?`,
        count,decision==='approve'?count:0,count,parent);
    });
  }
  approveAdditions(actor:string,bundle:number,revision:number) {
    const parent=this.one('SELECT status,revision FROM bundles WHERE id=?',bundle);
    if(parent.status!=='staged') throw Error('incomplete');
    if(parent.revision!==revision) throw Error('stale');
    const jobs=this.all("SELECT id FROM imports WHERE bundle=? ORDER BY part",bundle);
    const page=this.db.prepare("SELECT id FROM changes WHERE run=? AND kind='added' AND decision IS NULL ORDER BY id LIMIT 250");
    let approved=0;
    for(const job of jobs) for(;;) {
      const ids=page.all(job.id).map(c=>Number(c.id));
      if(!ids.length) break;
      this.review(actor,ids,'approve',revision);
      approved+=ids.length;
      revision++;
    }
    return {approved};
  }
  export(source:string,locale:Locale,category:string,initial:string) {
    const rows=this.db.prepare(`SELECT a.evidence,s.manifest FROM snapshots a JOIN sources s ON a.source=s.id
      WHERE release=? AND enabled AND s.source=? AND locale=? AND category=? AND
      (?='' OR initial=? OR a.id IN (SELECT entity FROM snapshots WHERE release=? AND enabled
        AND locale=? AND category=? AND initial=? AND alias))
      ORDER BY alias,a.id`).iterate(this.version,source,locale,category,initial,initial,this.version,locale,category,initial);
    const labels:Row[]=[];
    let manifest:Manifest|undefined,bytes=0;
    for(const row of rows) {
      const label:Row=JSON.parse(String(row.evidence));
      bytes+=Buffer.byteLength(encode([label]).split('\n')[1])+1;
      if(bytes>maxBytes) throw Error('size');
      const m:Manifest=JSON.parse(String(row.manifest));
      if(manifest&&!sameSource(m,manifest)) throw Error('versions');
      manifest??=m;
      labels.push(label);
    }
    if(!manifest) throw Error('empty');
    const csv=encode(labels);
    if(Buffer.byteLength(csv)>maxBytes) throw Error('size');
    return {csv,manifest:{...manifest,filters:{scope:'subset',locale,category,initial,original:manifest.filters},sha256:sha(csv)}};
  }
  private postponed?:Map<string,[Prompt,string]>;
  pauseReports() { this.postponed=new Map(); }
  flushReports() {
    const reports=this.postponed;
    this.postponed=undefined;
    if(reports) for(const [prompt,key] of reports.values()) this.reject(prompt,key);
  }
  private recent=new Map<string,number>();
  reject(prompt:Prompt,key:string) {
    if(!validLabel.test(key)||/^(.)\1{3,}$/u.test(key)) return;
    const {locale,category,letter}=prompt,now=Date.now(),id=[locale,category,letter,key].join('/');
    if(this.postponed) {
      if(this.postponed.size<64) this.postponed.set(id,[prompt,key]);
      return;
    }
    for(const [k,t] of this.recent) {if(now-t<1000) break;this.recent.delete(k);}
    if(this.recent.has(id)||this.recent.size>=64) return;
    this.recent.set(id,now);
    this.run(`INSERT INTO rejected VALUES(?,?,?,?,1,CURRENT_TIMESTAMP,0)
      ON CONFLICT DO UPDATE SET count=count+1,last=CURRENT_TIMESTAMP,resolved=0`,locale,category,letter,key);
  }
  coverage(index=this.active,version=this.version) {
    const table=version?'snapshots':'labels';
    const counts=this.all(`SELECT category,locale,count(DISTINCT CASE WHEN alias=0 THEN normalized END) AS answers,
      sum(alias) AS aliases FROM ${table} WHERE enabled ${version?'AND release=?':''} GROUP BY category,locale`,...(version?[version]:[]));
    const reports=this.all('SELECT category,locale,count(*) AS n FROM rejected WHERE resolved=0 GROUP BY category,locale');
    return this.rules(version).map(r=>{
      const same=(p:{category?:unknown;locale?:unknown})=>p.category===r.category && p.locale===r.locale;
      const count=counts.find(same),letters=index[r.locale].filter(same).map(p=>p.letter).join('');
      return {...r,answers:count?.answers??0,aliases:count?.aliases??0,letters,
        missing:[...alphabet[r.locale]].filter(l=>!letters.includes(l)).join(''),reports:reports.find(same)?.n??0};
    });
  }
}
