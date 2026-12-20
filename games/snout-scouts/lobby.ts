import {z} from 'zod';
import type {GameLobby,Member,Screen} from '../../server/module.ts';

export const dogs=['Kaziu','Dobi','Fredziu'] as const;
export const settings=z.strictObject({
  house:z.literal('sunpatch'),revision:z.literal(1),mode:z.enum(['pack','versus']),
  finds:z.union([z.literal(1),z.literal(2),z.literal(3)]),
  seconds:z.union([z.literal(0),z.literal(120),z.literal(180),z.literal(300)])
});
export type Settings=z.infer<typeof settings>;
export const defaults:Settings={house:'sunpatch',revision:1,mode:'pack',finds:3,seconds:180};
const command=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('settings'),settings}),
  z.strictObject({op:z.literal('role'),play:z.boolean(),id:z.string().optional()}),
  z.strictObject({op:z.literal('dog'),id:z.enum(dogs)}),
  z.strictObject({op:z.literal('ready'),value:z.boolean()})
]);
type Entry=Member & {play:boolean;dog:typeof dogs[number];ready:boolean};

export class ScoutLobby implements GameLobby {
  matchSettings={...defaults};
  screens:Screen[]=[];
  entries:Entry[]=[];
  failure?:string;
  get active(){return this.entries.filter(e=>e.play);}
  get ready(){
    return this.active.length>=2&&this.active.every(e=>e.ready&&e.online)&&this.screens.every(s=>s.online);
  }
  private free(room:number){return this.active.filter(e=>e.room===room).length<4;}
  sync(members:Member[],screens:Screen[]){
    this.screens=screens;
    const old=this.entries;
    this.entries=old.filter(e=>members.some(m=>m.id===e.id));
    for(const m of members.toSorted((a,b)=>a.slot-b.slot)){
      const e=this.entries.find(e=>e.id===m.id);
      if(e)Object.assign(e,m);
      else this.entries.push({...m,dog:dogs[m.slot%3],play:this.free(m.room),ready:false});
    }
    this.entries.sort((a,b)=>a.slot-b.slot);
    if(old.length!==this.entries.length||old.some((e,i)=>this.entries[i].id!==e.id))this.reopen();
  }
  view(){
    return {failure:this.failure,entries:this.entries.map(e=>{
      const local=this.active.filter(p=>p.room===e.room),i=local.indexOf(e);
      const pane=local.length===1?'fullScreen':local.length===2?['left','right'][i]:
        ['topLeft','topRight','bottomLeft','bottomRight'][i];
      return {...e,canPlay:e.play||this.free(e.room),pane:e.play?pane:'spectator'};
    })};
  }
  change(actor:{player?:string;host:boolean},input:unknown){
    const cmd=command.safeParse(input);
    if(!cmd.success)return false;
    const a=cmd.data;
    if(a.op==='settings'){
      if(!actor.host)return false;
      const s=a.settings;
      this.matchSettings=s.mode===this.matchSettings.mode?s:{...s,seconds:s.mode==='pack'?180:0};
      this.reopen();
      return true;
    }
    if(a.op==='role'&&a.id!==undefined&&!actor.host)return false;
    const id=a.op==='role'&&actor.host?a.id:actor.player;
    const e=this.entries.find(e=>e.id===id);
    if(!e)return false;
    if(a.op==='role'){
      if(e.play===a.play||a.play&&!this.free(e.room))return false;
      e.play=a.play;this.reopen();
    }else if(!e.play)return false;
    else if(a.op==='dog'){e.dog=a.id;e.ready=false;}
    else e.ready=a.value;
    return true;
  }
  reopen(){for(const e of this.entries)e.ready=false;}
}
