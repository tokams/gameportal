// The fjord panorama is baked once at load time. Angles wrap at the seam.
export function makeSky(day=false) {
  const c = document.createElement('canvas'), W = c.width = 1536, H = c.height = 256, sea = 168;
  const g = c.getContext('2d'), pixels = g.createImageData(W,H), rgba = new Uint32Array(pixels.data.buffer);
  let seed = 483917;
  const rnd = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
  const wrap = x => (x + W) % W;
  const color = n => (0xff000000 | (n>>16) | (n&0xff00) | (n&255)<<16) >>> 0;
  function fade(from,to,t) {
    let a = 0;
    for(let j = 0; j < 24; j+=8) a |= Math.round((from>>j&255)*(1-t) + (to>>j&255)*t) << j;
    return color(a);
  }
  function line(x,y,w,tint) {
    for(let j = x; j < x+w; ++j) rgba[y*W+wrap(j)] = tint;
  }
  const gradient = day?[[0,0x2953ad],[52,0x449fe9],[106,0x6ecbff],[sea,0xfff7cc]]:[[0,0x302566],[26,0x5c328a],[53,0x9e40ad],[76,0xd554ac],[99,0xf46b91],[122,0xff9478],[145,0xffa08e],[sea,0xffe9ae]];
  for(let i = 0; i<gradient.length-1; i++) {
    const [y0,a] = gradient[i], [y1,b] = gradient[i+1];
    const tones = Array.from({length:9},(_,j)=>fade(a,b,j/8));
    for(let y=y0;y<y1;++y) for(let x=0;x<W;x++) {
      const d = ((x^y)&1)*.38 + rnd()*.5 + Math.sin(x*Math.PI/256)*.2;
      rgba[y*W+x] = tones[Math.max(0,Math.min(8,Math.floor(8*(y-y0)/(y1-y0)+d)))];
    }
  }
  for(let i=0;i<320 && !day;i++) {
    const x = Math.floor(W*rnd()), y = Math.floor(rnd()*68);
    const bright = i%10===0;
    if(bright) for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]) line(x+dx,y+dy,1,color(0xf295df));
    line(x,y,1,color(bright?0xfffcbd:0xe4acec));
  }
  // Clouds broken into lengths of sunlit vapor, with a hard, flat base.
  function cloud(cx,bottom,w,h) {
    const parts = [];
    for(let i=0;i<8;i++) {
      const u = rnd()-.5;
      parts.push([u*w, h*(.45+rnd()*.8)*(1.1-Math.abs(u)),h*(.75+rnd()*.6)]);
    }
    const dark = bottom < 91;
    const colors = (day?[0x90caf1,0xbadffa,0xdef4ff,0xfffef3]:dark?[0xb449a3,0xd250a6,0xef65aa,0xff89ac]:[0xeb6091,0xff7f90,0xff9985,0xffb487]).map(color);
    for(let i=-w/2;i<w/2;i++) {
      let y = 1;
      for (const [x,ry,rx] of parts) y = Math.max(y,ry*Math.sqrt(Math.max(0,1-((x-i)/rx)**2)));
      y = Math.round(y + rnd()*.65);
      for(let j=0;j<y;j++) {
        const tone = j===0?0:j<(h*.4+Math.sin(i*.13))?1:j<y-1?2:3;
        line(cx+i,bottom-j,1,colors[tone]);
      }
    }
    for(let i=0;i<9;i++) line(Math.floor(cx+(rnd()-.5)*w),bottom+1+(rnd()*5|0),Math.ceil(3+rnd()*w*.35),colors[1+(rnd()*2|0)]);
  }
  for(let i=0;i<53;i++){
    const x = Math.floor(i*W/53);
    if(x<555||x>945) cloud(x,60+(rnd()*81|0),24+(rnd()*40|0)*2,3+(rnd()*12|0));
  }
  cloud(614,104,72,8); cloud(645,119,80,4); cloud(791,89,78,9);
  cloud(867,110,98,5); cloud(919,78,84,12); cloud(681,67,46,4);
  const sx = 715;
  for(let d=-23;d<=22;d++) {
    const r=Math.round(Math.sqrt(23*23-d*d));
    if(!day && [2,7,8,12,13,16,17,18,20,21].includes(d)) continue;
    line(sx-r,(day?76:102)+d,r*2+1,day?color(0xfffada):fade(0xffb87b,0xffdd8d,(d+23)/46));
  }
  if(!day){
  line(sx-32,102,11,color(0xff8c81)); line(sx-30,103,16,color(0xff8c81));
  line(sx+12,107,24,color(0xff8c81)); line(sx+11,108,18,color(0xff8c81));
  }

  const n = Float32Array.from({length:W},()=>rnd()*2-1);
  function noise(x,k) {
    const q=x/k, i=Math.floor(q), f=q-i;
    return n[wrap(i*k)]*(1-f)+n[wrap((i+1)*k)]*f;
  }
  // Each ridge has a jagged silhouette and diagonal folds leading into the water.
  function mountain(cx,top,left,right,palette,ice,phase) {
    const size=sea-top;
    for(let dx=-left;dx<=right;dx++) {
      const x = cx+dx, q = phase+x;
      const cut = noise(q,16)*4 + noise(q+47,5)*1.9 + noise(q+12,2)*1.25 + rnd();
      const edge = Math.round(top+Math.abs(dx)/(dx<=0?left:right)*size+cut);
      for(let y=edge;y<sea;y++) {
        const h = y-top;
        const fracture = noise(y+phase,6)*2.2 + noise(y+phase,2)*.7;
        const lit = dx < h*(Math.sin(phase)*.32)+fracture;
        const streak = dx + h*(lit ? .78 : -.48) + fracture;
        const v = streak+phase;
        const ridge = noise(v,12)+noise(v+53,5)*.61+noise(v,2)*.4;
        const light = (lit ? .81:.02) + ridge*.92 + h/size*.51 + rnd()*.25;
        const peak = ice && h < (lit?8:2) + 10*ridge + (noise(v+166,7)+.6)*3;
        const shade = peak ? (light>1.55?5:4) : Math.min(3,Math.max(0,Math.floor(light+.49)));
        rgba[y*W+wrap(x)] = palette[shade];
      }
    }
  }
  const far = [0xad65b3,0xbc6fba,0xcb77bc,0xd887bd,0xf295c4,0xffb9ba].map(color);
  const mid = [0x7a4798,0x8d51a4,0x9e5aad,0xaf65ba,0xd783c5,0xf6a4d8].map(color);
  const front = [0x4b3379,0x5b3986,0x724796,0x8953a0,0xb46fb4,0xdd94ce].map(color);
  for(let i=0;i<32;i++) mountain(i*48,130+(rnd()*15|0),70,63,far,false,10+i*39);
  for(let i=0;i<16;i++) mountain(i*96,113+(rnd()*24|0),88,86,mid,true,47+i*82);
  for(let i=0;i<14;i++) {
    const x = i*112;
    if(x>546 && x<973) continue;
    mountain(x,104+(rnd()*32|0),67+(rnd()*60|0),65+(rnd()*54|0),front,true,327+i*77);
  }
  mountain(643,126,78,78,mid,true,836);
  mountain(598,111,81,79,front,true,249);
  mountain(659,140,61,37,front,false,327);
  mountain(789,127,61,76,mid,true,399);
  mountain(822,109,88,77,front,true,918);
  mountain(861,126,82,85,front,false,389);
  mountain(921,114,64,81,front,true,873);

  for (let y=sea-15; y<sea; y++) {
    const t = (y-sea+15)/15;
    for (let x=0; x<W; x++) {
      const rgb = rgba[y*W+x];
      const source = ((rgb&255)<<16) | (rgb&0xff00) | ((rgb>>16)&255);
      rgba[y*W+x] = fade(source,0xea95cf,t*t*.21);
    }
  }

  for(let y=sea;y<H;y++) {
    const t=(y-sea)/(H-sea);
    rgba.fill(fade(0x15b8ba,0x105081,Math.sqrt(t)),W*y,W*(y+1));
    for(let j=0;j<105;j++) {
      const x=rnd()*W|0;
      const isSun = Math.abs(x-sx)<12+rnd()*(27+t*90);
      const tint = isSun? (rnd()<.4?0xffc287:0xffefaa) :
        rnd()<.37? (rnd()<.8?0x4cdecc:0xa0ffde) : 0x0f829e;
      line(x,y,1+(rnd()*(5+10*t)|0),t<.5?color(tint):fade(tint,0x125188,t*.75));
    }
  }
  g.putImageData(pixels,0,0);
  return c;
}

// Tiny cutout textures, painted once on an integer pixel grid.
export function makeSprite(kind) {
  const size = {pine:[32,58], lighthouse:[95,110], sail:[40,40], flag:[32,42], rocks:[56,25]};
  const [w,h] = size[kind] || [56,54];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  let seed = 5579;
  const rnd = n => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*n)|0;
  function rect(color,x,y,width=1,height=1) {
    g.fillStyle='#'+color;
    g.fillRect(x,y,width,height);
  }
  // Scanline fill avoids soft pixels where two facets meet.
  function poly(color,...v) {
    const ys=v.filter((_,i)=>i%2);
    for(let y=Math.min(...ys);y<Math.max(...ys);y++){
      const hits=[];
      for(let i=0,j=v.length-2;i<v.length;j=i,i+=2) {
        if((v[i+1]>y)!==(v[j+1]>y))
          hits.push(Math.round(v[j]+(v[i]-v[j])*(y+0.5-v[j+1])/(v[i+1]-v[j+1])));
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i<hits.length;i+=2) rect(color,hits[i],y,hits[i+1]-hits[i]);
    }
  }
  const ink='2b2248', navy='40325e', cream='fff0cc', pink='ffccae', lilac='c493ab';
  function windowPane(x,y,ww,hh,side=false) {
    const mid=x+Math.floor(ww/2);
    rect(ink,x-1,y-1,ww+2,hh+3);
    rect(side?lilac:cream,x,y,ww,hh);
    rect(side?'39315c':'512f50',x+1,y+1,ww-2,hh-2);
    if(!side) rect('e9895d',x+1,y+2,ww-2,2);
    rect(side?'a985a7':cream,mid,y+1,1,hh-2);
    rect(side?'a985a7':cream,x,y+Math.floor(hh/2),ww);
    rect(side?'957395':pink,x-1,y+hh,ww+2);
  }
  if(kind==='pine') {
    rect(ink,13,36,6,22);
    rect('80556a',13,45,3,12);
    rect('c17b60',13,50,1,5);
    for(const [top,bottom,r] of [[22,53,16],[15,43,14],[8,33,11],[3,24,8],[0,14,5]]) {
      for(let i=-r;i<r;i++) {
        const edge=Math.abs(i+0.5)/r;
        const y=top+Math.floor(edge*(bottom-top)*0.78)+rnd(3);
        const end=bottom-Math.floor((1-edge)*4)-rnd(3);
        rect('173351',16+i,y,1,end-y);
        rect(i<0?'18605e':'19485a',16+i,y,1,end-y-3-rnd(3));
        if(i<3) rect('248271',16+i,y,1,2+rnd(4));
        if(i<0 && rnd(4)) rect('73af63',16+i,y,1,1+rnd(2));
      }
      for(let j=0;j<r;j++) {
        const x=rnd(r)-r, y=bottom-6-rnd(5);
        rect(j%2?'217b6a':'175565',16+x,y,2,1+rnd(3));
      }
    }
    rect('226a64',15,0,2,5);
    rect('83b959',15,0,1,2);
  } else if(kind.startsWith('house')) {
    // Lit planks, shaded return wall, cut timber trim and slate shingles.
    const [lit,base,seam,shade,deep]=[
      ['ff6f50','e23941','bb2542','9c2442','681e42'],
      ['ffcf50','f7a633','d8772d','bb5640','7b3446'],
      ['6cb8df','4981ba','3b5a97','394e86','313564']
    ][Number(kind[5])];
    rect(navy,3,46,50,8);
    rect('9e7191',3,50,33,3);
    poly(base,3,20,19,1,36,20,36,51,3,51);
    for(let i=4;i<36;i+=3) {
      const y=3+Math.abs(19-i);
      rect(seam,i,y,1,51-y);
      rect(lit,i+1,y,1,51-y);
    }
    rect(shade,36,20,17,31);
    for(let i=38;i<53;i+=3) rect(deep,i,21,1,30);
    rect(deep,36,20,17,5);
    rect(pink,3,21,2,30);
    rect(cream,34,19,2,32);
    rect(lilac,51,21,2,30);
    rect(navy,39,2,6,12); rect('975967',39,2,3,11);
    rect(ink,38,1,8,2); rect(pink,38,1,4);
    poly(ink,0,20,18,0,39,2,56,20,56,23,36,23,19,5,3,23,0,23);
    poly('59446b',19,1,38,3,55,20,36,20);
    for(let i=0;i<45;i++) {
      const y=5+rnd(14);
      rect(i%3?'48355d':'705275',y+18+rnd(15),y,2+rnd(3));
    }
    poly(cream,0,19,18,0,20,0,39,20,39,23,36,23,19,5,3,23,0,23);
    poly(pink,19,0,20,0,39,20,39,23,19,3);
    rect('a37b95',39,20,17);
    windowPane(16,13,7,8);
    windowPane(7,30,7,10);
    windowPane(25,30,7,10);
    windowPane(40,30,7,10,true);
    rect(cream,15,31,9,20);
    rect(ink,16,32,7,19);
    rect('734054',17,33,5,17);
    rect('ffc679',17,33,5,6);
    rect(ink,19,33,1,6);
    rect(ink,17,35,5);
    rect(pink,21,44);
    rect(lilac,14,51,11,2);
    rect('e3abb0',13,53,13);
  } else if(kind==='flag') {
    poly('5e4b72',0,38,6,36,15,40,20,42,0,42);
    poly('ae869a',0,38,6,36,11,39,0,40);
    rect(navy,1,1,3,39); rect(pink,1,1,1,41);
    rect('ffb34d',0,0,4,3); rect(cream,1,0,2,2);
    // Norwegian cross in 6:1:2:1:12 by 6:1:2:1:6 proportions.
    for(let x=0;x<28;x++) {
      const off=Math.round(3-1.6*Math.cos(x/4));
      for(let y=0;y<21;y++) {
        const d=Math.min(Math.abs((x+.5)*22/28-8),Math.abs((y+.5)*16/21-8));
        rect(d<1?'142e62':d<2?'fff1d6':x>7&&x<16?'ba2245':'ef2846',x+4,y+off);
      }
    }
  } else if(kind==='sail') {
    rect(navy,19,0,2,36);
    poly('f9ac98',18,2,18,32,1,32);
    poly('fff0ce',18,2,15,29,1,32);
    poly('ffd9ae',22,9,37,32,22,31);
    poly('fa7961',22,18,29,28,22,27);
    poly(navy,0,34,40,34,34,40,6,40);
    poly('f94043',1,34,39,34,36,37,4,37);
    rect(cream,0,33,40);
  } else {
    const islet=kind==='lighthouse';
    const rockTop=islet?76:0;
    if(islet) {
      // Cottage and wind-shaped coastal pines.
      rect('fff1ca',49,65,27,15);
      poly(cream,62,66,70,58,77,66);
      rect('bb8299',48,65,14,14);
      poly('8a2846',45,66,53,57,71,57,63,66);
      poly('c62842',59,66,69,56,72,56,80,66,76,66,70,60,64,66);
      rect(navy,68,68,4,9); rect(navy,53,69,3,4);
      rect(navy,58,69,3,4); rect(navy,69,62,2,2);
      for(const [x,y] of [[20,62],[25,58],[79,68]]) {
        poly('28684e',x-4,79,x,y,x+4,79);
        poly('72a352',x-4,79,x,y,x,77);
      }
      // Round tower with a sunlit side and a violet shadow side.
      for(let y=23;y<80;y++) {
        const r=8+Math.floor((y-23)/13), x=39-r;
        const p=Math.floor((y-23)/14)%2
          ? ['ffefd5','fff7d8','e8bbc2','ac819e']
          : ['fa4245','ff7551','bd2543','812547'];
        rect(p[0],x,y,2*r);
        rect(p[1],x+1,y,3);
        rect(p[2],39+2,y,r-2);
        rect(p[3],39+r-3,y,3);
      }
      rect(ink,35,43,2,5); rect(ink,36,66,3,5);
      rect('b52442',26,21,26,3); rect(ink,27,20,24,2);
      rect(navy,30,9,18,11); rect('ffb950',32,10,14,10);
      rect('fffac5',34,11,9,7);
      rect(navy,35,9,1,11); rect(navy,42,9,1,11);
      rect(ink,27,8,24,2);
      poly('7b2444',27,8,38,2,41,2,51,8);
      poly('e72b3c',27,8,38,2,41,2,45,8);
      rect(ink,38,0,2,4);
    }
    const span=h-rockTop, mid=w/2;
    if(islet) {
      poly('6b5584',7,101,15,79,24,77,83,77,91,102);
      poly('a3bf3d',13,81,16,77,82,76,85,82,75,80,64,79,49,82,22,80);
    }
    for(let x=0;x<w;x++) {
      const edge=Math.abs(x-mid)/mid;
      const fall=Math.round(Math.pow(edge,3)*(span-2));
      const t=rockTop+fall+rnd(3);
      rect('574668',x,t,1,h-t);
      rect('529557',x,t,1,Math.min(5,h-t));
      rect('bcd551',x,t,1,Math.min(1+rnd(2),h-t));
    }
    for(let x=4;x<w;x+=6+rnd(6)) {
      const t=rockTop+4+rnd(5)+Math.floor(Math.pow(Math.abs(x-mid)/mid,3)*(span-6));
      const a=Math.max(0,x-5), b=Math.min(x+6,w);
      const foot=Math.max(0,a-5);
      poly('715981',a,t,x,t-1,b,t+2,b,h,foot,h);
      poly('b18cac',a,t,x,t-1,x-2,t+7,foot,h);
      poly('e6a899',a,t,x,t-1,a+2,t+4,a-2,t+6);
      poly('443964',b,t+2,b,h,b-6,h);
      rect('a5bb42',x-3,t-2,5,1);
    }
    if(islet) {
      for(let x=8;x<92;x+=7+rnd(6)) {
        const y=95+rnd(9);
        poly('594670',x,y,x+4,y-2,x+7,y+3,x+6,109,x-4,109);
        poly('917097',x,y,x+4,y-2,x+2,y+5,x-4,109);
        rect('bd91a4',x,y,3);
      }
      rect('4fd5c9',0,h-1,w);
      for(let i=0;i<18;i++)rect('c2ffda',rnd(w-5),h-1-rnd(3),1+rnd(5));
    }
  }
  return c;
}

import {axles,segments,stock} from './equipment.js';

// Fjord Run. The first two liveries double as the local seat colours on the map.
export const kartColors = ['#FFB719','#A465FF','#FE4F53','#57B2FF','#61DF90','#FF872E','#F35CA8','#4CEBE5'];
export function makeKart(m, index, build=stock) {
  const paint = kartColors[build.paint??index];
  const suit = build.suit!==undefined?kartColors[build.suit]:['#098587','#804AD2','#F77431','#257AC3','#199860','#CD4535','#D03C84','#18456B'][index];
  const helmet=kartColors[build.helmet]??suit;
  const scarf = build.scarf!==undefined?kartColors[build.scarf]:['#FF354D','#FFCC35','#7EEDEC','#FF6153','#FF9D2F','#7CF7CA','#FFDE68','#EE4356'][index];
  const cream = '#FFF1CC';
  function shade(hex, k) {
    const h = parseInt(hex.slice(1),16);
    const r = Math.min(255,Math.round((h >> 16)*k));
    const g = Math.min(255,Math.round((h >> 8 & 255)*k));
    const b = Math.min(255,Math.round((h & 255)*k + Math.max(0,1-k)*28));
    return '#' + ((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');
  }
  function tyre(id,{x,z,radius:r,width,height:h0}) {
    const n=segments,side=id%2?1:-1;
    const ring = (xx,rad) => Array.from({length:n}, (_,i) => {
      const angle = (i+.5)*Math.PI*2/n;
      return [xx*side,h0+Math.cos(angle)*rad, z+Math.sin(angle)*rad];
    });
    const treadA = ring(x-width/2,r);
    const treadB = ring(x+width*.32,r), outer = ring(x+width/2,r*.78);
    const hub = ring(x+width/2+.002,r*.45);
    for (let i=0; i<n; i++) {
      const j=(i+1)%n;
      // An asymmetric shoulder and one short notch remain legible from behind.
      // Fractional wheel IDs flag fine marks for attenuation at high rpm.
      const block=i>=3 && i<=5, notch=i===11;
      const broken=build.tyre==='grip' && (i===1 || i===8 || i===14);
      const rubber=block?'#694e72':'#302339';
      m.wheel=id+1+(notch?.25:0);
      m.quad(treadA[i],treadA[j],treadB[j],treadB[i],notch?'#88708e':rubber);
      m.wheel=id+1+(broken?.25:0);
      const shoulder=build.tyre==='speedTyres'?shade(paint,block?1:.63):
        broken?'#af9088':(i>=2 && i<=4?'#866782':'#422f50');
      m.quad(treadB[i],treadB[j],outer[j],outer[i],shoulder);
      m.wheel=id+1;
      m.tri(treadA[i],treadA[j],[(x-width/2)*side,h0,z],'#1D1730');
      m.tri(outer[i],outer[j],[(x+width/2)*side,h0,z],'#261F37');
      m.tri(hub[i],hub[j],[(x+width/2+.008)*side,h0+.035,z],i===6?'#422339':paint);
    }
  }
  axles.forEach((axle,i)=>tyre(i,axle));
  m.wheel=0;
  m.box(0,.31,.80,1.57,.075,.108,'#B8A6B5');
  m.box(0,.24,-.785,1.49,.085,.11,'#8D839B');
  // Body sections from the nose to the rear. Stripe is part of the geometry.
  const tail=build.body==='sprintBody'?.69:1;
  const wedge=build.body==='arrow';
  const body = [
    [-1.125/1.002,.40,.30],[-.68,.53,.445],
    [.44,.60,.55],[.985*tail,wedge?.51:.56,wedge?.32:.435]
  ].map(([z,w,h])=>[[-w+.05,.146,z],[-w,.21,z],[-w,h-.068,z],[-w+.086,h,z],
    [-.123,h,z],[.123,h,z],[w-.086,h,z],[w,h-.068,z],[w,.21,z],[w-.05,.146,z]]);
  for(let i=1;i<body.length;i++) {
    const a=body[i-1], b=body[i];
    for(let j=0;j<10;j++) {
      const k=(j+1)%10;
      const col=[.54,.84,1.14,1.08,1,1.01,.90,.66,.51,.42][j];
      m.quad(a[j],a[k],b[k],b[j],shade(j===4?cream:paint,col*(i===3?.97:1)));
    }
  }
  for(const edge of [body[0],body[3]]) {
    const z=edge[0][2];
    for(let j=0;j<10;j++) m.tri(edge[j],edge[(j+1)%10],[0,.231,z],shade(paint,.80));
    m.quad(edge[4],edge[5],[.123,.146,z*1.002],[-.123,.146,z*1.002],'#F5CF9A');
  }
  function back(x,y,z,w,h,c) {
    z*=tail;
    m.quad([x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],c);
  }
  if(wedge) {
    m.box(0,.42,.945,1.18,.077,.14,paint);
    m.box(0,.47,.99,1.23,.046,.07,cream);
  } else if(tail<1) {
    m.box(0,.28,.91,1.38,.128,.14,'#e5dce1');
  }
  for(const s of [-1,1]) {
    back(.382*s,.303,.989,.115,.093,'#60233E');
    back(.382*s,.303,.993,.098,.077,'#E62440');
    back(.382*s,.312,.997,.062,.046,'#FF6251');
    back(.382*s-.022,.337,1.001,.038,.017,'#FFAF70');
  }
  m.box(0,.165,.95*tail,.385,.154,.205*tail,'#ABA2AF');
  back(0,.156,1.055,.14,.050,'#34223E');
  back(0,.15,1.059,.12,.033,'#1C1831');
  // Bucket seat, shoulders and sleeves seen over the engine cover.
  m.box(0,.554,.264,.625,.171,.155,'#2D2140');
  m.box(0,.755,.034,.524,.39,.428,shade(suit,.82));
  for (const s of [-1,1]) {
    m.box(.309*s,.716,-.084,.134,.21,.374,shade(suit,s<0?1.08:.90));
    m.box(.312*s,.728,-.299,.129,.13,.12,cream);
    m.quad([.19*s,.944,.207],[.38*s,.813,.094],[.38*s,.813,-.22],[.19*s,.944,-.17],suit);
  }
  // The helmet is swept in seven bands so the cream stripe follows its curvature.
  const sections=[[-.375,.38],[-.308,.76],[-.187,.95],[-.084,1],[.084,1],[.187,.95],[.308,.76],[.375,.38]];
  const rings=sections.map(([x,k])=>Array.from({length:12},(_,i)=>{
    const a=(i+.5)*Math.PI/6;
    return [x,1.33226+Math.cos(a)*.36*k,.033+Math.sin(a)*.393*k];
  }));
  for(let j=0;j<12;j++) {
    const k=(j+1)%12;
    const light=[1.16,1,.84,.65,.49,.42,.51,.75,.95,1,1.18,1.23][j];
    for(let i=0;i<7;i++) {
      const visor=j>=7 && j<=9;
      const c=visor ? ['#1E1B38','#2A365C','#5482A1'][j-7] : (i===3 ? cream : helmet);
      const factor=visor ? 1 : (i===3 ? .87+light*.18 : light*[.86,1.03,1.04,1,.98,.89,.71][i]);
      m.quad(rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k],shade(c,factor));
    }
    for(const i of [0,7]) m.tri([rings[i][j][0],1.33,.033],rings[i][j],rings[i][k],shade(helmet,i?.59:.76));
  }
  // Folded, forked scarf trails to the driver's left.
  m.box(0,.966,.039,.575,.115,.49,scarf);
  m.box(-.185,.941,.29,.167,.105,.119,shade(scarf,.68));
  const a=[-.124,.93,.35], b=[-.17,1.005,.348], c=[-.415,1.06,.46], d=[-.5,.91,.486];
  const tip=[-.844,1.193,.55], cut=[-.70,1.069,.546], scarfEnd=[-.88,1.016,.57];
  m.quad(a,b,c,d,shade(scarf,.84));
  m.quad(c,tip,cut,d,scarf);
  m.tri(d,cut,scarfEnd,shade(scarf,.75));
}
