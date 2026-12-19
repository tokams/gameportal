import {createHash} from 'node:crypto';
import {z} from 'zod';
import {categories,locales,legacyExclusions,type Category} from './categories.ts';
import {validLabel,normalize,type Index} from './bank.ts';
import {country,city} from './places.ts';
import {animal,fruit,vegetable,profession,name} from './words.ts';
import type {Locale} from '../../../server/module.ts';

export const maxBytes=4*1024*1024;
export const sha=(data:string)=>createHash('sha256').update(data).digest('hex');
const id=z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9._:-]{0,127}$/);
const url=z.url({protocol:/^https?$/}).max(1024);
const detail=z.string().trim().min(1).max(1024);
export const metadata=z.strictObject({
  source_id:id,provider:detail,source_url:url.or(z.literal('legacy:repository')),version:detail,
  retrieved_at:z.iso.datetime({offset:true}),license:detail,attribution:detail,
  filters:z.union([detail,z.record(z.string(),z.unknown()),z.array(detail)]),
  sha256:z.string().regex(/^[a-f0-9]{64}$/)
});
export type Manifest=z.infer<typeof metadata>;
const label=z.strictObject({
  source_id:id,record_id:id,category:z.enum(categories),locale:z.enum(locales),
  label:z.string().regex(validLabel),alias_of:id.or(z.literal('')),evidence_url:url.or(z.literal('legacy:repository'))
});
export const polishSource='gameportal-pl-ai';
export type Attribution={
  digest:string;version:string;tier:'core'|'extended';display_source:string;ai_only_key:boolean;ai_grouping:boolean;
  normalized_key:string;server_key:string;recommended:boolean;priority:number;
  qid?:string;wikidata:string[][];legacy:string[];suggestions:string[][];
};
export type Row=z.infer<typeof label> & {attribution?:Attribution};
export type Package={manifest:Manifest;rows:Row[]};
export interface Adapter {read():Package}
export const header='source_id,record_id,category,locale,label,alias_of,evidence_url';
export function encode(rows:Row[]) {
  const quote=(s:string)=>/[,"]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  const extended=!!rows[0]?.attribution;
  return header+(extended?',attribution':'')+'\n'+rows.map(r=>{
    const cells=[r.source_id,r.record_id,r.category,r.locale,r.label,r.alias_of,r.evidence_url];
    if(extended) cells.push(JSON.stringify(r.attribution));
    return cells.map(quote).join(',');
  }).join('\n')+'\n';
}
export function identity(r:Pick<Row,'source_id'|'category'|'locale'|'record_id'>,record=r.record_id) {
  return [r.source_id,r.locale,r.category,record].join('/');
}
export const origin='legacy:repository';
const lists={country,city,animal,fruit,vegetable,profession,name};
export function* legacyRows() {
  for(const category of Object.keys(lists) as (keyof typeof lists)[]) for(const locale of locales) {
    for(const text of lists[category][locale]) yield {source_id:'legacy',record_id:sha(text),category,
      locale,label:text,alias_of:'',evidence_url:origin};
  }
}
export const legacy:Adapter={read(){
  const rows=[...legacyRows()];
  return {rows,manifest:{source_id:'legacy',provider:'Gameportal',source_url:origin,version:'4de1f0d',
    retrieved_at:'2026-12-19T00:00:00Z',license:'legacy-unknown',attribution:'places.ts + words.ts',
    filters:{scope:'repository'},sha256:sha(encode(rows))}};
}};
export const selection=z.strictObject({
  categories:z.array(z.enum(categories)).min(1).optional(),locales:z.array(z.enum(locales)).min(1).optional()
});
export function selected(r:{category:Category;locale:Locale},scope:z.infer<typeof selection>) {
  return (!scope.categories||scope.categories.includes(r.category)) && (!scope.locales||scope.locales.includes(r.locale));
}
export const fileInput=z.strictObject({csv:z.string().max(maxBytes),manifest:metadata});
export type FileInput=z.infer<typeof fileInput>;
export function sameSource(a:Manifest,b:Manifest) {
  return a.source_id===b.source_id && a.provider===b.provider && a.source_url===b.source_url &&
    a.version===b.version && a.license===b.license && a.attribution===b.attribution;
}
export function unresolved(m:Manifest) {
  return m.source_id!=='legacy' && [m.license,m.attribution].some(v=>/unknown|unresolved|pending|^n\/?a$|^tbd$/i.test(v));
}

// One physical line per label. Quoting permits commas and doubled quotes, never embedded line breaks.
export function fields(line:string,columns:number) {
  const result:string[]=[];
  const token=/(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/y;
  do {
    const parts=token.exec(line);
    if(!parts) throw Error('CSV');
    result.push(parts[1]?.replaceAll('""','"')??parts[2]);
    if(!parts[3]) break;
  } while(result.length<=columns);
  if(result.length!==columns||line.includes('\r')) throw Error('columns');
  return result;
}
export function csvAdapter(input:FileInput):Adapter {
  return {read:()=>readPackage(input)};
}
const offlineLabel=label.extend({evidence_url:url.or(z.literal(''))});
// The import worker separately authenticates exported attribution against verified local evidence.
export function readPackage(input:FileInput,verifiedPart=false):Package {
    const {csv,manifest:m}=fileInput.parse(input);
    if(Buffer.byteLength(csv)>maxBytes || Buffer.byteLength(JSON.stringify(m))>65536) throw Error('size');
    if(sha(csv)!==m.sha256) throw Error('checksum');
    const lines=csv.replace(/^\uFEFF/,'').split(/\r?\n/);
    if(lines.at(-1)==='') lines.pop();
    const columns=lines.shift();
    const attributed=m.source_id===polishSource && !verifiedPart && columns===header+',attribution';
    if((columns!==header && !attributed) || !lines.length) throw Error('header');
    const offline=attributed || (verifiedPart && m.source_id===polishSource);
    const names=header.split(',');
    const originals=m.source_id==='legacy'?new Set(Array.from(legacyRows(),r=>identity(r))):undefined;
    if(!!originals!==(m.source_url===origin)) throw Error('source');
    const rows=new Map<string,Row>();
    for(const [i,line] of lines.entries()) {
      let row:Row;
      try {
        const cells=fields(line,attributed?8:7);
        row=(offline?offlineLabel:label).parse(Object.fromEntries(names.map((name,i)=>[name,cells[i]])));
        if(attributed) {
          const evidence=JSON.parse(cells[7]);
          if(typeof evidence?.digest!=='string'||typeof evidence?.version!=='string'||
            !['core','extended'].includes(evidence.tier)||evidence.server_key!==normalize(row.label)) throw Error('evidence');
          row.attribution=evidence;
        }
      }
      catch {throw Error('row '+(i+2));}
      if(row.source_id!==m.source_id || !!originals!==(row.evidence_url===origin) ||
        (originals && (!originals.has(identity(row)) || sha(row.label)!==row.record_id || row.alias_of)))
        throw Error('source '+(i+2));
      if(rows.has(identity(row))) throw Error('duplicate '+(i+2));
      rows.set(identity(row),row);
    }
    for(const [i,row] of [...rows.values()].entries()) {
      if(row.alias_of && rows.get(identity(row,row.alias_of))?.alias_of!=='') throw Error('alias '+(i+2));
    }
    return {manifest:m,rows:[...rows.values()]};
}

export function compareLegacy(rows:Row[],index:Index) {
  const old=new Map<string,Set<string>>();
  const initial=(r:Row)=>r.label[0].toLocaleUpperCase(r.locale);
  const bucket=(r:Row)=>r.locale+'/'+r.category+'/'+initial(r);
  for(const r of rows) {
    const key=bucket(r);
    if(!old.has(key)) old.set(key,new Set());
    old.get(key)!.add(normalize(r.label));
  }
  const report={labels:rows.length,previouslyPlayable:0,retained:0,foldedInitial:0,newlyPlayable:0};
  for(const r of rows) {
    const letter=initial(r),normalized=normalize(r.label),folded=normalized[0].toUpperCase();
    const alphabet=r.locale==='en'?'ABCDEFGHIJKLMNOPQRSTUVWXYZ':'AĄBCĆDEĘFGHIJKLŁMNŃOÓPRSŚTUWYZŹŻ';
    const previously=alphabet.includes(letter)&&!legacyExclusions[r.locale][r.category]?.includes(letter)&&old.get(bucket(r))!.size>=3;
    const accepted=index[r.locale].some(p=>p.category===r.category && p.letter===folded && p.exact.has(normalized));
    if(letter!==folded) report.foldedInitial++;
    if(previously) {report.previouslyPlayable++;if(accepted) report.retained++;}
    else if(accepted) report.newlyPlayable++;
  }
  return report;
}
