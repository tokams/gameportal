import {block,truss,hook,pad} from './sprites.js';

export function drawCrane(g,settings,t){
 const cx=117
 g.clearRect(0,0,234,240);g.imageSmoothingEnabled=false
 function put(fn,x,y,...args){g.save();g.translate(Math.round(x),Math.round(y));fn(g,...args);g.restore()}
 put(truss,9,1);put(pad,81,229)
 const frag=settings.variant==='breakaway',mix=settings.mode==='mixed'
 let y=229
 for(let j=0;j<5;j++){
  const shape=mix?['girder','cabin','crate','girder','cabin'][j]:'cabin',w={girder:96,cabin:72,crate:48}[shape]
  y-=({cabin:24,girder:18,crate:36}[shape])
  const ww=frag?Math.min(w,76-j*7):w,xx=cx-ww/2+[0,-4,1,2,0][j]*(frag?.5:1)
  g.save();g.translate(Math.round(xx),y);g.scale(ww/w,1);block(g,shape,[1,3,5,2,6][j]);g.restore()
 }
 const x=cx+Math.sin(t*1.65)*46,h=55-12*Math.sin(t*1.65)**2
 g.strokeStyle='#c0cbf7';g.lineWidth=1.4;g.beginPath();g.moveTo(cx,21);g.lineTo(x,h-13);g.stroke()
 put(hook,x-7,h-21)
 const width=frag?48:72
 for(let sign of [-1,1]){g.beginPath();g.moveTo(x,h);g.lineTo(x+sign*(width/2-1),h+13);g.strokeStyle='#ffcc71';g.stroke()}
 g.save();g.translate(Math.round(x-width/2),Math.round(h+13));g.scale(width/72,1);block(g,'cabin',0);g.restore()
 g.shadowColor='#64fff0';g.shadowBlur=8;g.fillStyle='#91fff7';g.fillRect(cx-17,y-2,34,2)
 for(let a=0;a<5;a++)g.fillRect(cx-5+a,y-10+a,10-a*2,1);g.shadowBlur=0
}
