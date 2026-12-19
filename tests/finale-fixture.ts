import type {Game} from '../server/module.ts';
import {buildIndex,type Label} from '../games/category-rush/server/bank.ts';
import {defaultRules} from '../games/category-rush/server/categories.ts';
import {CategoryMatch,rush} from '../games/category-rush/server.ts';

// The first four columns are the proposal match. The extra seats exercise eight distinct steps.
export const names=['Ola','Maja','Jan','Kuba','Nina','Teo','Zosia','Marek'];
export const example=[
  ['Wroclaw','Wrocław','Warszawa','Wilno','Wiedeń','Włocławek','Włodawa',''],
  ['kot','koń','kot','koza','kruk','kura','',''],
  ['jabłko','','jagoda','jeżyna','jagoda','','',''],
  ['lekarz','lekarz','listonosz','lektor','','','',''],
  ['Polska','Portugalia','','','','','','']
];
export const first=[3,1,0,0,0];
const categories=['city','animal','fruit','profession','country'] as const;
const labels:Label[]=example.flatMap((row,i)=>[...new Set(row.concat(i===4?['Peru']:[]))]
  .filter(s=>s && s!=='Wroclaw').map(label=>({category:categories[i],locale:'pl' as const,label,canonical:label,priority:1})));
for(const label of ['Wales','Western Sahara','Wallis and Futuna']) {
  labels.push({category:'country',locale:'en',label,canonical:label,priority:1});
}
const index=buildIndex(labels,defaultRules());
const deck=categories.map(category=>index.pl.find(p=>p.category===category)!);
export const fixture:Game={
  ...rush,
  createMatch(players,settings,locale,now) {
    if(locale!=='pl' || settings.rounds!==5 || settings.mode!=='classic') throw Error('Expected five Polish Classic rounds');
    return new CategoryMatch(players,{rounds:5,mode:'classic',spelling:'normal',classicSeconds:10,seconds:30},
      now,deck,()=>{throw Error('Unexpected dictionary rejection')});
  }
};
