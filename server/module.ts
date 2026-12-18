import type { z } from 'zod';

export type Locale = 'en' | 'pl';
export type Player = { id:string; name:string; avatar:number; slot:number; online:boolean };
export type Result = 'changed' | 'expired' | undefined;
export type Effect = { audience:'display'|'sender'; packet:object } | 'changed' | undefined;

export interface Match {
  readonly finished:boolean;
  advance(now:number, display:boolean):Result;
  publicView(now:number):object;
  playerView(id:string, now:number):object;
  handleAction(id:string, action:unknown, now:number):Effect;
  // Return true only when the remaining players can continue this match.
  depart?(ids:Set<string>):boolean;
  dispose():void;
}

export interface Game {
  id:string;
  namespace:string;
  min:number;
  max:number;
  defaults:Record<string,unknown>;
  settings:z.ZodType<Record<string,unknown>>;
  available(settings:Record<string,unknown>):boolean;
  createMatch(players:Player[], settings:Record<string,unknown>, locale:Locale, now:number):Match;
}
