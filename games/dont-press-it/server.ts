import { z } from 'zod';
import type { Game, Player, Match, Effect, Result } from '../../server/module.ts';

const repair=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('disconnect')}),
  z.strictObject({type:z.literal('turn'),seq:z.int().positive(),step:z.union([z.literal(-1),z.literal(1)])}),
  z.strictObject({type:z.literal('set')})
]);

class Practice implements Match {
  private players:Player[];
  private chicken=false;
  private banana=false;
  private dial=4;
  private sequence=0;
  private until?:number;

  constructor(players:Player[]) { this.players=players; }
  get finished() { return this.chicken && this.banana; }

  advance(now:number,display:boolean):Result {
    if(this.finished) return;
    if(this.until!==undefined && now>=this.until) return 'expired';
    const pause=!display || this.players.some(p=>!p.online);
    if(pause===(this.until!==undefined)) return;
    this.until=pause ? now+60000 : undefined;
    return 'changed';
  }

  publicView() {
    return {phase:this.finished?'scores':this.until===undefined?'play':'paused',
      repairs:Number(this.chicken)+Number(this.banana)};
  }
  playerView(id:string) {
    const state=this.publicView();
    if(state.phase!=='play') return state;
    return id===this.players[0].id
      ? {...state,control:'chicken',locked:this.chicken,checked:this.banana}
      : {...state,control:'banana',locked:this.banana,checked:this.chicken,dial:this.dial,sequence:this.sequence};
  }
  handleAction(id:string,raw:unknown):Effect {
    if(this.until!==undefined || this.finished) return;
    const input=repair.safeParse(raw);
    if(!input.success) return;
    const action=input.data;
    if(action.type==='disconnect') {
      if(id!==this.players[0].id || this.chicken) return;
      this.chicken=true;
    } else {
      if(id!==this.players[1].id || this.banana) return;
      if(action.type==='turn') {
        if(action.seq<=this.sequence) return;
        this.sequence=action.seq;
        const value=this.dial+action.step;
        if(value<0 || value>9) return;
        this.dial=value;
      } else {
        if(this.dial!==7) return {audience:'sender',packet:{type:'notice',key:'retry'}};
        this.banana=true;
      }
    }
    return 'changed';
  }
  dispose() { this.players=[]; }
}

export const reactor:Game={
  id:'dont-press-it',namespace:'reactor',min:2,max:2,
  defaults:{},settings:z.strictObject({}),available:()=>true,
  createMatch:players=>new Practice(players)
};
