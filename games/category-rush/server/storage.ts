import {DatabaseSync,type SQLInputValue} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {defaultRules} from './categories.ts';
import {normalize} from './bank.ts';
import {identity,type Row,type Manifest} from './sources.ts';

// A review must compare the same label, evidence and local decisions the operator saw.
export const reviewBase="json_object('source',source,'evidence',json(evidence),'display',label,'enabled',enabled,'priority',priority,'primary',entity,'override',override)";

const schema=`
CREATE TABLE categories(locale TEXT, category TEXT, enabled INTEGER, excluded TEXT, PRIMARY KEY(locale,category));
CREATE TABLE sources(id INTEGER PRIMARY KEY, source TEXT, manifest TEXT UNIQUE);
CREATE TABLE entities(id TEXT PRIMARY KEY);
CREATE TABLE labels(
 id TEXT PRIMARY KEY, entity TEXT NOT NULL REFERENCES entities, source INTEGER NOT NULL REFERENCES sources,
 category TEXT, locale TEXT, label TEXT, normalized TEXT, initial TEXT, alias INTEGER,
 enabled INTEGER, priority INTEGER, override INTEGER, evidence TEXT NOT NULL
);
CREATE INDEX lookup ON labels(category,locale,initial,normalized);
CREATE TABLE releases(id INTEGER PRIMARY KEY, at TEXT DEFAULT CURRENT_TIMESTAMP, actor TEXT, summary TEXT, rules TEXT);
CREATE TABLE snapshots AS SELECT 0 AS release,* FROM labels WHERE 0;
CREATE UNIQUE INDEX frozen ON snapshots(release,id);
CREATE TABLE state(active INTEGER REFERENCES releases, revision INTEGER);
INSERT INTO state VALUES(NULL,0);
CREATE TABLE audit(id INTEGER PRIMARY KEY, at TEXT DEFAULT CURRENT_TIMESTAMP, actor TEXT, action TEXT, details TEXT);
CREATE TABLE imports(id INTEGER PRIMARY KEY, at TEXT DEFAULT CURRENT_TIMESTAMP, actor TEXT, input TEXT, dry INTEGER,
 revision INTEGER, status TEXT, checkpoint INTEGER DEFAULT 0, total INTEGER, report TEXT, error TEXT, source INTEGER REFERENCES sources);
CREATE TABLE changes(id INTEGER PRIMARY KEY, run INTEGER REFERENCES imports, target TEXT, kind TEXT, before TEXT, proposal TEXT,
 decision TEXT, UNIQUE(run,target));
CREATE INDEX pending ON changes(run,decision);
CREATE TABLE rejected(locale TEXT,category TEXT,initial TEXT,normalized TEXT,count INTEGER,last TEXT,resolved INTEGER,
 PRIMARY KEY(locale,category,initial,normalized));
PRAGMA user_version=1;`;

const bundles=`
CREATE TABLE bundles(id INTEGER PRIMARY KEY, digest TEXT, version TEXT, actor TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP,
 dry INTEGER, revision INTEGER, status TEXT, error TEXT, remaining INTEGER, approved INTEGER DEFAULT 0, attempt INTEGER DEFAULT 0);
CREATE UNIQUE INDEX bundle_digest ON bundles(digest,dry) WHERE status<>'superseded';
ALTER TABLE imports ADD COLUMN bundle INTEGER REFERENCES bundles;
ALTER TABLE imports ADD COLUMN part INTEGER;
CREATE UNIQUE INDEX bundle_part ON imports(bundle,part);
ALTER TABLE changes ADD COLUMN conflicts TEXT;
CREATE INDEX review_queue ON changes(run,kind,decision,id);
ALTER TABLE labels ADD COLUMN extended INTEGER NOT NULL DEFAULT 0;
ALTER TABLE snapshots ADD COLUMN extended INTEGER NOT NULL DEFAULT 0;
CREATE INDEX frozen_lookup ON snapshots(release,locale,category,initial,normalized) WHERE enabled;
CREATE INDEX frozen_extended ON snapshots(release) WHERE extended=1 AND enabled;
CREATE INDEX frozen_aliases ON snapshots(release,entity) WHERE enabled AND alias;
CREATE INDEX draft_aliases ON labels(entity) WHERE enabled AND alias;
CREATE INDEX draft_core ON labels(id) WHERE extended=0 AND enabled;
CREATE INDEX frozen_core ON snapshots(release,id) WHERE extended=0 AND enabled;
PRAGMA user_version=2;`;

export class Storage {
  db:DatabaseSync;
  constructor(path:string) {
    if(path!==':memory:') mkdirSync(dirname(path),{recursive:true});
    this.db=new DatabaseSync(path);
    this.db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA cache_size=-1024; PRAGMA foreign_keys=ON');
    const version=this.one('PRAGMA user_version').user_version;
    if(version===0) this.transaction(()=>{
      this.db.exec(schema);
      for(const r of defaultRules()) this.run('INSERT INTO categories VALUES(?,?,?,?)',r.locale,r.category,+r.enabled,r.excluded);
    });
    else if(version!==1 && version!==2) throw Error('Unsupported dictionary schema');
    if(version!==2) this.transaction(()=>this.db.exec(bundles));
  }
  transaction<T>(fn:()=>T,mode:'IMMEDIATE'|'DEFERRED'='IMMEDIATE') {
    this.db.exec('BEGIN '+mode);
    try {
      const result=fn();
      this.db.exec('COMMIT');
      return result;
    } catch(error) {this.db.exec('ROLLBACK');throw error;}
  }
  run(sql:string,...params:SQLInputValue[]) {return Number(this.db.prepare(sql).run(...params).lastInsertRowid);}
  one(sql:string,...params:SQLInputValue[]) {
    const row=this.db.prepare(sql).get(...params);
    if(!row) throw Error('missing');
    return row;
  }
  all(sql:string,...params:SQLInputValue[]) {return this.db.prepare(sql).all(...params);}
  audit(actor:string,action:string,details:unknown) {
    this.run('INSERT INTO audit(actor,action,details) VALUES(?,?,?)',actor,action,JSON.stringify(details));
  }
  source(m:Manifest) {
    const json=JSON.stringify(m);
    this.run('INSERT INTO sources(source,manifest) VALUES(?,?) ON CONFLICT DO NOTHING',m.source_id,json);
    return Number(this.one('SELECT id FROM sources WHERE manifest=?',json).id);
  }
  writer() {
    const entity=this.db.prepare('INSERT INTO entities VALUES(?) ON CONFLICT DO NOTHING');
    const put=this.db.prepare(`INSERT INTO labels VALUES(?,?,?,?,?,?,?,?,?,1,?,0,?,?)
      ON CONFLICT(id) DO UPDATE SET entity=excluded.entity,source=excluded.source,label=excluded.label,
      normalized=excluded.normalized,initial=excluded.initial,alias=excluded.alias,enabled=1,override=0,evidence=excluded.evidence,extended=excluded.extended`);
    return (r:Row,source:number,priority=0)=>{
      const id=identity(r),parent=r.alias_of?identity(r,r.alias_of):id,key=normalize(r.label);
      entity.run(parent);
      put.run(id,parent,source,r.category,r.locale,r.label,key,key[0].toUpperCase(),+!!r.alias_of,priority,JSON.stringify(r),+(r.attribution?.tier==='extended'));
    };
  }
  close(){this.db.close();}
}
