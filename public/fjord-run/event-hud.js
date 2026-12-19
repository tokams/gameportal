import {islandHud} from './island-map.js';
import {kartColors} from './art.js';
import {menuRows} from './language.js';
import {clamp} from './track.js';
import {sprintFinish} from './road.js';

const panel='#141a3c',shade='#242e57';
const delta=n=>(n>0?'+':'')+n+'%';
const time=n=>n===null?'':Math.floor(Math.round(n*1000)/60000)+':'+
  (Math.round(n*1000)%60000/1000).toFixed(3).padStart(6,'0');
const seat=id=>'P'+(id+1);
function button(state,i,n){
  if(state.phase==='routes')return [298,66+i*23,318,21];
  if(state.phase==='menu' && state.island)return [166,75+i*36,308,31];
  if(state.phase==='results'){
    const width=Math.floor(592/n);
    return [26+i*width,287,width-5,32];
  }
  return state.phase==='garage'?[320,75+i*37,304,32]:[166,113+i*40,308,33];
}

export function eventHit(state,x,y) {
  const rows=state.rows;
  for(let row=0;row<rows.length;row++){
    const [l,top,w,h]=button(state,row,rows.length);
    if(x>=l && x<l+w && y>=top && y<top+h)
      return {row,dir:rows[row][1]==='>'?0:x<l+w/2?-1:1};
  }
}

export function createEventHud({t,ink,tile,rect,text,dark,cream,gold,mint,ice,mapPanel}){
  const island=islandHud({t,ink,tile,rect,text,dark,cream,gold,mint,ice});
  const center=(str,x,y,k,c)=>text(str,x,y,k,c,'center');
  const right=(str,x,y,k,c)=>text(str,x,y,k,c,'right');
  const driver=(state,id)=>id<state.count?seat(id):t('bot')+' '+(id+1);
  function flag(x,y){
    for(let j=0;j<3;j++)for(let i=0;i<5;i++)rect(x+i*6,y+j*6,6,6,(i+j)%2?cream:'#424e7a');
  }
  function buttons(state){
    const rows=menuRows(state,t);
    rows.forEach(([label,value],i)=>{
      const [x,y,w,h]=button(state,i,rows.length);
      const active=state.selection===i,c=active?dark:cream;
      tile(x,y,w,h,active?mint:shade,3);
      if(state.phase==='results'){
        const size=12*label.length<=w-6?2:1;
        return center(label,x+w/2,y+(size===2?9:13),size,c);
      }
      text(label,x+11,y+9,2,c);
      right(value==='>'?value:'< '+value+' >',x+w-11,y+9,2,active?dark:gold);
    });
  }
  function garage(state){
    const {editor}=state,{kmh,launch,grip}=state.seats[editor].build;
    const color=kartColors[editor];
    tile(12,16,278,55,dark);
    flag(26,26);
    text(t(state.mode),70,29,2);
    const course=state.sim.road.course;
    const info=state.roam?t('roamHint'):course?state.island.name+' / '+(course.length*course.laps/1000).toFixed(2)+' KM / '+t('karts'):
      t(state.straight?'sprintInfo':'circuitInfo');
    text(info,26,54,1,mint);
    tile(12,290,278,57,dark);
    text(kmh+' KM/H',25,308,3,gold);
    [[launch,'launch'],[grip,'handling']].forEach(([v,label],i)=>{
      text(t(label),177,303+21*i,1,ice);
      right(delta(v),279,303+21*i,1,v>0?mint:v<0?gold:cream);
    });
    rect(302,0,338,360,panel);
    rect(302,0,4,360,color);
    tile(320,23,58,33,color);
    center(seat(editor),349,29,3,dark);
    text(t(editor?'seatTwo':'seatOne'),392,33,2,cream);
    buttons(state);
    center(t('choose'),472,310,1,ice);
    center(t('reverseHint'),472,330,1,mint);
  }
  function panelHeader(label) {
    rect(0,0,640,360,'rgba(6,10,35,.65)');
    tile(12,10,616,338,panel,5);
    flag(30,29);
    text(label,75,31,2);
    right(t('results'),606,31,2,mint);
    rect(30,57,578,2,shade);
  }
  function standings(state){
    const {rows,order}=state.event;
    for(const [key,x] of [['place',75],['driver',209],['elapsed',406],['bestLap',589]])
      right(t(key),x,68,1,ice);
    order.forEach((id,i)=>{
      const y=87+i*24,{time:finish,best}=rows[id],local=id<state.count;
      tile(30,y-5,578,22,local?'#374578':i%2?shade:dark,2);
      rect(96,y,14,14,kartColors[id]);
      right(i+1,64,y,2,i?ice:gold);
      text(driver(state,id),127,y,2,local?gold:cream);
      right(finish===null?t('dnf'):time(finish),406,y,2,local?mint:cream);
      right(time(best),589,y,2,local?mint:ice);
    });
  }
  function splits(state){
    const {rows}=state.event;
    const stats=[['reaction',t('reaction')],['sixty','0-60 KM/H'],['ninety','0-90 KM/H'],
      ['speed',t('atLine')],['time',t('elapsed')]];
    const x=id=>state.count===1?473:341+id*176;
    for(const {id} of rows){
      const {body,tyre}=state.seats[id].build;
      center(seat(id),x(id),74,3,kartColors[id]);
      center(t(body)+' / '+t(tyre),x(id),104,1,ice);
    }
    stats.forEach(([key,name],i)=>{
      const y=128+i*31;
      tile(30,y-6,578,26,i%2?dark:shade);
      text(name,46,y,2);
      const best=Math.min(...rows.map(row=>row[key]??Infinity));
      rows.forEach((row,j)=>{
        const v=row[key],win=rows.length===2 && v===best && v!==rows[1-j][key];
        const c=win && (key==='sixty' || key==='reaction')?mint:win && key==='time'?gold:cream;
        const label=v===null?key==='time'?t('dnf'):'':key==='speed'?v.toFixed(1)+' KM/H':v.toFixed(3)+' S';
        center(label,x(j),y,2,c);
      });
    });
  }
  function overlay(state,id,car){
    const h=360/state.panes,row=state.event.rows[id],color=kartColors[id];
    const finished=row.time!==null;
    tile(10,9,136,25);
    rect(13,34,130,2,color);
    text(seat(id),18,15,2,color);
    right(Math.round(car.speed*3.6)+' KM/H',138,15,2);
    if(state.roam) {
      island.track(state,car,h);
      const label=t(car.recovery>0?'backRoad':state.location(car)),width=label.length*12+22;
      tile(630-width,9,width,25);
      right(label,619,15,2,car.recovery>0?gold:cream);
      if(state.clock<6) {
        tile(195,h-27,250,18);
        center(t('roamHint'),320,h-22,1,ice);
      }
      return;
    }
    tile(506,9,124,25);
    right(time(row.time??state.clock),618,15,2);
    if(state.straight){
      tile(166,9,320,25);
      rect(177,18,222,6,shade);
      rect(177,18,Math.round(clamp(car.s/sprintFinish,0,1)*222),6,mint);
      right(Math.floor(clamp(car.s,0,sprintFinish))+' M',475,15,2);
      if(row.dnf || finished){
        tile(204,47,232,27);
        center(row.dnf?t('dnf')+' / '+t('retryHint'):t('finish')+' '+time(row.time),320,54,2,row.dnf?gold:mint);
      }
    }else{
      if(state.island)island.track(state,car,h);
      else mapPanel(car,h,state.racers);
      tile(478,h-34,152,25);
      const {laps,course}=state.event;
      const label=course && !course.loop?Math.max(0,Math.ceil(course.length-car.s))+' M':t('lap')+' '+Math.min(laps,car.laps+1)+'/'+laps;
      center(label,554,h-28,2);
      tile(554,41,76,26);
      center(row.rank+'/8',592,47,2,finished?gold:cream);
      if(finished){
        tile(153,9,346,25);
        center(t('watch')+' < '+driver(state,car.id)+' >',326,15,2,mint);
        if(state.remaining!==null) {
          tile(177,h-34,286,25);
          center(state.remaining+' S / '+t('skipBots'),320,h-28,2,gold);
        }
      }else if(car.recovery>0 || row.finalUntil>state.clock){
        tile(150,9,352,25);
        center(t(car.recovery>0?'recovered':'finalLap'),326,15,2,gold);
      }
    }
    if(state.lights){
      const go=state.lights==='go';
      const x=state.straight?90:320,y=Math.round(h*.33);
      tile(x-80,y-12,160,50,dark,6);
      center(go?t('go'):state.lights,x,y,4,go?mint:cream);
      for(let i=0;i<3;i++)rect(x-69+i*48,y+34,42,4,go?mint:i<=3-state.lights?'#ff5965':shade);
    }
    if(state.clock<2){
      const label=t('eventHint')+' / '+t(state.seats[id].auto?'auto':id?'seatTwo':'gas');
      tile(219,h-25,202,17);
      center(label,320,h-20,1,ice);
    }
  }
  return state=>{
    if(state.phase==='routes')return island.select(state);
    if(state.phase==='garage')return garage(state);
    if(state.phase==='results'){
      panelHeader(t(state.mode));
      if(state.straight)splits(state);
      else standings(state);
      buttons(state);
      center(t('resultsHint'),320,330,1,ice);
      return;
    }
    state.views.forEach((car,id)=>{
      ink.save();ink.translate(0,id*180);
      overlay(state,id,car);
      ink.restore();
    });
    if(state.panes===2)rect(0,179,640,2,dark);
    if(state.island)island.diagnostics(state);
    if(state.phase==='menu'){
      rect(0,0,640,360,'rgba(6,10,35,.65)');
      tile(150,state.island?23:58,340,state.island?313:229,panel);
      center(t('paused'),320,state.island?38:75,3,gold);
      buttons(state);
    }
  };
}
