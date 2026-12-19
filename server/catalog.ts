import { readFileSync } from 'node:fs';
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import type { Game } from './module.ts';

function signature(nodes:MessageFormatElement[], args=new Map<string,string>()) {
  for (const node of nodes) {
    if (node.type === TYPE.literal || node.type === TYPE.pound) continue;
    if (node.type !== TYPE.argument && node.type !== TYPE.plural && node.type !== TYPE.number)
      throw Error('Unsupported ICU format');
    const type = node.type === TYPE.argument ? 'text' : 'number';
    if (args.has(node.value) && args.get(node.value)!==type) throw Error('Conflicting argument types');
    args.set(node.value,type);
    if (node.type === TYPE.plural) {
      if (node.offset || node.pluralType !== 'cardinal') throw Error('Unsupported plural');
      for (const option of Object.values(node.options)) signature(option.value,args);
    }
  }
  return JSON.stringify([...args].sort());
}

export function pair(en:Record<string,string>, pl:Record<string,string>) {
  const result = {en:{} as Record<string,MessageFormatElement[]>, pl:{} as Record<string,MessageFormatElement[]>};
  for (const key of new Set([...Object.keys(en),...Object.keys(pl)])) {
    if (!en[key]?.trim() || !pl[key]?.trim()) throw Error('Missing translation '+key);
    const a = result.en[key] = parse(en[key]);
    const b = result.pl[key] = parse(pl[key]);
    if (signature(a)!==signature(b)) throw Error('ICU arguments differ for '+key);
  }
  return result;
}

export function catalog(ns:string) {
  const read = (lang:string) => JSON.parse(readFileSync(new URL('./locales/'+ns+'.'+lang+'.json',import.meta.url),'utf8'));
  return pair(read('en'),read('pl'));
}

export function catalogs(games:Game[]) {
  const ids = new Set<string>();
  const data:Record<string,ReturnType<typeof pair>> = {};
  for (const game of games) {
    if (game.min < 1 || game.min > game.max || game.max > 8 || ids.has(game.id) ||
        !/^[a-z][a-z-]*$/.test(game.id) || !/^[a-z]+$/.test(game.namespace)) throw Error('Invalid game module');
    game.settings.parse(game.defaults);
    ids.add(game.id);
  }
  for (const ns of ['shared', ...games.map(g=>g.namespace)]) {
    if (data[ns]) throw Error('Duplicate catalog namespace');
    const messages = catalog(ns);
    if (ns !== 'shared' && (!messages.en.title || !messages.en.rules)) throw Error('Missing game title or rules');
    data[ns] = messages;
  }
  return data;
}
