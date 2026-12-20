import { scouts } from '../games/snout-scouts/server.ts';
import { tower } from '../games/tower-drop/server.ts';
import { rush } from '../games/category-rush/server.ts';
import { reactor } from '../games/dont-press-it/server.ts';
import type {Game} from './module.ts';
import {defaults,settings} from '../games/draw-and-guess/server/settings.ts';
import {Deck,pool} from '../games/draw-and-guess/server/words.ts';
import {Match} from '../games/draw-and-guess/server/match.ts';

export const games:Game[]=[{
  id:'draw-and-guess',namespace:'draw',min:2,max:8,defaults,settings,
  available:config=>pool(settings.parse(config)).length>=2,
  createMatch(players,config,locale) {
    const snapshot=settings.parse(config);
    return new Match(players,snapshot,locale,new Deck(pool(snapshot)));
  }
},reactor,rush,tower,scouts];
