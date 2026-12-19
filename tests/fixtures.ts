import assert from 'node:assert/strict';
import {z} from 'zod';
import {Room,action,type Peer} from '../server/room.ts';
import type {Game} from '../server/module.ts';


export function inbox(){
  const packets:Record<string,any>[]=[];
  let attached:Room|undefined;
  const peer:Peer={attach(room){attached=room},attempt:()=>true,send(packet){packets.push(structuredClone(packet))},end(reason){packets.push({type:'end',reason})}};
  return {peer,packets,get attached(){return attached},latest:()=>packets.at(-1)!,view:()=>packets.findLast(p=>p.type==='view')!,
    key:()=>packets.find(p=>p.type==='session')!.key};
}
type Client=ReturnType<typeof inbox>;
export function setup(games:Game[]){
  const tv=inbox();
  const room=new Room('https://example.org',tv.peer,0,old=>old?'876543':'001234','en',games);
  function send(who:Client,type:string,fields:object={},now=10){
    room.dispatch(who.peer,action.parse({type,...(type==='game'||type==='displayGame'?{}:{rev:who.view().rev}),...fields}),now);
  }
  function guest(){
    const phone=inbox();
    assert.equal(room.resolve({code:room.code!},phone.peer,10),undefined);
    return phone;
  }
  function join(i:number){
    const p=guest();
    send(p,'join',{name:'P'+i,avatar:i});
    return p;
  }
  return {tv,room,guest,join,send};
}

export const duel:Game={
  id:'duel',namespace:'draw',min:2,max:2,defaults:{},settings:z.strictObject({}),available:()=>true,
  createMatch(players){
    let live=true;
    const check=()=>assert.ok(live);
    return {finished:false, advance(){check();return undefined},
      publicView(){check();return {phase:'turn'}},
      playerView(id){check();return {phase:'turn',privateRole:players[0].id===id?'left':'right'}},
      handleAction(){check();return {audience:'sender',packet:{type:'ack'}}},
      dispose(){check();live=false}};
  }
};
