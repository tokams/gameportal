import { randomInt } from 'node:crypto';
import type { Locale } from '../../../server/module.ts';
import { country, city } from './places.ts';
import { animal, fruit, vegetable, profession, name } from './words.ts';

const bank={country,city,animal,fruit,vegetable,profession,name};
// Skip initials that mostly have technical terms, colour variants or obscure place names.
const skip={
  en:{city:'QX',animal:'QUXY',fruit:'HJY',vegetable:'DJNY',profession:'KQXY',name:'QUXY'},
  pl:{city:'ĆY',animal:'EUŹ',vegetable:'NTŻ',profession:'Ł',name:'Ż'}
};
export type Prompt={
  category:string;
  letter:string;
  answers:Map<string,string>;
  plain:Map<string,string>;
};

export function normalize(text:string,locale:Locale) {
  return text.normalize('NFC').trim().replace(/\s+/gu,' ').replace(/[’‘]/gu,"'")
    .replace(/[‐‑]/gu,'-').toLocaleLowerCase(locale);
}

// Keep distinct initials in the draw. A plain keyboard can still type Lodz for Łódź on Ł.
export function plain(text:string) {
  return text.normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l');
}

function build(locale:Locale) {
  const result:Prompt[]=[];
  const alphabet=locale==='en'?'ABCDEFGHIJKLMNOPQRSTUVWXYZ':'AĄBCĆDEĘFGHIJKLŁMNŃOÓPRSŚTUWYZŹŻ';
  const excluded:Record<string,string>=skip[locale];
  for(const [category,words] of Object.entries(bank)) {
    const groups=new Map<string,Prompt>();
    for(const answer of words[locale]) {
      if(!/^[\p{L}][\p{L}\p{M} .’'‐‑-]{0,95}$/u.test(answer))
        throw Error('Invalid '+locale+' '+category+' entry: '+answer);
      const key=normalize(answer,locale);
      const letter=key[0].toLocaleUpperCase(locale);
      if(!groups.has(letter)) groups.set(letter,{category,letter,answers:new Map(),plain:new Map()});
      const group=groups.get(letter)!;
      group.answers.set(key,answer);
      group.plain.set(plain(key),answer);
    }
    // A rare initial with only one obscure answer makes for a poor speed round.
    const playable=[...groups.values()].filter(p=>
      alphabet.includes(p.letter) && !excluded[category]?.includes(p.letter) && p.plain.size>=3);
    if(!playable.length) throw Error('No playable letters for '+locale+' '+category);
    result.push(...playable);
  }
  if(result.length<24) throw Error('Not enough prompts for a full match');
  return result;
}

export const prompts={en:build('en'),pl:build('pl')};

// An accent may be omitted even if a different one was typed, e.g. Łodz.
// Keep incorrect accented letters distinct, e.g. Ż is never a substitute for Ź.
export function lookup(prompt:Prompt,key:string,locale:Locale) {
  const match=prompt.answers.get(key)??prompt.plain.get(key);
  if(match) return match;
  const candidate=prompt.plain.get(plain(key));
  if(!candidate) return;
  const expected=normalize(candidate,locale);
  if(expected.length===key.length && [...expected].every((ch,i)=>key[i]===ch || key[i]===plain(ch))) return candidate;
}

// Give every category a turn in random order, then draw a fresh letter within it.
export function drawRounds(locale:Locale,rounds:number) {
  const pool=prompts[locale].slice();
  const deck:Prompt[]=[];
  const used=new Set<string>();
  for(let i=0;i<rounds;i++) {
    const previous=deck.at(-1);
    const categories=[...new Set(pool.map(p=>p.category))];
    if(categories.every(c=>used.has(c))) used.clear();
    const available=categories.filter(c=>!used.has(c));
    const choices=available.length>1?available.filter(c=>c!==previous?.category):available;
    const category=choices[randomInt(choices.length)];
    const letters=pool.filter(p=>p.category===category);
    const fresh=letters.length>1?letters.filter(p=>p.letter!==previous?.letter):letters;
    const prompt=fresh[randomInt(fresh.length)];
    used.add(category);
    deck.push(prompt);
    pool.splice(pool.indexOf(prompt),1);
  }
  return deck;
}
