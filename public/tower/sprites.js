// Pixel motifs on a 24-pixel-per-metre grid. Intrinsic top/width match SHAPES in rules.mjs.
export const PPU = 24;
export const paints = [
  ['#ff9e46','#d75b2f','#8d3731','#ffda82'],['#97e951','#48ac66','#166263','#d7fc82'],
  ['#ff9fc9','#db528f','#8c376e','#ffd0d5'],['#83caff','#478be0','#305093','#c7edff'],
  ['#ffcf3f','#e98d33','#a44e2b','#ffef90'],['#bc9bfd','#8963e1','#58389d','#e9c8ff'],
  ['#68f4db','#20b3ba','#116481','#cdffef'],['#fa796b','#c93c56','#7e2950','#ffb578']
];
export const ink='#0d102c';
function api(c){
  const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
  function line(x,y,a,b,color,w=1){
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))));
    for(let i=0;i<=n;i++)r(x+(a-x)*i/n,y+(b-y)*i/n,w,w,color);
  }
  return {r,line};
}
export function block(c,shape,player=0,lit=true){
  const {r,line}=api(c);
  const [lite,mid,shade,hi]=paints[player];
  const night='#273051',iron='#5e7290',edge='#a4c5d4',gold='#ffcd62',wood='#692e30';
  function bolt(x,y){r(x,y,2,2,shade);r(x,y,1,1,hi)}
  function frame(x,y,w,h){
    r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,shade);r(x+2,y+2,w-4,h-5,mid);
    for(let i=5;i<h-3;i+=4){r(x+2,y+i,w-4,1,shade);r(x+2,y+i+1,w-4,1,mid)}
    r(x+1,y+1,w-2,2,lite);r(x+2,y+1,w-5,1,hi);r(x+1,y+h-3,w-2,1,lite);
    for(let a of [x+2,x+w-5]){r(a,y+3,3,h-6,shade);r(a,y+3,2,h-6,lite);bolt(a,y+3);bolt(a,y+h-5)}
  }
  function windowAt(x,y,w,h){
    r(x-1,y-1,w+2,h+3,shade);r(x,y,w,h+1,ink);r(x+1,y+1,w-2,h-2,lit?'#ffb946':'#4568a2');
    r(x+1,y+1,w-2,Math.floor(h*.52),lit?'#ffe782':'#78b4e5');
    r(x+1,y+1,2,Math.floor(h*.44),lit?'#fff9ba':'#b7edff');
    r(x+Math.floor(w/2),y+1,1,h-2,lit?wood:night);r(x+1,y+Math.floor(h/2),w-2,1,lit?wood:night);
    r(x-1,y+h,w+2,1,hi);r(x,y+h+1,w,1,shade);
  }
  function chevron(x,y){r(x-3,y-2,6,5,night);r(x-2,y-3,4,7,night);r(x-1,y-1,2,2,'#fffce1');r(x-2,y-1,4,1,gold);r(x-1,y-2,2,4,gold);r(x-1,y-1,2,2,'#ffffe7')}
  if(shape==='cabin'){
    frame(0,0,72,24);
    for(let x of [8,20,43,55])windowAt(x,6,9,10);
    r(31,5,10,16,shade);r(32,6,8,15,night);r(33,7,6,13,mid);r(33,7,1,13,lite);
    r(37,15,2,1,gold);r(31,20,10,1,edge);r(29,3,14,1,lite);
    chevron(36,10);
    for(let x of [5,57]){r(x,4,9,1,lite);r(x,19,10,1,shade)}
  }else if(shape==='girder'){
    frame(0,0,96,18);
    r(5,4,86,10,night);r(6,5,84,2,ink);
    for(let i=0;i<7;i++){
      const x=6+i*12;
      line(x,12,x+5,5,mid,2);line(x+5,5,x+10,12,mid,2);line(x,11,x+5,4,hi);line(x+6,5,x+11,12,lite);
      if(lit){r(x+5,10,2,2,gold);r(x+5,10,1,1,'#fff')}
    }
    for(let x of [4,44,86]){r(x,3,6,12,shade);r(x+1,3,4,11,mid);bolt(x+2,4);bolt(x+2,12)}
    chevron(48,9);
  }else if(shape==='crate'){
    frame(0,0,48,36);
    for(let a of [7,13,19,25,31,37])r(a,4,1,28,shade);
    for(let i of [0,1]){
      line(6,i?29:4,38,i?4:29,shade,4);line(6,i?29:4,38,i?4:29,lite,3);line(6,i?29:4,38,i?4:29,hi);
    }
    for(let x of [2,40]){r(x,2,6,5,night);r(x,29,6,5,night);r(x,2,5,3,iron);r(x,29,5,3,iron);r(x+1,3,1,1,edge);r(x+1,30,1,1,edge)}
    r(18,13,12,10,night);r(19,14,10,8,shade);if(lit)r(20,15,8,6,gold);chevron(24,18);
  }else if(shape==='house'){
    frame(0,12,72,18);frame(12,0,48,13);r(13,10,46,2,mid);
    for(let x of [7,18,45,56])windowAt(x,16,9,8);
    for(let x of [20,42])windowAt(x,3,10,6);
    r(30,15,12,12,shade);r(31,16,10,11,night);r(32,17,8,10,lite);r(38,22,1,2,ink);
    chevron(36,7);
  }
}
export function hook(c){
  const {r,line}=api(c);
  r(6,0,4,6,ink);r(7,1,2,4,'#bbcbd4');
  r(1,4,14,8,ink);r(3,3,10,10,ink);r(2,5,12,6,'#e5892c');
  r(2,5,12,4,'#ffd053');r(3,4,10,1,'#fff3ab');
  for(let a of [3,8,13])line(a,5,a-2,9,'#4d3340',2);
  r(6,11,4,4,ink);r(7,11,2,4,'#f5ab36');
  r(4,14,5,3,ink);r(3,15,4,5,ink);r(5,18,7,4,ink);r(10,15,4,5,ink);
  r(5,15,4,1,'#fff3a2');r(4,16,2,3,'#ffcc5b');r(6,19,5,2,'#ffac36');r(11,16,2,3,'#ffda70');
}
export function truss(c){
  const {r,line}=api(c);
  r(0,0,216,4,ink);r(0,1,216,2,'#faba44');
  for(let n=0;n<12;n++){
    const x=n*18;
    line(x,2,x+8,11,'#793934',3);line(x+8,11,x+16,2,'#793934',3);
    line(x+1,2,x+9,10,'#ffb43d',2);line(x+9,10,x+17,2,'#ffcf64',2);
  }
  r(0,12,216,4,ink);r(1,12,214,2,'#d57531');r(1,12,214,1,'#ffdc71');
  for(let i=2;i<215;i+=18){r(i,11,4,4,'#562935');r(i+1,11,2,2,'#ffca4d')}
  for(let x of [0,209]){r(x,0,7,16,ink);r(x+1,0,5,14,'#c55c27');r(x+2,1,2,10,'#fba438');r(x+1,14,5,2,'#ff615a');r(x+3,14,2,1,'#fffafa')}
  r(92,0,32,19,ink);r(96,15,24,7,ink);r(94,0,28,17,'#ad4e2a');r(95,0,25,14,'#ffb335');
  r(96,2,23,2,'#ffe389');r(100,5,16,14,ink);r(101,6,14,12,'#545676');
  for(let i=0;i<4;i++){r(102+i*3,7,2,10,'#222340');r(102+i*3,8,1,4,'#a9aaca')}
  for(let x of [95,117]){r(x,9,3,4,'#94412a');r(x,9,3,2,'#fff9ad')}
}
export function pad(c){
  const {r}=api(c);
  r(0,0,72,9,ink);r(1,1,70,6,'#50587b');r(1,1,70,1,'#cee1df');r(2,3,68,4,'#242640');
  for(let x=3;x<69;x+=7)for(let i=0;i<4;i++)r(x+3-i,3+i,3,1,'#ffbb46');
  r(0,2,4,7,'#757f93');r(68,2,4,7,'#757f93');
}
export function sprite(draw,w,h,...args){
  const s=document.createElement('canvas');s.width=w;s.height=h;
  draw(s.getContext('2d'),...args);
  return s;
}
