import type {Locale} from '../../../server/module.ts';

export const categories=['country','city','animal','fruit','vegetable','profession','name',
  'movie','place','celebrity','brand','car','sport','object','plant','colour','food','game','character','band'] as const;
export type Category=typeof categories[number];
export const locales=['pl','en'] as const;
export type Rule={category:Category;locale:Locale;enabled:boolean;excluded:string};
export const alphabet={en:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',pl:'ABCDEFGHIJKLMNOPRSTUWYZ'};

// The former Ć, Ź, Ż and Ł exclusions no longer have their own bins. Keep C, Z and L.
export const legacyExclusions:Record<Locale,Partial<Record<Category,string>>>={
  en:{city:'QX',animal:'QUXY',fruit:'HJY',vegetable:'DJNY',profession:'KQXY',name:'QUXY'},
  pl:{city:'ĆY',animal:'EUŹ',vegetable:'NTŻ',profession:'Ł',name:'Ż'}
};
export function defaultRules():Rule[] {
  return locales.flatMap(locale=>categories.map(category=>({
    locale,category,enabled:true,excluded:(legacyExclusions[locale][category]??'').replace(/[^A-Z]/g,'')
  })));
}
