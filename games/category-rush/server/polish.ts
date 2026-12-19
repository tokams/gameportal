import {readFileSync,realpathSync,statSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {normalize} from './bank.ts';
import {categories,type Category} from './categories.ts';
import {fields,maxBytes,metadata,polishSource,readPackage,sha,unresolved,type Adapter,type Attribution,type Row} from './sources.ts';
import type {Storage} from './storage.ts';

// Approval is specific to these bytes (including the mixed terms, mappings and part manifests).
// A new release requires independent source review and a new inventory pin.
export const inventoryHash='3baf61439bd1e4f5da85339fe7da1d77cd3ff96eca25d8789773fb53df073067';
export const polishVersion='2026.12.19-pl.1-full';
type Part={batch:number;category:Category;lane:string;csv:string;manifest:string;sha256:string;
  bytes:number;rows:number;primaries:number;aliases:number};
export function inventory(folder:string) {
  const root=realpathSync(folder);
  const read=(name:string,limit:number)=>{
    const path=realpathSync(resolve(root,name));
    if(!path.startsWith(root+sep)) throw Error('path '+name);
    const stat=statSync(path);
    if(!stat.isFile()||stat.size>limit) throw Error('size '+name);
    const bytes=readFileSync(path);
    if(bytes.length!==stat.size) throw Error('size '+name);
    return new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(bytes);
  };
  const sums=read('SHA256SUMS.txt',65536);
  if(sha(sums)!==inventoryHash) throw Error('unverified inventory or terms');
  const hashes=new Map(sums.trimEnd().split(/\r?\n/).map(line=>[line.slice(66),line.slice(0,64)]));
  const checked=(name:string,limit:number)=>{
    const text=read(name,limit);
    if(sha(text)!==hashes.get(name)) throw Error('checksum '+name);
    return text;
  };
  const json=checked('bundle.json',65536);
  const plan=JSON.parse(json);
  const parts:Part[]=plan.batches;
  if(plan.format!==1||plan.source_id!==polishSource||plan.version!==polishVersion||plan.locale!=='pl'||
    parts.length!==49||new Set(parts.map(p=>p.category)).size!==categories.length) throw Error('inventory');
  return {digest:sha(json),parts,checked,original:plan.original_csv_sha256 as string};
}

export function preflight(store:Storage,folder:string) {
  const {digest,parts,checked,original}=inventory(folder);
  const csv=(path:string,header:string)=>{
    const lines=checked(path,48*1024*1024).trimEnd().split(/\r?\n/);
    if(lines.shift()!==header) throw Error('header '+path);
    return lines;
  };
  const prompts=new Map<string,string[]>();
  for(const line of csv('audit/prompt-review.csv','category,initial,core_primaries,full_groups,recommended_by_dataset,allowed_by_default_rules,suggested_for_review,example_1,example_2,example_3')) {
    const [category,letter,,,recommend,,, ...examples]=fields(line,10);
    if(recommend==='1') prompts.set(category+'/'+letter,examples);
  }
  const collections=new Set(csv('sources/collections.csv','collection,category,source_url,created_utc,finished_utc,roots,filters,pl_primary,pl_alias,pl_bytes,pl_sha256')
    .map(line=>fields(line,11).slice(0,2).join('/')));
  // Join in the worker's temporary SQLite schema. Nothing from the directory is
  // reopened after verification, and the worker holds at most one decoded part.
  const db=store.db;
  db.exec(`PRAGMA temp_store=FILE; PRAGMA temp.cache_size=-32768;
    CREATE TEMP TABLE provenance(id TEXT PRIMARY KEY, data TEXT) WITHOUT ROWID;
    CREATE TEMP TABLE mapping(id TEXT, data TEXT);
    CREATE TEMP TABLE verified(part INTEGER, id TEXT UNIQUE, category TEXT, normalized TEXT, data TEXT, UNIQUE(category,normalized));`);
  // A deferred transaction only touches TEMP. Avoid syncing a temp B-tree
  // for every mapping, without holding a write lock on the draft.
  return store.transaction(()=>{
    const insert=db.prepare('INSERT INTO provenance VALUES(?,?)');
    for(const line of csv('sources/provenance.csv','record_id,category,tier,display_source,ai_only_key,ai_grouping,normalized_key,initial,canonical_record_id'))
      insert.run(line.slice(0,line.indexOf(',')),line);
    const map=db.prepare('INSERT INTO mapping VALUES(?,?)');
    for(const line of csv('sources/wikidata.csv','record_id,category,collection,source_record_id,qid,label,source_alias_of,match'))
      map.run(line.slice(0,line.indexOf(',')),line);
    db.exec('CREATE INDEX temp.mapped ON mapping(id)');
    const originals=new Map<string,string[]>(),suggestions=new Map<string,string[][]>();
    for(const line of csv('sources/legacy.csv','category,label,record_id')) {
      const [,label,id]=fields(line,3);
      if(!originals.has(id)) originals.set(id,[]);
      originals.get(id)!.push(label);
    }
    for(const line of csv('sources/ai_selections.csv','category,suggested_label,suggested_canonical,record_id,spelling_origin')) {
      const [,label,canonical,id,origin]=fields(line,5);
      if(!suggestions.has(id)) suggestions.set(id,[]);
      suggestions.get(id)!.push([label,canonical,origin]);
    }
    const find=db.prepare('SELECT data FROM provenance WHERE id=?');
    const links=db.prepare('SELECT data FROM mapping WHERE id=? ORDER BY rowid');
    const save=db.prepare('INSERT INTO verified VALUES(?,?,?,?,?)');
    let total=0,aliases=0;
    const adapters=parts.map((p,i)=>{
      const manifest=metadata.parse(JSON.parse(checked(p.manifest,65536)));
      const filters=manifest.filters;
      if(p.batch!==i+1||manifest.source_id!==polishSource||manifest.version!==polishVersion||unresolved(manifest)||
        typeof filters!=='object'||!('scope' in filters)||filters.scope!=='subset'||filters.category!==p.category||
        filters.batch!==p.batch||filters.locale!=='pl'||filters.lane!==p.lane||filters.original_sha256!==original||
        manifest.sha256!==p.sha256) throw Error('manifest '+p.batch);
      const input=checked(p.csv,maxBytes);
      if(Buffer.byteLength(input)!==p.bytes) throw Error('size '+p.batch);
      const {rows}=readPackage({csv:input,manifest},p.lane==='adapter');
      const primaries=new Set<string>();
      for(const row of rows) {
        const {record_id:id,label,alias_of,category}=row;
        const key=normalize(label),letter=key[0].toUpperCase();
        const [,cat,tier,display_source,only,group,normalized_key,,parent]=fields(String(find.get(id)?.data),9);
        if(category!==p.category||cat!==category||row.locale!=='pl'||(tier!=='core'&&tier!=='extended')||
          id!==category+'-'+sha(['pl',category,normalized_key].join('\0')).slice(0,20)||
          parent!==(alias_of||id)||(alias_of&&!primaries.has(parent))) throw Error('membership '+id);
        if(!alias_of) primaries.add(id);
        const exact=new Set<string>();
        const wikidata=links.all(id).map(({data})=>{
          const [,c,collection,record,qid,spelling,alias,match]=fields(String(data),8);
          if(c!==category||!collection.split('+').every(name=>collections.has(name+'/'+c))||!/^Q\d+$/.test(qid)) throw Error('mapping '+id);
          if(match==='exact'&&spelling.normalize('NFC').trim().replace(/\s+/gu,' ')===label) exact.add(qid);
          return [collection,record,qid,spelling,alias,match];
        });
        const legacy=originals.get(id)??[],ai=suggestions.get(id)??[];
        if((row.evidence_url&&!exact.has(row.evidence_url.split('/').at(-1)!))||
          (display_source==='wikidata'&&!exact.size)||(display_source==='legacy'&&!legacy.length)||
          (display_source==='ai_assisted'&&!ai.length)) throw Error('evidence '+id);
        const examples=prompts.get(category+'/'+letter),rank=examples?.indexOf(label)??-1;
        const attribution:Attribution={digest,version:polishVersion,tier,display_source,ai_only_key:only==='1',ai_grouping:group==='1',
          normalized_key,server_key:key,recommended:!!examples,priority:tier==='core'?15000+(rank<0?0:3-rank):0,
          qid:exact.size===1?[...exact][0]:undefined,wikidata,legacy,suggestions:ai};
        save.run(p.batch,id,category,key,JSON.stringify({...row,attribution}));
      }
      if(rows.length!==p.rows||primaries.size!==p.primaries||rows.length-primaries.size!==p.aliases) throw Error('count '+p.batch);
      total+=rows.length;
      aliases+=p.aliases;
      const adapter:Adapter={read:()=>({manifest,rows:store.all('SELECT data FROM verified WHERE part=? ORDER BY rowid',p.batch)
        .map(r=>JSON.parse(String(r.data)) as Row)})};
      return {part:p.batch,category:p.category,adapter};
    });
    if(total!==405530||aliases!==33977||store.one('SELECT count(*) AS n FROM provenance').n!==total) throw Error('inventory');
    db.exec('CREATE INDEX temp.by_part ON verified(part); DROP TABLE provenance; DROP TABLE mapping');
    return {digest,adapters,total,aliases};
  },'DEFERRED');
}
