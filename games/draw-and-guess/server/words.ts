import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { categories,difficulties,type Settings } from './settings.ts';
import type { Locale } from '../../../server/module.ts';

const text=z.string().trim().min(1).max(96).regex(/^[\p{L}\p{M} ’'-]+$/u);
const schema=z.strictObject({
  id:z.string().min(1),category:z.enum(categories),difficulty:z.enum(difficulties),
  adultOnly:z.boolean(),text:z.strictObject({en:text,pl:text})
});
export type Prompt=z.infer<typeof schema>;
export function normalize(value:string,locale:Locale) {
  return value.normalize('NFC').trim().replace(/\s+/gu,' ').replace(/[’‘]/gu,"'").toLocaleLowerCase(locale);
}
export function mask(word:string, locale:Locale) {
  const segments=new Intl.Segmenter(locale,{granularity:'grapheme'}).segment(word);
  return Array.from(segments,({segment})=>/\p{L}/u.test(segment)?'_':segment).join('');
}

const seen=new Set<string>();
function pack(rating:'family'|'adult') {
  const data=JSON.parse(readFileSync(new URL('words/'+rating+'.json',import.meta.url),'utf8'));
  if(!Array.isArray(data)) throw Error('Expected a prompt pack');
  return data.map((value,index)=>{
    const parsed=schema.safeParse(value);
    if(!parsed.success || parsed.data.adultOnly!==(rating==='adult')) throw Error('Invalid '+rating+' row '+index);
    const row=parsed.data;
    for(const key of [row.id,'en:'+normalize(row.text.en,'en'),'pl:'+normalize(row.text.pl,'pl')]){
      if(seen.has(key)) throw Error('Duplicate '+rating+' row '+index);
      seen.add(key);
    }
    return row;
  });
}
const family=pack('family'), adult=pack('adult');
export function pool(settings:Settings) {
  return (settings.adult?adult:family).filter(row=>
    (settings.category==='mixed'||settings.category===row.category) &&
    (settings.difficulty==='mixed'||settings.difficulty===row.difficulty));
}

export function shuffle<T>(items: readonly T[]) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}


export class Deck {
  private rows:Prompt[];
  private remaining:Prompt[]=[];
  private last?:Prompt;
  constructor(rows:Prompt[]) {
    if(rows.length<2) throw Error('Too few matching prompts');
    this.rows=rows;
  }
  draw(locale:Locale) {
    const reshuffled=!this.remaining.length && !!this.last;
    if(!this.remaining.length) {
      this.remaining=shuffle(this.rows);
      if(this.remaining.at(-1)===this.last) this.remaining.unshift(this.remaining.pop()!);
    }
    this.last=this.remaining.pop()!;
    const {text,difficulty,category}=this.last;
    return {answer:text[locale].toLocaleUpperCase(locale),difficulty,category,reshuffled};
  }
}
