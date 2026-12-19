import type {Locale} from '../../../server/module.ts';
import {buildIndex,normalize,validLabel,type Index,type Label,type Prompt} from './bank.ts';
import {alphabet,type Rule} from './categories.ts';
import {compareLegacy,encode,legacy,sameSource,sha,type Manifest,type Row} from './sources.ts';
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
    if(this.db.prepare(`SELECT 1 FROM ${table} a LEFT JOIN ${table} b ON a.entity=b.id AND b.alias=0 AND b.enabled ${join}
      WHERE a.enabled AND b.id IS NULL ${filter} LIMIT 1`).get(...(version?[version]:[]))) throw Error('label');
    const rows=this.db.prepare(`SELECT a.category,a.locale,a.label,a.priority,b.label AS canonical
      FROM ${table} a LEFT JOIN ${table} b ON a.entity=b.id AND b.alias=0 AND b.enabled ${join}
      WHERE a.enabled ${filter} ORDER BY a.id`).iterate(...(version?[version]:[]));
    return buildIndex(rows as unknown as Iterable<Label>,this.rules(version));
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
    if(this.db.prepare(`SELECT 1 FROM changes WHERE decision IS NULL AND run IN
      (SELECT run FROM changes WHERE decision='approve') LIMIT 1`).get()) throw Error('incomplete');
    return this.index();
  }
  publish(actor:string,summary:string) {
    this.active=this.transaction(()=>{
      const candidate=this.validate();
      this.snapshot(actor,summary);
      return candidate;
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
  review(actor:string,ids:number[],decision:'approve'|'reject'|'keep') {
    this.change(actor,decision,{ids},()=>{
      const write=this.writer();
      for(const id of ids) {
        const c=this.one(`SELECT c.*,i.source,i.report FROM changes c JOIN imports i ON i.id=c.run
          WHERE c.id=? AND i.status='staged' AND c.decision IS NULL`,id);
        if(decision==='approve') {
          if(JSON.parse(String(c.report)).terms) throw Error('terms');
          const previous=this.db.prepare(`SELECT ${reviewBase} AS snapshot FROM labels WHERE id=?`).get(c.target);
          if((previous?.snapshot??null)!==c.before) throw Error('stale');
          if(c.proposal) write(JSON.parse(String(c.proposal)),Number(c.source));
          else this.run('UPDATE labels SET enabled=0,override=1 WHERE id=?',c.target);
        } else if(decision==='keep') {
          this.one('SELECT id FROM labels WHERE id=?',c.target);
          this.run('UPDATE labels SET override=1 WHERE id=?',c.target);
        }
        this.run('UPDATE changes SET decision=? WHERE id=?',decision,id);
      }
    });
  }
  export(source:string,locale:Locale,category:string,initial:string) {
    const rows=this.all(`SELECT a.evidence,s.manifest FROM snapshots a JOIN sources s ON a.source=s.id
      WHERE release=? AND enabled AND s.source=? AND locale=? AND category=? AND
      (initial LIKE ? OR a.id IN (SELECT entity FROM snapshots WHERE release=? AND enabled AND initial LIKE ?))
      ORDER BY alias,a.id`,this.version,source,locale,category,initial||'%',this.version,initial||'%');
    if(!rows.length) throw Error('empty');
    const manifest:Manifest=JSON.parse(String(rows[0].manifest));
    const labels:Row[]=rows.map(r=>{
      const m:Manifest=JSON.parse(String(r.manifest));
      if(!sameSource(m,manifest))
        throw Error('versions');
      return JSON.parse(String(r.evidence));
    });
    const csv=encode(labels);
    return {csv,manifest:{...manifest,filters:{scope:'subset',locale,category,initial,original:manifest.filters},sha256:sha(csv)}};
  }
  private recent=new Map<string,number>();
  reject(prompt:Prompt,key:string) {
    if(!validLabel.test(key)||/^(.)\1{3,}$/u.test(key)) return;
    const {locale,category,letter}=prompt,now=Date.now(),id=[locale,category,letter,key].join('/');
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
