import {ink,PPU,paints,block,pad,hook,truss,sprite} from './sprites.js';
import {SHAPES,swing,tierWidth} from './geometry.js';

const palette={mint:'#60ffd3',gold:'#ffce58',white:'#fff9e8',soft:'#c5cafa',red:'#ff807f',dark:'#111436'};
const {mint,gold,white}=palette;
const shapeKeys=['cabin','girder','crate','house'];
const stamp={};
const buffer=(w,h)=>{const b=document.createElement('canvas');b.width=w;b.height=h;return b};
const landscape=buffer(480,270),pixelScene=buffer(480,312),skyBuffer=buffer(480,270);
const pix=pixelScene.getContext('2d');
const motionQuiet=matchMedia('(prefers-reduced-motion: reduce)');
const avatars=new Image();
let loading;
export function loadArt(){return loading??=loadAssets();}
async function loadAssets(){
  const bg=new Image();
  bg.src='/tower/night-valley.png';
  avatars.src='/avatars.png';
  await Promise.all([bg.decode(),avatars.decode(),document.fonts.load('400 28px Titan'),document.fonts.load('900 20px Nunito')]);
  const ctx=landscape.getContext('2d');
  ctx.drawImage(bg,0,0,480,270);
  for(let i=0;i<8;i++){
    for(const k of shapeKeys)for(const lit of [true,false]){
      const spec=SHAPES[k];
      stamp[k+i+lit]=sprite(block,PPU*spec.width,PPU*spec.height,k,i,lit);
    }
  }
  stamp.pad=sprite(pad,72,9);
  stamp.hook=sprite(hook,16,22);
  stamp.truss=sprite(truss,216,22);
}
function text(c,s,x,y,size,color=white,align='left',title=false,max=1000,shadow=0){
  c.save();c.font=(title?'400 '+size+'px Titan':'900 '+size+'px Nunito');c.textAlign=align;c.textBaseline='middle';
  if(shadow){c.fillStyle='#090e2adb';c.fillText(s,x,y+shadow,max)}
  c.fillStyle=color;c.fillText(s,x,y,max);c.restore();
}
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function panel(c,x,y,w,h,color='#101538ef',outline='#59629b',d=3,b=1){
  function layer(x,y,w,h,d,col){
    rect(c,x+d,y,w-d*2,h,col);rect(c,x,y+d,d,h-d*2,col);rect(c,x+w-d,y+d,d,h-d*2,col);
    if(d>1){for(let dx of [x+d/2,x+w-d]){rect(c,dx,y+d/2,d/2,d/2,col);rect(c,dx,y+h-d,d/2,d/2,col)}}
  }
  if(b)layer(x,y,w,h,d,outline);
  layer(x+b,y+b,w-2*b,h-2*b,Math.max(d-b*.4,1),color);
}
function light(c,x,y,r,col){
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,col);glow.addColorStop(1,col.slice(0,7)+'00');
  rect(c,x-r,y-r,r*2,r*2,glow);
}
function star(c,x,y,n,col){
  rect(c,x-n,y,2*n+1,1,col);rect(c,x,y-n,1,2*n+1,col);
  if(n>=2)rect(c,x-1,y-1,3,3,col);
  rect(c,x,y,1,1,'#fffdea')
}
function icon(c,type,x,y,s=1,color=gold){
  const glyph={
    trophy:['..#######..','###########','#.#######.#','.#########.','...#####...','....###....','.....#.....','....###....','...#####...'],
    arrow:['....##....','....##....','....##....','....##....','##..##..##','.########.','..######..','...####...','....##....'],
    flag:['######...','#########','#..######','#..######','#####.###','#......##','#........','#........','#........'],
    clock:['...###...','.##...##.','.#..#..#.','#...#...#','#...##..#','#.....#.#','.#.....#.','.##...##.','...###...'],
    bolt:['....##.','...###.','..###..','.######','#####..','..##...','.##....','.#.....'],
  }[type];
  glyph.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==='#')rect(c,x+i*s,y+j*s,s+.03,s+.03,color)}));
}
function face(c,id,x,y,n){
  const w=avatars.naturalWidth/6,h=avatars.naturalHeight/4;
  c.imageSmoothingEnabled=false;
  c.drawImage(avatars,(id%6)*w,Math.floor(id/6)*h,w,h,x-n/2,y-n/2,n,n);
}
function line(c,x,y,u,v,w,col){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))));
  for(let i=0;i<=n;i++)rect(c,Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),w,w,col);
}
function skyline(c,t){
  c.imageSmoothingEnabled=false;c.drawImage(landscape,0,0);
  for(let i=0;i<80;i++){
    const x=5+(i*277%467), y=(i*i*83+35*i)%160;
    const k=.52+.4*Math.sin(i*76+t*1.8);
    c.globalAlpha=k;if(i%9===0){star(c,x,y,i%2?2:1,i%4?'#ccf8fc':'#ffe095')}
    else rect(c,x,y,1,1,i%5?'#9ab0ee':'#fff68c');
  }
  c.globalAlpha=1;
}
function drawWinch(c,x,hx,hy,shape,p,bottom,load=true,width=SHAPES[shape].width){
  // HX + HY locate the bottom eye of the hook.
  hx=Math.round(hx);hy=Math.round(hy);x=Math.round(x);
  const w=Math.round(width*PPU),h=SHAPES[shape].height*PPU;
  const sy=bottom-h;
  if(load) for(const s of [-1,1]){
    const end=hx+s*Math.max(1,Math.round(roofSpan(shape,width)*PPU/2-Math.min(5,width*3)));
    line(c,hx-1,hy-1,end-1,sy-1,3,ink);line(c,hx,hy,end,sy,1,'#eec694');rect(c,end-2,sy-2,5,3,ink);rect(c,end-1,sy-2,3,1,'#ffdf6f')
  }
  line(c,x-1,8,hx-1,hy-18,4,ink);
  line(c,x,8,hx,hy-18,2,'#535d8d');line(c,x,8,hx,hy-18,1,'#c4cbe6');
  c.drawImage(stamp.truss,x-108,-2);
  light(c,x-105,12,9,'#ff65558c');light(c,x+104,12,9,'#ff65558c');
  if(hy>4)c.drawImage(stamp.hook,hx-8,hy-20);
  if(load){c.drawImage(cutSprite(shape,p,false,width),Math.round(hx-w/2),Math.round(sy));
    const y=Math.round(sy+h/2);light(c,hx,y,12,'#ffbf4d77');rect(c,hx-1,y-1,2,2,'#fffcc2')}
}
function drawTarget(c,x,y,w,t){
  x=Math.round(x);y=Math.round(y);w=Math.round(w);
  light(c,x,y,15,'#36f9c785');rect(c,x-Math.floor(w/2),y-1,w,1,'#56ffd0');
  const stripe=Math.max(2,Math.round(w*.06));
  rect(c,x-Math.floor(stripe/2),y-2,stripe,3,'#efffe9');
  for(const i of [-1,1]){const a=x+i*(w/2);rect(c,a-1,y-3,2,4,mint);rect(c,a-1,y-3,2,1,white)}
  const a=y-8-Math.round(Math.cos(t*3));
  for(let i=0;i<5;i++)rect(c,x-4+i,a+i,9-2*i,1,i<1?'#deffed':mint);
}
function drawPad(c,x,y){
  const left=x-36;c.drawImage(stamp.pad,left,y);
  for(let h=9;h<=135;h+=14){
    rect(c,left+6,y+h,60,14,ink);rect(c,left+10,y+h,52,10,'#242345');rect(c,left+10,y+h,52,1,'#625474');
    for(let i=0;i<5;i++){rect(c,left+11+10*i,y+h+2,2,5,'#4a426b');rect(c,left+12+10*i,y+h+2,1,4,'#71687c')}
  }
  for(let s of [left+1,left+63]){rect(c,s,y+9,8,130,ink);rect(c,s+1,y+9,6,130,'#424871');rect(c,s+2,y+9,1,130,'#8c8da3')}
}
function city(c,frames,cam,owners,dropId){
  const px=v=>Math.round(cam.x+v*PPU),py=v=>Math.round(cam.y-v*PPU);
  if(cam.y<270)drawPad(c,px(0),py(0));
  for(let b of frames){
    const x=px(b.x),y=py(b.y),spec=SHAPES[b.shape],w=Math.round((b.width??spec.width)*PPU),h=spec.height*PPU;
    if(c===pix && (y>312+h||y<-h))continue;
    c.save();c.translate(x,y);c.rotate(-b.angle);c.drawImage(cutSprite(b.shape,owners[b.id],b.id!==dropId,b.width??spec.width),-Math.floor(w/2),-h);c.restore();
    if(b.id!==dropId && b.shape==='cabin')for(let n of [-1,1])light(c,x+n*Math.min(16,w/4),y-13,Math.min(14,w/2),'#ffd25623');
  }
}
function title(c,x,y,words,big=1){
  const one=words.length===2;
  c.save();c.translate(x,y);c.scale(big,big);c.rotate(-.045);
  for(let i=0;i<words.length;i++){
    const s=one?(i?38:28):36, by=one?(i?15:-14):0;
    c.textAlign='center';c.textBaseline='middle';c.font='400 '+s+'px Titan';c.lineJoin='round';
    c.lineWidth=5;c.strokeStyle=ink;c.strokeText(words[i],0,by+2,166);c.strokeText(words[i],0,by,166);
    text(c,words[i],0,by+2.5,s,i||!one?'#bb5029':'#5ba3c1','center',true,166);
    const g=c.createLinearGradient(0,by-15,0,by+14);g.addColorStop(0,i||!one?'#fff5a8':'#ffffff');g.addColorStop(1,i||!one?'#ffab39':'#bff6ff');
    text(c,words[i],0,by,s,g,'center',true,166);
  }
  star(c,-86,-7,2,gold);star(c,85,4,2,mint);star(c,-80,3,1,mint);star(c,79,-7,1,gold);
  c.restore()
}
function worldArt(view,s){
  const {time,phase,cam,aim,shape,p,frames,owners,seq,turnT}=s;
  pix.clearRect(0,0,480,312);
  const bgC=skyBuffer.getContext('2d');
  skyline(bgC,motionQuiet.matches?0:time);view.imageSmoothingEnabled=false;
  if(phase==='lobby'){
    view.save();view.translate(480,0);view.scale(-1,1);view.drawImage(skyBuffer,0,0);view.restore()
  }else view.drawImage(skyBuffer,0,0);
  if(phase==='scores')return;
  if(phase==='lobby'){
    const x=332;
    if(s.settings.variant==='breakaway'){
      previewCuts(pix,x,time);view.drawImage(pixelScene,0,0);return
    }
    const art=['cabin','cabin','girder','house','cabin','cabin'];
    let y=275;for(let i=0;i<art.length;i++){
      let a=stamp[art[i]+[5,7,1,3,2,6][i]+true];y-=a.height;
      pix.drawImage(a,x+[-7,-3,2,5,-3,0][i]-a.width/2,y);
    }
    drawTarget(pix,x,y,72,time);
    const dx=Math.round(43*Math.sin(.95*time-.81)),hy=54-Math.round(Math.abs(dx)*.12);

    for(let i=0;i<5;i++)star(pix,x+[46,58,-50,-46,73][i],y+[48,-20,26,-54,12][i],i%2?1:2,i%2?mint:gold)
    drawWinch(pix,x,x+dx,hy,'cabin',0,hy+44);
  }else{
    const yGoal=cam.y-s.settings.limit*PPU;
    if(s.settings.limit&&yGoal>18&&yGoal<=174){
      for(let i=110;i<366;i+=7)rect(pix,i,Math.round(yGoal),4,1,'#ffdf72bb');
      icon(pix,'flag',109,Math.round(yGoal-9),1,gold)
    }
    city(pix,frames,cam,owners,phase==='fall'?seq:null);
    if(s.fracture)fractureArt(pix,s.fracture,s.crackAge,cam,p);
    const x=240, y=174;
    if(phase==='aim'||phase==='count'){
      const {offset,bottom}=swing(aim);
      const b=y-bottom*PPU;
      drawTarget(pix,x,y,PPU*s.target.width,motionQuiet.matches?0:time);
      drawWinch(pix,x,x+offset*PPU,b-SHAPES[shape].height*PPU-19,shape,p,b,true,s.width);
    } else if(phase==='fall'||phase==='feedback'){
      let {offset,bottom}=swing(aim);
      const t=phase==='fall'?Math.min(1,turnT*2.6):1;
      drawWinch(pix,x,x+offset*PPU*(1-t),Math.max(2,(y-bottom*PPU-SHAPES[shape].height*PPU-19)*(1-t)),shape,p,0,false);
      if(phase==='feedback' && s.result.kind==='placement'){
        const con=s.contact;
        const x1=Math.round(cam.x+PPU*con.x),y1=Math.round(cam.y-PPU*con.y),x2=x1+Math.round(PPU*con.offset);
        rect(pix,x1-1,y1,3,5,mint);rect(pix,x2-1,y1-5,3,5,gold);
        rect(pix,Math.min(x1,x2),y1,Math.abs(x1-x2),1,white);
        if(!motionQuiet.matches)for(let i=0;i<16;i++){
          const a=i*.8,n=turnT*1.7;
          pix.globalAlpha=Math.max(0,1-n);
          star(pix,Math.round(x2+Math.cos(a)*(18+n*40)),Math.round(y1-16+Math.sin(a)*18-n*18+22*n*n),1,i%2?gold:mint)
        }pix.globalAlpha=1
      }
    }
  }
  view.imageSmoothingEnabled=false;
  if(phase==='lobby')view.drawImage(pixelScene,0,0);
  else view.drawImage(pixelScene,30,0,420,273);
}


// Width-specific timberwork and deterministic, purely cosmetic falling chunks.
const cutCache=new Map();
const roofSpan=(k,w)=>tierWidth(w,SHAPES[k].width,SHAPES[k].roof);

// Draw frames, mullions and end caps again at the retained dimension. This keeps
// window sizes and corner details legible as the silhouette gets narrower.
function cutSprite(k,i,lit,width){
  const native=stamp[k+i+lit],w=Math.min(native.width,Math.max(1,Math.round(width*PPU)));
  if(w===native.width)return native;
  const key=k+'-'+i+'-'+Number(lit)+'-'+w;
  if(cutCache.has(key))return cutCache.get(key);
  const dst=buffer(w,native.height),g=dst.getContext('2d');
  const [lightColor,base,shadow,trim]=paints[i],dark='#161a3b',iron='#444e73';
  const b=(x,y,W,H,color)=>{if(W>0&&H>0)rect(g,Math.round(x),y,W,H,color)};
  function windowPane(x,y,W,H){
    b(x,y,W,H,dark);b(x+1,y+1,W-2,H-2,lit?'#ffb337':'#365796');
    b(x+1,y+1,W-2,Math.floor((H-2)/2),lit?'#ffec97':'#789bcd');
    if(W>6)b(x+(W>>1),y+1,1,H-2,lit?'#6c3033':dark);
    b(x+1,y+(H>>1),W-2,1,lit?'#713036':dark);
    b(x,y+H,W,1,trim);
  }
  function tier(left,y,W,h,kind){
    g.save();g.translate(left,y);
    b(0,0,W,h,ink);b(1,1,W-2,h-2,shadow);b(1,2,W-2,h-5,base);
    for(let j=5;j<h-3;j+=4)b(1,j,W-2,1,shadow);
    b(1,1,W-2,1,trim);b(1,2,W-2,1,lightColor);b(1,h-3,W-2,1,lightColor);
    const rail=W>=16?2:1;
    for(const x of [1,W-1-rail]){
      b(x,3,rail,h-6,lightColor);b(x,3,1,1,trim);b(x,h-5,1,1,shadow);
    }
    if(kind==='girder'||kind==='crate'){
      const segments=kind==='crate'?1:Math.max(1,Math.floor((W-6)/12));
      if(kind==='girder')b(3,4,W-6,h-8,dark);
      if(W>9)for(let u=0;u<segments;u++){
        const l=Math.round(3+(W-8)*u/segments),r=Math.round(3+(W-8)*(u+1)/segments);
        for(let j=0;j<2;j++){
          let a=j?4:h-6,bb=j?h-6:4;
          line(g,l,a,r,bb,2,lightColor);line(g,l,a,r,bb,1,trim);
        }
      }
      b((W>>1)-2,(h>>1)-2,5,5,dark);b((W>>1)-1,(h>>1)-1,3,3,lit?gold:iron)
    }else{
      const count=W>=51?4:W>=32?3:W>=19?2:1;
      const paneW=Math.min(10,Math.floor((W-4)/count)-2);
      const paneH=Math.min(11,h-7);
      for(let u=0;u<count;u++){
        const ww=W<=9?W-4:paneW;
        windowPane(Math.floor((u+.5)*W/count-ww/2),Math.floor((h-paneH)/2)-1,ww,paneH);
      }
    }
    g.restore()
  }
  if(k==='house'){
    const top=Math.round(roofSpan(k,w/PPU)*PPU);
    tier(0,12,w,18,'cabin');tier((w-top)>>1,0,top,13,'cabin')
  }else tier(0,0,w,native.height,k);
  if(!lit){
    const x=w>>1,y=native.height>>1;
    b(x-1,y-2,3,5,dark);b(x-2,y-1,5,3,dark);
    b(x,y-1,1,3,gold);b(x-1,y,3,1,gold);b(x,y,1,1,white)
  }
  if(cutCache.size>=192)cutCache.delete(cutCache.keys().next().value);
  cutCache.set(key,dst);return dst
}
function fractureArt(c,event,age,cam,seat){
  if(!event||age<0||age>1.28)return;
  const f=event,sprite=cutSprite(f.shape,seat,false,f.beforeWidth),W=sprite.width,H=sprite.height;
  const left=Math.max(0,Math.min(W,Math.round(W/2+(f.shift-f.keptWidth/2)*PPU)));
  const right=Math.max(left,Math.min(W,Math.round(W/2+(f.shift+f.keptWidth/2)*PPU)));
  const pieces=f.keptWidth>0?[[0,left,-1],[right,W,1]]:[[0,Math.ceil(W/2),-1],[Math.ceil(W/2),W,1]];
  const [lite,base,shade,hi]=paints[seat];
  c.save();c.translate(Math.round(cam.x+f.x*PPU),Math.round(cam.y-f.y*PPU));c.rotate(-f.angle);
  for(const [l,r,dir] of pieces){
    const w=r-l;if(w<=0)continue;
    const cut=(dir<0?r:l)-W/2,mid=(r+l-W)/2;
    const delay=.10,fall=Math.max(0,age-delay);
    if(!motionQuiet.matches){
      // Preserve the original pixels on the falling side, then accelerate away.
      c.save();c.globalAlpha=Math.max(0,1-Math.max(0,fall-.63)/.38);
      const u=Math.max(0,Math.min(1,fall/.2));
      const x=mid+dir*(fall*37+u*2),y=-H/2+fall*fall*182-12*fall;
      c.translate(x,y);c.rotate(dir*fall*(3.45+25/(w+10)));
      c.drawImage(sprite,l,0,w,H,-w/2,-H/2,w,H);
      const inside=dir<0?w/2-1:-w/2;
      if(fall>0){rect(c,inside,-H/2,1,H,shade);for(let z=2;z<H;z+=4)rect(c,inside,z-H/2,1,2,lite)}
      c.restore();
    }
    if(age<.28){
      c.save();c.globalAlpha=Math.min(1,(.28-age)/.13);
      light(c,cut,-H*.5,15,'#ffaf4d88');
      const span=Math.min(H,Math.ceil(age*H/.075)+3);
      for(let y=0;y<span;y++){
        const x=Math.round(cut)+[0,0,1,1,2,1,0,-1,-1,0][y%10]*dir;
        rect(c,x-1,-1-y,3,1,'#723543');rect(c,x,-1-y,1,1,y%4===1?gold:'#fffce0')
      }
      c.restore()
    }
    if(!motionQuiet.matches&&fall>0&&fall<.79){
      const count=Math.min(15,5+Math.ceil(w*.55));
      for(let j=0;j<count;j++){
        const u=fall-(j%3)*.018;if(u<0)continue;
        const x=cut+dir*(9+((j*31)%78))*u;
        const y=-((j*13)%H) + u*(j*53%80-60)+u*u*170;
        const a=Math.max(0,1-Math.max(0,u-.29)*2.4);
        c.globalAlpha=a;const size=1+(j*7%3);
        rect(c,Math.round(x),Math.round(y),size,size,[gold,lite,hi,base,white,shade][j%6]);
        if(j%4===0&&u<.26)star(c,Math.round(x),Math.round(y),1,white)
      }
      c.globalAlpha=1;
    }
  }
  c.restore()
}
function previewCuts(c,x,t){
  const widths=[3,2.8,2.25,2.1,1.7],xs=[0,2.4,-4.2,-2.4,-7.2];
  for(let a=0;a<5;a++){
    const img=cutSprite('cabin',[5,2,3,1,6][a],true,widths[a]);
    c.drawImage(img,Math.round(x+xs[a]-img.width/2),270-24*(a+1));
  }
  const tx=x-7,y=150,before=1.7;
  const q=motionQuiet.matches?1.41:t%4.25;
  const a=Math.max(0,Math.min(1,(q-1.65)/.46));
  const dx=q<1.65?-44*Math.cos(q*Math.PI/3.3):a*13;
  const b=q<1.65?113-Math.round(9*Math.pow(dx/44,2)):Math.round(113+37*a*a);
  const held=q<1.65;
  if(q<2.11)drawTarget(c,tx,y,before*PPU,q);
  drawWinch(c,tx,tx+dx,held?b-43:Math.max(1,70-a*90),'cabin',0,b,held,before);
  if(!held&&q<2.11){let s=cutSprite('cabin',0,false,before);c.drawImage(s,Math.round(tx+dx-s.width/2),b-24)}
  if(q>=2.11){
    const since=q-2.11,kept=before-13/PPU;
    const s=cutSprite('cabin',0,since>.44,kept);
    c.drawImage(s,Math.round(tx+6.5-s.width/2),126);
    fractureArt(c,{shape:'cabin',x:0,y:0,angle:0,shift:-6.5/PPU,keptWidth:kept,beforeWidth:before},since,{x:tx+13,y:150},0);
    if(since>.5)drawTarget(c,tx+6.5,126,kept*PPU,t)
  }
}

export {motionQuiet,palette,text,rect,panel,light,star,icon,face,title,worldArt,city,cutSprite,landscape};
