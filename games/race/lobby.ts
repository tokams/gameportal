import {z} from 'zod';
import type {GameLobby,Member,Screen} from '../../server/module.ts';
import {islands} from '../../public/fjord-run/islands.js';
import {equipment} from '../../public/fjord-run/equipment.js';

const colour=z.int().min(0).max(7);
const outfit=z.strictObject({
  body:z.enum(['classic','sprintBody','arrow']),tyre:z.enum(['standard','grip','speedTyres']),
  paint:colour,helmet:colour,suit:colour,scarf:colour,auto:z.boolean(),leftHanded:z.boolean(),
});
type Outfit=z.infer<typeof outfit>;
export const defaults=(i:number):Outfit=>({body:'classic',tyre:'standard',paint:i,helmet:i,suit:i,
  scarf:(i+2)%8,auto:true,leftHanded:false});
const change=z.discriminatedUnion('op',[
  z.strictObject({op:z.literal('step'),key:z.string(),dir:z.union([z.literal(-1),z.literal(1)])}),
  z.strictObject({op:z.literal('role'),id:z.string()}),
  z.strictObject({op:z.literal('name'),name:z.string().trim().max(20).regex(/^[\p{L}\p{M}\d .'-]*$/u)}),
  z.strictObject({op:z.literal('equip'),build:outfit}),
  z.strictObject({op:z.literal('ready')}),
]);
type Entry={id:string;room:number;name:string;driver:boolean;ready:boolean;build:Outfit};
export function vehicle(build:Outfit) {
  return {...build,...equipment(build.body,build.tyre)};
}
function ratings(build:Outfit){
  const spec=vehicle(build);
  return {speed:spec.kmh,acceleration:82+spec.launch,control:76+spec.grip,grip:86+spec.grip};
}
const rivals=['Liv','Oskar','Ingrid','Bjorn','Eira','Leo','Maja','Vera'];
export class RaceLobby implements GameLobby {
  entries:Entry[]=[];
  screens:Screen[]=[];
  names:Record<number,string>={};
  settings={mode:'circuitRace',world:islands[0].id,track:islands[0].tracks[0].key,laps:3,
    opponents:'fill',difficulty:'normal',collisions:true,weather:'clear',time:'sunset'};
  focus='mode';
  failure?:string;
  get drivers(){return this.entries.filter(e=>e.driver);}
  get ready(){return this.drivers.length>0 && this.drivers.every(e=>e.ready)
    && this.screens.every(s=>s.online);}
  sync(members:Member[],screens:Screen[]) {
    this.screens=screens;
    this.entries=this.entries.filter(e=>members.some(m=>m.id===e.id));
    for(const m of members)if(!this.entries.some(e=>m.id===e.id)) {
      this.entries.push({id:m.id,room:m.room,name:m.name,ready:false,build:defaults(m.slot),
        driver:this.freeSeat(m.room)});
    }
  }
  freeSeat(room:number){return this.drivers.filter(e=>e.room===room).length<2;}
  get tracks(){
    return islands.find(w=>w.id===this.settings.world)!.tracks.filter(t=>t.loop===(this.settings.mode==='circuitRace'));
  }
  get options(){
    const s=this.settings;
    return {mode:['circuitRace','pointToPoint','roam'],world:islands.map(w=>w.id),
      ...(s.mode==='roam'?{}:{track:this.tracks.map(t=>t.key),
        ...(s.mode==='circuitRace'?{laps:[1,2,3,4,5]}:{}),
        opponents:['fill','humans'],...(s.opponents==='fill'?{difficulty:['easy','normal','hard']}:{})}),
      collisions:[true,false],weather:['clear','rain'],time:['sunset','day']};
  }
  get bots(){return this.settings.mode!=='roam' && this.settings.opponents==='fill'?8-this.drivers.length:0;}
  get botNames(){return rivals.slice(0,this.bots);}
  grid(){
    const spare=Array.from({length:8},(_,i)=>i).filter(i=>!this.drivers.some(d=>d.build.paint===i));
    return [...this.drivers.map(({id,room,name,build})=>({id,room,name,build:vehicle(build)})),
      ...this.botNames.map((name,i)=>({id:'bot-'+i,room:0,name,
        build:vehicle(defaults(spare[i]))}))];
  }
  view(){
    return {entries:this.entries.map(e=>({...e,stats:ratings(e.build),canDrive:e.driver || this.freeSeat(e.room)})),
      settings:this.settings,names:this.names,options:this.options,bots:this.bots,botNames:this.botNames,focus:this.focus,failure:this.failure,
      track:this.settings.mode==='roam'?undefined:this.tracks.find(t=>t.key===this.settings.track)};
  }
  step(key:string,dir:number) {
    const list=Object.entries(this.options).find(([k])=>k===key)?.[1] as (string|number|boolean)[]|undefined;
    if(!list)return false;
    const s=this.settings,i=list.indexOf(s[key as keyof typeof s]);
    Object.assign(s,{[key]:list[(i+dir+list.length)%list.length]});
    if(key==='mode'||key==='world') {
      s.track=s.mode==='roam'?'':this.tracks[0].key;
      s.laps=s.mode==='pointToPoint'?1:3;
    }
    return true;
  }
  change(actor:{player?:string;display?:number;host:boolean},value:unknown) {
    const result=change.safeParse(value);
    if(!result.success)return false;
    const input=result.data;
    if(input.op==='step')return actor.host && this.step(input.key,input.dir);
    if(input.op==='name' && actor.display){
      this.names[actor.display]=input.name;
      return true;
    }
    const e=this.entries.find(e=>e.id===(input.op==='role' && actor.host?input.id:actor.player));
    if(!e)return false;
    if(input.op==='role' && input.id===e.id && (e.driver || this.freeSeat(e.room))){
      e.driver=!e.driver;
      e.ready=false;
    }else if(input.op==='ready' && e.driver)e.ready=!e.ready;
    else if(input.op==='equip'){
      e.build=input.build;
      e.ready=false;
    }else return false;
    return true;
  }
  reopen(next:boolean){
    if(next){
      if(this.settings.mode==='pointToPoint')this.step('mode',-1);
      else this.step('track',1);
    }
    this.focus=next?'track':'mode';
    for(const e of this.entries)e.ready=false;
  }
}
