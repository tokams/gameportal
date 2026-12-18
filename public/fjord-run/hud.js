import {kartColors} from './art.js';
import {path, total, clamp} from './track.js';
import {warmup, sample, pass} from './race.js';
import {menuRows} from './language.js';

const rowTop=101, rowPitch=33;

export function menuHit(x,y) {
  const row=Math.floor((y-rowTop+8)/rowPitch);
  if(x>=108 && x<=532 && row>=0 && row<5) return {row,dir:x<320?-1:1};
}

export function createHud(hud,webgl,{t,title}) {
  const ink=hud.getContext('2d');
  // Compact five-by-seven bitmap alphabet. Rasterize once in each used colour.
  const glyphs={
   A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',
   G:'0f10101711110f',H:'1111111f111111',I:'1f04040404041f',J:'0702020212120c',K:'11121418141211',L:'1010101010101f',
   M:'111b1515111111',N:'11191513111111',O:'0e11111111110e',P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',
   S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',
   Y:'11110a04040404',Z:'1f01020408101f','0':'0e11131519110e','1':'040c040404040e','2':'1e01010e10101f','3':'1e01010e01011e',
   '4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808','8':'0e11110e11110e','9':'0e11110f01010e',
   '/':'01010204081010','-':'0000001f000000','+':'0004041f040400','<':'02040810080402','>':'08040201020408','%':'19190204081313',
   '.':'00000000000606',':':'000c0c000c0c00','!':'04040404040004',' ':'00000000000000'
  };
  const fonts={},dark='#101533',mint='#68ffce',cream='#fff8e7',ice='#becbf5',gold='#ffcd43';
  function sheet(c){
   if(fonts[c])return fonts[c];
   const q=document.createElement('canvas');q.width=96*6;q.height=7;
   const g=q.getContext('2d');g.fillStyle=c;
   for(const ch in glyphs)for(let y=0;y<7;y++){
    const row=parseInt(glyphs[ch].slice(2*y,2*y+2),16);
    for(let x=0;x<5;x++)if(row&(16>>x))g.fillRect(ch.charCodeAt(0)*6+x,y,1,1);
   }
   return fonts[c]=q;
  }
  ink.imageSmoothingEnabled=false;
  function text(str,x,y,k,c=cream,align='left'){
   const src=sheet(c); str=String(str).toUpperCase();
   const base=str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('Ł','L');
   if([...base].some(ch=>!glyphs[ch]) || (str===title.toUpperCase() && str.length>15)){
    ink.save();ink.fillStyle=c;ink.font='bold '+9*k+'px sans-serif';
    ink.textAlign=align;ink.textBaseline='top';
    ink.fillText(str,x,y,str===title.toUpperCase()?270:410);
    ink.restore();return;
   }
   const w=(str.length*6-1)*k;
   x=Math.round(x-(align==='center'?w/2:align==='right'?w:0));
   for(let n=0;n<str.length;n++){
    const a=base.charCodeAt(n)*6, left=x+n*k*6;
    ink.drawImage(src,a,0,5,7,left,y,5*k,7*k);
    if('ŚĆÓŃŹ'.includes(str[n])){
     rect(left+2*k,y-2*k,k,k,c);rect(left+3*k,y-3*k,k,k,c);
    }else if('ĄĘ'.includes(str[n])){
     rect(left+3*k,y+7*k,k,k,c);rect(left+4*k,y+8*k,k,k,c);
    }else if(str[n]==='Ż')rect(left+2*k,y-2*k,k,k,c);
    else if(str[n]==='Ł')rect(left,y+3*k,3*k,k,c);
   }
  }
  function rect(x,y,w,h,c){ink.fillStyle=c;ink.fillRect(x,y,w,h);}
  function tile(x,y,w,h,c=dark,r=3){
   rect(x+r,y,w-2*r,h,c);rect(x,y+r,r,h-r*2,c);rect(x+w-r,y+r,r,h-2*r,c);
  }
  function bolt(x,y,enabled){
   const shape=[62,62,124,120,112,254,126,28,24,48,32];
   for(let j=0;j<shape.length;j++)for(let i=0;i<8;i++)if(shape[j]&(128>>i))rect(x+2*i,y+2*j,2,2,enabled?gold:'#787ba2');
  }
  const mx=p=>Math.round(2+p.x*.32),my=p=>Math.round(32+p.z*.32);
  const map=document.createElement('canvas');map.width=76;map.height=66;
  {
   const g=map.getContext('2d');g.beginPath();
   for(let i=0;i<path.length;i+=6)g.lineTo(mx({x:path[i][0]})+3,my({z:path[i][2]}));
   g.closePath();g.lineJoin='round';g.strokeStyle=dark;g.lineWidth=5;g.stroke();g.strokeStyle=cream;g.lineWidth=2.15;g.stroke();
  }
  function mapPanel(a,h,racers){
   const x=10,y=h-78;
   ink.drawImage(map,x,y);
   for(let n=8;n>=0;n--){
    const b=racers[n===8?0:n===0?a.id:n];
    if(n&&b===a)continue;
    const bx=x+3+mx(b.pos),by=y+my(b.pos),w=n?2:4;
    rect(bx-w,by-w,2*w+1,2*w+1,dark);rect(bx-w+1,by-w+1,w*2-1,w*2-1,kartColors[b.id]);
    if(!n)rect(bx-1,by-1,3,3,cream);
   }
  }
  function overlay(a,{racers,panes}){
   const h=360/panes,lap=clamp(1+Math.floor(a.s/total),1,3);
   tile(12,11,101,26);
   text(t('lap')+' '+lap+'/3',21,17,2);
   if(panes===2)rect(16,37,93,2,kartColors[a.id]);
   tile(596,11,32,30);bolt(605,15,a.charge>=1);
   rect(598,41,Math.round(28*a.charge),2,a.charge===1?gold:mint);
   const k=panes===2?4:6,y=h-12-k*7;
   for(const offset of [2,0]){
    text(a.rank,587,y+offset,k,offset?dark:cream,'right');text('/8',591,y+k*7-21+offset,3,offset?dark:cream);
   }
   mapPanel(a,h,racers);
   if(a.boost>.08){
    tile(556,49,72,22,dark);
    text(t('boost'),592,53,2,mint,'center');
   }
  }
  function backPanel(){
   rect(0,0,640,360,'rgba(15,10,50,.55)');
   tile(88,24,464,317,'#070d26',6);tile(88,20,464,317,ice,6);tile(90,22,460,313,'#171c40',5);
   for(let j=0;j<3;j++)for(let i=0;i<4;i++)rect(110+6*i,41+j*6,6,6,(i+j)%2?cream:'#454e7d');
   text(title,147,40,3,cream);
   text(t('tv'),529,43,2,mint,'right');
   rect(110,76,420,2,'#434c74');
  }
  function menuPanel(state){
   const rows=menuRows(state,t),{selection}=state;
   backPanel();
   for(let i=0;i<rows.length;i++){
    const y=rowTop+i*rowPitch,active=i===selection,c=active?dark:cream;
    tile(108,y-8,424,29,active?mint:'#242d55',2);
    text(rows[i][0],119,y,2,c);
    const label=rows[i][1];text(i>0&&i<4?'< '+label+' >':label,521,y,2,active?dark:gold,'right');
   }
   text(t('choose'),320,267,1,ice,'center');
   text(t('steer'),320,283,1,cream,'center');
   text(t('second'),320,299,1,ice,'center');
   text(webgl+'    /    '+t('karts')+'    /    '+t('local'),320,317,1,mint,'center');
  }
  function resultsPanel({resolution,report}){
   backPanel();
   text(resolution+'    '+webgl+'    '+t('karts')+'    '+sample+' '+t('seconds')+' '+t('perView'),320,94,1,mint,'center');
   text(t('camera'),112,124,2,ice);text('AVG FPS',310,124,2,ice,'right');text('P95 MS',415,124,2,ice,'right');text('>40 MS',526,124,2,ice,'right');
   report.forEach((r,i)=>{
    const y=158+i*37;
    tile(108,y-8,424,30,'#272e56',2);
    text(t(i?'split':'single'),114,y,2);
    text(r.fps.toFixed(1),310,y,2,r.fps>=30?mint:gold,'right');
    text(r.p95.toFixed(1),415,y,2,r.p95<=40?mint:gold,'right');
    text(r.slow.toFixed(1)+'%',526,y,2,cream,'right');
   });
   text(t('p95'),320,233,1,ice,'center');
   text(t('slow'),320,249,1,ice,'center');
   tile(108,275,424,32,mint);text(t('back'),320,284,2,dark,'center');
  }
  function hudFrame(state){
   const {racers,panes,phase,elapsed,clock,fps,resolution}=state;
   ink.clearRect(0,0,640,360);
   overlay(racers[0],state);
   if(panes===2){
    ink.save();ink.translate(0,180);overlay(racers[1],state);ink.restore();rect(0,179,640,2,dark);
   }
   if(phase==='report')return resultsPanel(state);
   if(phase==='menu')return menuPanel(state);
   if(phase==='benchmark'){
    const label=panes+'/2 '+t(state.view)+'   '+(elapsed<warmup?t('warmup'):Math.ceil(pass-elapsed)+' '+t('seconds'))+'   '+(fps||'--')+' FPS';
    tile(211,8,218,23);text(label,320,16,1,mint,'center');rect(214,29,Math.floor(212*elapsed/pass),2,gold);
   }else{
    const label=(fps||'--')+' FPS';
    tile(491,11,99,30);text(label,540,15,2,mint,'center');
    text(resolution+' '+(panes===1?'1P':'2P'),540,31,1,ice,'center');
    if(clock<6||racers[0].auto){
     const words=t('hint')+(clock<6?'   /   '+t('move'):'');
     const w=words.length*6+18,y=panes===2?171:348;
     tile(320-w/2,y-12,w,17,dark,2);text(words,320,y-7,1,cream,'center');
    }
   }
  }
  return hudFrame;
}
