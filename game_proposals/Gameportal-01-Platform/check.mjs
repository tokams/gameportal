import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const vars=s=>[...s.matchAll(/\{(\w+)(?=[,}])/g)].map(m=>m[1]).sort();
const files=readdirSync(new URL('locales/',import.meta.url));
for(const scope of new Set(files.map(f=>f.split('.')[0]))){
 const [en,pl]=['en','pl'].map(l=>read('locales/'+scope+'.'+l+'.json'));
 assert.deepEqual(Object.keys(en).sort(),Object.keys(pl).sort());
 for(const k of Object.keys(en)){assert(en[k].trim()&&pl[k].trim());assert.deepEqual(vars(en[k]),vars(pl[k]),k)}
 console.log(scope,Object.keys(en).length)
}
const plural=new Intl.PluralRules('pl');
assert.deepEqual([1,2,5,12,22].map(n=>plural.select(n)),['one','few','many','many','few']);
