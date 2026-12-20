import type { z } from 'zod';

export type Locale = 'en' | 'pl';
export type Player = { id:string; name:string; avatar:number; slot:number; online:boolean };
export type Result = 'changed' | 'expired' | undefined;
export type Effect = { audience:'display'|'sender'; packet:object } | 'changed' | undefined;

export type Member = Player & {room:number};
export type Screen = {number:number;online:boolean};
export interface GameLobby {
  readonly matchSettings?:Record<string,unknown>;
  sync(members:Member[],screens:Screen[]):void;
  readonly ready:boolean;
  view():object;
  change(actor:{player?:string;display?:number;host:boolean},input:unknown):boolean;
  reopen(next:boolean):void;
}

export interface Match {
  displayAction?(number:number,input:unknown,now:number,host:boolean):Result;
  readonly navigationLocked?:boolean;
  presence?(members:Member[],screens:Screen[],now:number):void;
  canSpeak?(id:string):boolean;
  takeFrame?(now:number):object|undefined;
  pause?():void;
  readonly finished:boolean;
  advance(now:number, display:boolean):Result;
  publicView(now:number):object;
  playerView(id:string, now:number):object;
  handleAction(id:string, action:unknown, now:number, latency?:number):Effect;
  /** Preview the same departure policy used when committing a removal. */
  canContinue?(ids:ReadonlySet<string>):boolean;
  depart?(ids:ReadonlySet<string>):void;
  dispose():void;
}

export interface Studio {
  client:URL;
  execute(actor:string,data:unknown):unknown;
  close():void;
}

export interface Game {
  /** Allow a replacement device to request an offline seat during play. */
  seatRecovery?:boolean;
  expireSeats?:boolean;
  engineError?:string;
  openStudio?(path:string):{game:Game;studio:Studio};
  id:string;
  namespace:string;
  min:number;
  max:number;
  defaults:Record<string,unknown>;
  settings:z.ZodType<Record<string,unknown>>;
  available(settings:Record<string,unknown>,locale:Locale):boolean;
  options?(locale:Locale):object;
  unavailableKey?:string;
  createLobby?():GameLobby;
  startBlocker?():string|undefined;
  createMatch(players:Player[], settings:Record<string,unknown>, locale:Locale, now:number,lobby?:GameLobby):Match;
}
