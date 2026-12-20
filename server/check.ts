import {readFileSync,readdirSync} from 'node:fs';
import {catalog,catalogs,pair} from './catalog.ts';
import {games} from './registry.ts';
import {categories} from '../games/category-rush/server/categories.ts';

for(const directory of ['./admin/','../games/category-rush/server/studio/']){
  const read=(locale:string)=>JSON.parse(readFileSync(new URL(directory+locale+'.json',import.meta.url),'utf8'));
  pair(read('en'),read('pl'));
}
const bundle=catalogs(games);
bundle.race=catalog('race');
const root=new URL('../public/',import.meta.url);
const sources=[...readdirSync(root),'fjord-run/portal.js',...['tower','snout'].flatMap(dir=>readdirSync(new URL(dir+'/',root)).map(file=>dir+'/'+file))];
for(const file of sources.filter(f=>f.endsWith('.js')||f==='index.html')){
  const source=readFileSync(new URL(file,root),'utf8');
  for(const [,id] of source.matchAll(/\bt\('([\w.]+)'(?=[,)])/g)){
    const [ns,key]=id.includes('.')?id.split('.'):['shared',id];
    if(!bundle[ns]?.en[key]) throw Error('Missing UI key '+id+' in '+file);
  }
  if(file.startsWith('tower/'))for(const [,key] of source.matchAll(/\btr\('([\w]+)'(?=[,)])/g)){
    if(!bundle.tower.en[key])throw Error('Missing tower message '+key+' in '+file);
  }
  const literal=source.match(/(?:aria-label|placeholder|title)="[\p{L}][^"]*"|<[a-z][^<>]*>(?!Gameportal<)\s*\p{L}[^<$\n]*</u);
  if(literal) throw Error('Untranslated UI literal in '+file+': '+literal[0]);
}
for(const category of categories) {
  if(!bundle.rush.en['sample_'+category])throw Error('Missing lobby example for '+category);
}
for(const file of ['entry.css','lobby.css','landscape.webp','landscape-tv.webp','lobby-stars.svg','entry.js','scanner.js','intent.js','lobby.js','lobby-icons.js',
  'rush-settings.js','snout/pack.png','tower/preview.js','tower/night-valley.png','fjord-run/miniature.js']){
  readFileSync(new URL(file,root));
}
for(const game of games) {
  readFileSync(new URL(game.namespace+'.png',root));
  readFileSync(new URL(game.namespace+'.js',root));
}
console.log('Validated controls, card art and bilingual ICU catalogs');
