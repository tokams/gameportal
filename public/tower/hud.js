import {countdown} from '../ui.js';
import {ink} from './sprites.js';
import {SHAPES,loadWidth} from './geometry.js';
import {palette,text,rect,panel,light,star,icon,face,title,city,cutSprite,landscape} from './scene.js';

const {mint,gold,white,soft,red,plate,rim}=palette;
const compact=(name,n)=>name.length>n?name.slice(0,n-1)+'…':name;
const sign=n=>n<0?'−'+(-n):'+'+n;
const upper=(s,v)=>s.toLocaleUpperCase(v.locale);
const player=(v,slot)=>v.rows.find(r=>r.slot===slot);
const round=(s,tr)=>upper(tr('round',{current:String(s.round),total:String(s.settings.rounds)}),s);

export function labels(t,locale){
  const tr=(key,args)=>t('tower.'+key,args);
  const decimal=(n,digits)=>n.toFixed(digits).replace('.',locale==='pl'?',':'.');
  const width=n=>tr('meter',{value:decimal(n,2)});
  const units=n=>tr('meter',{value:decimal(n,Math.abs(n-Math.round(n))<=.01?0:2)});
  const score=(row,average)=>!row.attempts?'—':average?decimal(row.points/row.attempts,1):String(row.points);
  return {t,tr,width,units,score};
}

function reason(s,tr){
  const {kind,points,lost}=s.result;
  if(kind==='placement')return points===100?tr('perfect'):tr('accuracy',{percent:String(points)});
  if(kind==='collapse')return tr('lost',{count:lost});
  return tr(s.fracture?.keptWidth===0?'crumbled':kind);
}

export function drawLobby(c,v,{tr}){
  const {variant,limit}=v.settings;
  const cut=variant==='breakaway';
  title(c,118,33,upper(tr('title'),v).split(' '),.75);
  text(c,tr(cut?'breakawayRules':'tagline'),118,93,7.3,white,'center',false,200,1);
  panel(c,241,230,192,22,plate,rim,3);
  if(v.setup.adjusted)text(c,tr('limitChanged',{height:String(limit)}),337,241,7,gold,'center',false,180);
  else {
    text(c,'100%',260,241,8,gold,'center',true);
    text(c,tr(cut?'breakawayTip':'tip'),280,241,6.7,white,'left',false,146);
  }
}

function heightGauge(c,s,{tr,width,units}){
  const x=20,y=226;
  light(c,50,210,58,'#0b1233e0');
  if(s.settings.variant==='breakaway'){
    const w=s.roof.width;
    panel(c,16,158,86,25,plate,rim,3,.6);
    text(c,tr('roof'),22,166.5,6.9,soft);
    text(c,width(w),96,166.5,7.5,gold,'right');
    rect(c,22,174,74,3,'#3e456c');
    const span=74*Math.min(1,w/3);
    rect(c,59-span/2,174,span,3,gold);
    rect(c,59-span/2,173,1,5,white);rect(c,58+span/2,173,1,5,white);
  }
  for(let i=0;i<11;i++)rect(c,x,y+6-i*4,i%5===0?8:4,1,i%5===0?'#c5d0fb':'#7c91ce');
  rect(c,x-1,y-17,10,1.5,mint);rect(c,x+9,y-18,2,3,mint);
  text(c,upper(tr('height'),s),35,y-31,6.2,soft);
  text(c,units(s.roof.y),35,y-16,15,white,'left',true,60,1.2);
  text(c,tr('peakShort')+'  '+units(s.peak),35,y-1,7,mint,'left',false,68,1);
  if(s.settings.limit)text(c,tr('goal')+'  '+units(s.settings.limit),35,y+10,7,gold,'left',false,68,1);
}
function scores(c,s,{tr,score}){
  const x=377,y=50,rows=s.rows.filter(r=>!r.departed),avg=s.settings.limit!==null;
  panel(c,x,y,87,27+rows.length*18.4,plate,'#3d5082',4,.8);
  icon(c,'trophy',x+7,y+7,1,gold);
  text(c,tr(avg?'average':'points'),x+23,y+12,8.9,white,'left',true,60);
  rows.forEach((r,j)=>{
    const cy=y+31+18.4*j,current=r.slot===s.p;
    if(current){
      panel(c,x+3,cy-8.5,81,17,'#184049',mint,2,.7);
      rect(c,x+3,cy-5.5,1.4,11,mint);
    }else if(j>0)rect(c,x+8,cy-9.3,71,.36,'#384574');
    face(c,r.avatar,x+13,cy,14.5);
    text(c,compact(r.name,9),x+23,cy+.6,7.35,current?mint:white,'left',false,33);
    text(c,score(r,avg),x+78,cy+.6,7.7,r.points<0?red:current?mint:gold,'right',false,20);
  });
}

export function drawHud(c,s,labels){
  const {tr,width}=labels,x=17,cut=s.settings.variant==='breakaway',builder=player(s,s.p);
  if(cut){
    icon(c,'bolt',18,34,.75,gold);
    text(c,upper(tr('breakaway'),s),26,37.5,6.6,gold,'left',false,77,1);
  }
  panel(c,x,13,86,17,plate,rim,3,.7);icon(c,'flag',x+7,17,.95,gold);
  text(c,round(s,tr),x+22,22,8,white,'left',false,60);
  text(c,upper(tr('builder'),s),x+1,51,6.9,mint,'left',false,94,1);
  face(c,builder.avatar,x+13,70,30);
  text(c,compact(builder.name,10),x+32,71,16,white,'left',true,65,1.4);
  const remain=s.remaining;
  if(s.phase==='aim'||s.phase==='count'){
    const tint=remain<3?red:mint;
    icon(c,'clock',x+1,94,.95,tint);
    text(c,tr('time',{remaining:String(Math.ceil(remain))}),x+13,99,8.2,white);
    panel(c,x+33,96,51,5,'#101936','#7585b7',1,.55);rect(c,x+34,97,49*remain/s.duration,3,tint);
  }else text(c,tr(s.phase==='fall'?'fall':'done'),x+1,98,8,mint);
  if(s.next!=null){
    const next=player(s,s.next);
    rect(c,x,114,84,.45,'#8596c986');
    text(c,upper(tr('next'),s),x+1,125,6,soft);
    face(c,next.avatar,x+8,139,17);text(c,compact(next.name,8),x+20,139,8.6,white,'left',false,29);
    const a=cutSprite(s.nextShape,next.slot,true,loadWidth(s.nextShape,s.roof.width,cut));
    const scale=cut ? .25 : 24/a.width;
    c.drawImage(a,x+63-a.width*scale/2,139-a.height*scale/2,a.width*scale,a.height*scale);
  }
  scores(c,s,labels);
  heightGauge(c,s,labels);
  if(s.phase==='count')text(c,String(Math.max(1,countdown(3000-s.turnT*1000))),240,91,38,white,'center',true,80,3);
  if(s.phase==='feedback'){
    const {kind,points}=s.result,ok=kind==='placement',tint=ok?mint:red;
    const yy=68+Math.max(0,1-s.turnT*6)*5;
    panel(c,192,yy-22,96,47,plate,tint,5,1.2);
    text(c,sign(points),240,yy-4,22,tint,'center',true,88,1.5);
    text(c,reason(s,tr),240,yy+14,8.3,white,'center',false,86);
    for(const i of [-1,1])star(c,240+55*i,yy-3,2,tint);
    if(cut&&ok){
      panel(c,192,yy+26,96,15,plate,rim,3,.7);
      text(c,width(s.target.width)+'  →  '+width(s.roof.width),240,yy+33.6,7.6,gold,'center',false,90);
    }
    if(s.end==='height')star(c,240,32,5,gold);
  }
  if(s.paused){
    panel(c,115,108,250,42,plate,rim,5);
    text(c,tr('pause'),240,120,12,gold,'center',true);
    text(c,s.waitingFor?tr('reconnect',{name:s.waitingFor}):labels.t('tvAway'),240,138,8,white,'center',false,230);
  }
}

export function drawResults(c,s,{tr,units,score}){
  const winners=s.rows.filter(r=>r.rank===1);
  const list=winners.map(r=>compact(r.name,12));
  const h=Math.max(0,...s.frames.map(f=>f.y+SHAPES[f.shape].height));
  const spread=Math.max(1,...s.frames.map(f=>Math.abs(f.x)+SHAPES[f.shape].width/2));
  const scale=Math.min(1,94/Math.max(1,h*24),88/(spread*24));
  c.save();c.beginPath();c.rect(10,124,183,111);c.clip();c.translate(111,228);c.scale(scale,scale);
  city(c,s.frames,{x:0,y:0},s.owners,null);c.restore();
  text(c,upper(tr(winners.length>1?'tie':'winner'),s),111,24,8,gold,'center',false,120,1);
  const size=Math.min(51,180/winners.length);
  winners.forEach((r,i)=>face(c,r.avatar,111+size*(i-(winners.length-1)/2),58,size));
  if(list.length<=2)text(c,list.join(' · '),111,95,19,white,'center',true,187,1.5);
  else {
    const mid=Math.ceil(list.length/2);
    text(c,list.slice(0,mid).join(' · '),111,87,10,white,'center',true,182,1);
    text(c,list.slice(mid).join(' · '),111,101,10,white,'center',true,182,1);
  }
  text(c,tr('peak')+'  '+units(s.peak),111,117,8,mint,'center');
  panel(c,31,235,160,18,plate,rim,3,.5);
  text(c,tr(s.end==='height'?'reached':'complete'),111,244,7,gold,'center',false,150);
  panel(c,204,18,259,197,plate,rim,4,.8);
  text(c,tr('results'),218,34,12,white,'left',true);
  const xs=[217,315,349,382,413,448];
  ['player','attempts','best','damage','pts','averageShort'].forEach((key,i)=>text(c,tr(key),xs[i],52,6.5,soft,i?'right':'left'));
  s.rows.forEach((r,j)=>{
    const y=69+j*18.2;
    if(r.rank===1)panel(c,210,y-8,247,16,'#3c3241',gold,2,.55);
    text(c,r.rank??'—',218,y,7.5,r.rank===1?gold:soft);
    face(c,r.avatar,236,y,15);text(c,r.name,248,y,8,white,'left',false,38);
    if(r.departed)text(c,tr('left'),448,y,7,soft,'right');
    else [r.attempts,r.best+'%',r.knocked,r.points,score(r,true)].forEach((v,i)=>
      text(c,v,xs[i+1],y,7.45,i===(s.settings.limit?4:3)?mint:white,'right',false,29));
  });

}

export function drawPhone(c,s,{t,tr,width},ready){
  const me=s.rows.find(r=>r.id===s.self),builder=player(s,s.p),waiting=me.slot!==s.p;
  const ended=s.phase==='scores',active=s.phase==='feedback'&&!waiting,ok=s.result?.kind==='placement';
  const cut=s.settings.variant==='breakaway';
  c.imageSmoothingEnabled=false;
  c.drawImage(landscape,150,0,131,270,0,0,144,296);
  rect(c,0,0,144,296,'#080e3370');
  face(c,me.avatar,17,20,21);
  text(c,me.name,30,19.5,9,white,'left',true,60);
  text(c,tr('total',{points:String(me.points)}),134,20,8,gold,'right',false,42);
  rect(c,9,35,126,.4,'#5d72a9');
  text(c,ended?upper(tr('results'),s):round(s,tr),72,53,6.7,soft,'center');
  const heading=s.paused?tr('pause'):ended?tr('over'):waiting?
    s.place===1?tr('youNext'):s.place?tr('queue',{place:String(s.place)}):tr('finish'):
    active?sign(s.result.points):s.phase==='fall'?tr('fall'):tr('yourTurn');
  text(c,heading,72,71,14,active&&!ok?red:mint,'center',true,130,1);
  if(!ended){
    const shape=waiting?s.upcoming:s.shape;
    if(shape){
      const w=waiting?loadWidth(shape,s.roof.width,cut):active&&ok?s.fracture?.keptWidth??s.width:s.width;
      const a=cutSprite(shape,me.slot,active&&ok,w);
      c.drawImage(a,72-a.width/4,100-a.height/4,a.width/2,a.height/2);
    }
    const note=s.paused&&s.waitingFor?tr('reconnect',{name:s.waitingFor}):active?reason(s,tr):
      waiting?tr('now',{name:builder.name}):tr(shape)+(cut?'  ·  '+width(s.width):'');
    text(c,note,72,120,7,white,'center',false,134);
  }else text(c,'#'+me.rank,72,107,20,gold,'center',true);
  if(ready){
    const frac=s.remaining/s.duration;
    rect(c,14,134,98,3,'#47567e');rect(c,14,134,98*frac,3,frac>.3?mint:red);
    text(c,tr('time',{remaining:String(Math.ceil(s.remaining))}),130,136,7,white,'right');
  }
  panel(c,12,153,120,77,ready?'#157e7d':'#11183c',ink,9,1.5);
  panel(c,12,149,120,76,ready?mint:'#344572',ready?'#cbfff3':'#6575ad',9,1.5);
  if(ready)icon(c,'arrow',64,164,1.6,'#0c3449');
  else face(c,waiting&&!ended?builder.avatar:me.avatar,72,170,25);
  const label=ready?upper(tr('drop'),s):tr(ended?'finish':waiting?'wait':active?'result':'hold');
  text(c,label,72,200,ready?19:13,ready?'#0b2947':soft,'center',true,107);
  text(c,cut?tr('breakaway'):ready?tr('controls'):t('watch'),72,246,7,cut?gold:white,'center');
  return heading;
}
