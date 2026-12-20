import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {catalog} from '../server/catalog.ts';
import {ScoutLobby,defaults,dogs} from '../games/snout-scouts/lobby.ts';
import {ScoutMatch} from '../games/snout-scouts/match.ts';

function lobby(partition:number[]){
  const l=new ScoutLobby();
  const members=partition.flatMap((n,i)=>Array<number>(n).fill(i+1))
    .map((room,slot)=>({room,slot,id:'dog'+slot,name:'Player '+slot,avatar:slot,online:true}));
  const screens=partition.map((_,i)=>({number:i+1,online:true}));
  l.sync([...members].reverse(),screens);
  return {l,members,screens};
}
function ready(l:ScoutLobby){
  for(const e of l.active){
    const actor={host:false,player:e.id};
    assert.ok(l.change(actor,{op:'dog',id:'Dobi'}));
    assert.ok(l.change(actor,{op:'ready',value:true}));
  }
  assert.ok(l.ready);
}
for(const partition of [[4,4],[3,3,2],[4,2,1,1],[5,3]])test('stable local seats and duplicate dogs '+partition.join('+'),()=>{
  const {l,members,screens}=lobby(partition);
  ready(l);
  const entries=l.view().entries;
  for(const s of screens){
    const local=entries.filter(e=>e.room===s.number&&e.play);
    assert.ok(local.every(e=>e.dog==='Dobi'));
    assert.equal(new Set(local.map(e=>e.pane)).size,Math.min(partition[s.number-1],4));
  }
  l.sync(members,screens);
  assert.deepEqual(l.view().entries,entries);
  if(partition[0]===5){
    const watch={host:false,player:members[4].id};
    assert.equal(l.change(watch,{op:'role',play:true}),false);
    assert.equal(l.change(watch,{op:'role',id:members[0].id,play:false}),false);
    assert.ok(l.change({host:true},{op:'role',id:members[0].id,play:false}));
    assert.ok(l.change(watch,{op:'role',play:true}));
    assert.equal(l.ready,false);
  }
  const change={op:'settings',settings:{...defaults,mode:'versus'}};
  assert.equal(l.change({host:false},change),false);
  assert.ok(l.change({host:true},change));
  assert.equal(l.matchSettings.seconds,0);
  assert.ok(!l.ready);
  assert.equal(l.change({host:true},{...change,settings:{...defaults,seconds:3}}),false);
});

test('both languages cover every mesh and share the three character names and LOD limits',()=>{
  const read=(id:string)=>JSON.parse(gunzipSync(readFileSync(new URL('../public/snout/'+id+'.gz',import.meta.url))).toString());
  const assets=read('sunpatch');
  const messages=catalog('snout');
  for(const id of dogs){
    const model=read(id);
    const counts=(lod:string)=>model.parts.flatMap((p:Record<string,{pos:number[]}[]>)=>p[lod])
      .reduce((n:number,m:{pos:number[]})=>n+m.pos.length/9,0);
    assert.ok(counts('near')<=900&&counts('far')>=300&&counts('far')<=400);
    assert.deepEqual(new Set(model.clips.map((clip:{name:string})=>clip.name)),new Set(['Idle','Trot','Jump','Sniff']));
    for(const locale of [messages.en,messages.pl])assert.equal((locale['dog'+id][0] as {value:string}).value,id);
  }
  const key=(id:string)=>id.replace(/(^|-)([a-z])/g,(_,dash,c)=>c.toUpperCase());
  for(const room of assets.rooms)assert.ok(messages.en['room'+key(room.id)]);
  const items=Object.keys(assets.objects).filter(id=>id.startsWith('item.'));
  assert.equal(items.length,24);
  for(const id of items){
    assert.ok(messages.en['item'+key(id.slice(5))]);
    readFileSync(new URL('../public/snout/'+id+'.png',import.meta.url));
  }
});

test('eight-player worker gates every display, preserves private lists, stops on loss and reloads',async t=>{
  const {l,members,screens}=lobby([3,3,2,0]);
  ready(l);
  const m=new ScoutMatch(l,0);
  t.after(()=>m.dispose());
  for(let i=0;i<500&&!m.publicView(0).frame;i++)await wait(10);
  assert.equal(Object.keys(m.publicView(0).bindings!).length,24);
  const seat=m.playerView(members[0].id,0);
  assert.ok(seat.card);
  for(const key of ['frame','bindings','queue','seed'])assert.ok(!(key in seat));
  assert.equal(m.displayAction(1,{op:'follow',dir:1}),undefined);
  assert.equal(m.displayAction(4,{op:'follow',dir:1}),'changed');
  const loaded={op:'loaded',revision:1};
  for(let n=1;n<=3;n++)m.displayAction(n,loaded);
  m.advance(200);
  assert.equal(m.publicView(200).phase,'loading');
  m.displayAction(4,loaded);m.advance(300);m.advance(3300);
  assert.equal(m.publicView(3300).phase,'hunt');
  const input={op:'input',x:0,z:-1,yaw:0,pitch:0,live:true,seq:2};
  m.handleAction(members[0].id,input,3301);
  m.handleAction(members[0].id,{...input,seq:1},3302);
  assert.equal(m.playerView(members[0].id,3303).seq,2);
  m.advance(3450);
  for(let i=0;i<200&&!m.publicView(3450).tick;i++)await wait(10);
  const stopped=m.publicView(3450).tick;
  assert.equal(stopped,9);
  assert.ok(m.publicView(3450).frame!.dogs[0].pose[2]<7.3);
  screens[1].online=false;
  m.presence(members,screens,3450);
  m.advance(9000);
  assert.equal(m.publicView(9000).tick,stopped);
  screens[1].online=true;
  m.presence(members,screens,9100);
  assert.equal(m.publicView(9100).phase,'reconnecting');
  m.displayAction(2,loaded);
  m.presence(members,screens,9200);
  assert.equal(m.publicView(9200).phase,'countdown');
  m.advance(12201);
  assert.equal(m.publicView(12201).phase,'hunt');
  members[2].online=false;m.presence(members,screens,12300);
  assert.equal(m.advance(72300),'expired');
  assert.equal(l.failure,'lostConnection');
});

test('loading failure returns a localized reason instead of leaving the lobby stuck',t=>{
  const {l}=lobby([2]);
  ready(l);
  const m=new ScoutMatch(l,0);
  t.after(()=>m.dispose());
  m.displayAction(1,{op:'failed'});
  assert.equal(m.advance(20),'expired');
  assert.equal(l.failure,'graphicError');
});
