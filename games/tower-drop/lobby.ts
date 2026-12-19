import {randomInt} from 'node:crypto';
import {z} from 'zod';
import type {GameLobby,Member,Screen} from '../../server/module.ts';
import {heightRange,seatOrder} from './rules.mjs';

export const settings=z.strictObject({
  variant:z.enum(['classic','breakaway']).default('classic'),
  mode:z.enum(['identical','mixed']),
  rounds:z.int().min(3).max(8),
  limit:z.int().min(4).max(32).nullable()
});
export type Settings=z.output<typeof settings>;
export const defaults:Settings={variant:'classic',mode:'identical',rounds:4,limit:null};
const change=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('variant'),value:settings.shape.variant.removeDefault()}),
  z.strictObject({op:z.literal('mode'),value:settings.shape.mode}),
  z.strictObject({op:z.enum(['rounds','limit']),step:z.union([z.literal(-1),z.literal(1)])})
]);

export class TowerLobby implements GameLobby {
  settings={...defaults};
  get matchSettings(){return this.settings;}
  ready=false;
  private count=0;
  private previous:string[]=[];
  private adjusted=false;

  private get range(){
    return heightRange(Math.max(2,this.count),this.settings.rounds,this.settings.mode);
  }
  private adjust(){
    const {limit}=this.settings;
    if(limit===null)return;
    const {min,max}=this.range;
    this.settings.limit=Math.max(min,Math.min(max,limit));
    if(limit!==this.settings.limit)this.adjusted=true;
  }
  sync(members:Member[],screens:Screen[]){
    this.count=members.length;
    this.ready=this.count>=2 && members.every(m=>m.online && screens.some(s=>s.online && s.number===m.room));
    this.adjust();
  }
  change(actor:{host:boolean},input:unknown){
    const parsed=change.safeParse(input);
    if(!actor.host || !parsed.success)return false;
    const cmd=parsed.data;
    const next={...this.settings};
    if(cmd.op==='variant')next.variant=cmd.value;
    else if(cmd.op==='mode')next.mode=cmd.value;
    else if(cmd.op==='rounds')next.rounds+=cmd.step;
    else {
      const {min,max}=this.range;
      const height=(next.limit??min-1)+cmd.step;
      if(height>max || height<min-1)return false;
      next.limit=height===min-1?null:height;
    }
    if(!settings.safeParse(next).success)return false;
    this.settings=next;
    this.adjusted=false;
    this.adjust();
    return true;
  }
  view(){
    const {rounds,limit}=this.settings;
    return {
      adjusted:this.adjusted,
      roundsMinus:settings.shape.rounds.safeParse(rounds-1).success,
      roundsPlus:settings.shape.rounds.safeParse(rounds+1).success,
      limitMinus:limit!==null,limitPlus:limit!==this.range.max
    };
  }
  order(ids:string[]){
    this.previous=seatOrder(ids,randomInt(2**32),this.previous);
    return this.previous;
  }
  reopen(){this.adjusted=false;}
}
