import {randomInt} from 'node:crypto';
import type {Locale} from '../../../server/module.ts';
import {alphabet,locales,type Category,type Rule} from './categories.ts';

export const spelling=['strict','normal','relaxed'] as const;
export type Spelling=typeof spelling[number];
const limits={strict:[0,0,0,0,0],normal:[0,1,2,3,4],relaxed:[0,1,3,4,5]};
export const validLabel=/^\p{L}[\p{L}\p{M}\p{N} .’‘'‐‑–—&()`„”´:?",!−「」~\/•·$…=+×∞→〜・®@;“°«»*#―≠♡★☆-]{0,95}$/u;
export function normalize(text:string) {
  return text.trim().replace(/\s+/gu,' ').replace(/[’‘]/gu,"'").replace(/[‐‑–—]/gu,'-')
    .toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l');
}
export type Label={category:Category;locale:Locale;label:string;canonical:string;priority:number;origin?:string;recommended?:number;linked?:boolean;manual?:number};
export type Candidate={key:string;display:string;group:string};
export type Prompt={
  category:Category;locale:Locale;letter:string;example:string;priority:number;
  extended?:(key:string)=>Candidate|undefined;exact:Map<string,Candidate>;lengths:Map<number,Candidate[]>;groups:Set<string>;
};
export type Index=Record<Locale,Prompt[]>;
export function buildIndex(labels:Iterable<Label>,rules:Rule[]):Index {
  const result:Index={en:[],pl:[]};
  const buckets=new Map<string,Prompt>();
  const recommended=new Set<string>(),independent=new Map<string,Set<string>>();
  const manual=new Set<string>();
  for(const row of labels) {
    const {category,locale,label,canonical,priority}=row;
    if(!validLabel.test(label)||!validLabel.test(canonical)) throw Error('Invalid label');
    const key=normalize(label),group=canonical===label?key:normalize(canonical);
    const letter=key[0].toUpperCase();
    const id=locale+category+letter;
    let p=buckets.get(id);
    if(!p) {
      p={category,locale,letter,example:'',priority:-1,exact:new Map(),lengths:new Map(),groups:new Set()};
      buckets.set(id,p);
    }
    const display=key[0]===group[0]?canonical:label;
    if(row.recommended) recommended.add(id);
    if(row.origin!=='gameportal-pl-ai') {
      if(!independent.has(id)) independent.set(id,new Set());
      independent.get(id)!.add(group);
    }
    if(locale==='pl' && row.manual && priority>0 && !manual.has(id)) {manual.add(id);p.priority=-1;}
    if(priority>p.priority && (!manual.has(id)||row.manual)) {p.example=display;p.priority=priority;}
    const existing=p.exact.get(key);
    // A reviewed Polish alias can reconcile its mapped, unedited legacy primary.
    // Other homonyms keep the existing primary-first rule.
    if(!existing || row.linked || (existing.group!==key && (group===key || group<existing.group)))
      p.exact.set(key,{key,display,group});
  }
  for(const {category,locale,enabled,excluded} of rules) if(enabled) {
    for(const letter of alphabet[locale]) {
      const id=locale+category+letter,p=buckets.get(id);
      if(!p || excluded.includes(letter) || (!recommended.has(id) && (independent.get(id)?.size??0)<3)) continue;
      for(const candidate of p.exact.values()) {
        p.groups.add(candidate.group);
        const length=candidate.key.length;
        if(!p.lengths.has(length)) p.lengths.set(length,[]);
        p.lengths.get(length)!.push(candidate);
      }
      if(p.groups.size>=3) result[locale].push(p);
    }
  }
  for(const locale of locales) if(!result[locale].length) throw Error('No playable prompts for '+locale);
  return result;
}

// Banded Damerau–Levenshtein. Last occurrences allow a transposed character to be edited again.
export function distance(a:string,b:string,limit:number) {
  const n=a.length,m=b.length,over=limit+1;
  if(Math.abs(n-m)>limit) return over;
  const width=m+2,d=new Uint16Array((n+2)*width).fill(over);
  for(let i=0;i<=n;i++) d[(i+1)*width+1]=i;
  for(let j=0;j<=m;j++) d[width+j+1]=j;
  const last=new Map<string,number>();
  for(let i=1;i<=n;i++) {
    const start=Math.max(1,i-limit),end=Math.min(m,i+limit);
    let match=start>1?b.lastIndexOf(a[i-1],start-2)+1:0;
    for(let j=start;j<=end;j++) {
      const x=last.get(b[j-1])??0,y=match;
      const cost=a[i-1]===b[j-1]?0:1;
      if(!cost) match=j;
      const offset=(i+1)*width+j+1;
      d[offset]=Math.min(d[offset-width-1]+cost,d[offset-1]+1,d[offset-width]+1,
        d[x*width+y]+i-x+j-y-1);
    }
    last.set(a[i-1],i);
  }
  return Math.min(over,d[(n+1)*width+m+1]);
}

type Verdict={key:string;initial:string;letter:string;decision:string;distance?:number;answer?:string;group?:string};
export function match(prompt:Prompt,text:string,mode:Spelling):Verdict {
  const key=normalize(text),initial=key[0]?.toUpperCase();
  const base={key,initial,letter:prompt.letter};
  if(initial!==prompt.letter) return {...base,decision:'initial'};
  if(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(text)||!validLabel.test(key)) return {...base,decision:'invalid'};
  const exact=prompt.exact.get(key)??prompt.extended?.(key);
  if(exact) return {...base,decision:'exact',distance:0,answer:exact.display,group:exact.group};
  let closest=Infinity,best:Candidate|undefined,tie=false;
  const title=prompt.locale==='pl' && ['game','movie','car'].includes(prompt.category);
  const numbers=(s:string)=>s.match(/\p{N}+|\b[ivxlcdm]+$/gu)?.join(' ');
  const digits=title?numbers(key):undefined;
  if(mode!=='strict') for(const [length,items] of prompt.lengths) {
    const bound=Math.min(closest,limits[mode][Math.min(4,Math.floor(length/5))]);
    if(!bound || Math.abs(length-key.length)>bound) continue;
    for(const item of items) {
      if(title && digits!==numbers(item.key)) continue;
      const edits=distance(item.key,key,bound);
      if(edits>bound) continue;
      if(edits<closest) {closest=edits;best=item;tie=false;}
      else if(edits===closest && best?.group!==item.group) tie=true;
    }
  }
  if(!best) return {...base,decision:'unknown'};
  if(tie) return {...base,decision:'ambiguous',distance:closest};
  return {...base,decision:'fuzzy',distance:closest,answer:best.display,group:best.group};
}

export function drawRounds(prompts:Prompt[],rounds:number,choose:(limit:number)=>number=randomInt) {
  if(!prompts.length) throw Error('No eligible prompts');
  const deck:Prompt[]=[],pool:Prompt[]=[];
  while(deck.length<rounds) {
    if(!pool.length) pool.push(...prompts);
    const previous=deck.at(-1);
    // Give small categories the same chance as large ones. Sample only published pairs.
    const differentCategory=pool.filter(p=>p.category!==previous?.category);
    const available=differentCategory.length?differentCategory:pool;
    const differentLetter=available.filter(p=>p.letter!==previous?.letter);
    const choices=differentLetter.length?differentLetter:available;
    const categories=[...new Set(choices.map(p=>p.category))];
    const category=categories[choose(categories.length)];
    const letters=choices.filter(p=>p.category===category);
    const prompt=letters[choose(letters.length)];
    deck.push(prompt);
    pool.splice(pool.indexOf(prompt),1);
  }
  return deck;
}
