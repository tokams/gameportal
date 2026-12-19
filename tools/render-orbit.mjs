// Bake the room-independent layers from the Orbit reference with local Chrome.
// Never load a room, an invitation or a QR matrix in this tool.
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

function artwork(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=640;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const {PI,sin,cos,round,sqrt,hypot,atan2,log,max,min,pow,abs,floor}=Math,tau=PI*2;
  const h=20,R=(h+.5)*1.46+1.7,half=R+6.2,px=320/half;
  const cap=t=>min(1,max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
  function step(a,b,x) {const k=cap((x-a)/(b-a));return k*k*(3-2*k)}
  function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  let seed;
  function sheet(n){
    const cv=document.createElement('canvas');
    cv.width=cv.height=n;
    cv.getContext('2d',{willReadFrequently:true});
    return cv;
  }
  const rgb=(r,g,b)=>'rgb('+max(0,min(255,round(r)))+','+max(0,min(255,round(g)))+','+max(0,min(255,round(b)))+')';
  function color(L,hue){
    const B=min(255,L+119), A=min(254,max(3,205-199*cap(hue)+.45*(L-124)));
    return rgb(A,(L-.2126*A-.0722*B)/.7152,B);
  }
  function halo(rgb) {
    const tile=sheet(128),ctx=tile.getContext('2d');
    let g=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,1],[.13,.74],[.33,.32],[.64,.075],[1,0]])g.addColorStop(p,'rgba('+rgb+','+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return tile;
  }
  const blue=halo('42,131,255'), lilac=halo('158,68,255'), ice=halo('90,253,255');
  function light(tile,x,y,r,a){c.globalAlpha=cap(a);c.drawImage(tile,x-r,y-r,r*2,r*2);c.globalAlpha=1}
  // Cached currents and a rotating filament layer. No per-frame
  // geometry for filaments, luminous spray or the dark space between them.
  const size=800,deep=sheet(size),veil=sheet(592);
  const spiral=r=>2.5*log(.13+r);
  // Work in spiral coordinates. Long streaks run along a current, smaller
  // eddies displace it sideways, and each crest has a narrow lit edge.
  // Paint these two layers once before animating them.
  {
    const noise=new Float32Array(65536);
    let state=1630520734;
    for(let i=0;i<noise.length;i++){
      state^=state<<13;state^=state>>>17;state^=state<<5;
      noise[i]=state/2147483648;
    }
    function grain(x,y,period=256){
      const i=floor(x),j=floor(y);
      let u=x-i,v=y-j;
      u=u*u*(3-2*u);v=v*v*(3-2*v);
      const a=i&(period-1),b=(i+1)&(period-1),c=(j&255)<<8,d=((j+1)&255)<<8;
      return mix(mix(noise[c+a],noise[c+b],u),mix(noise[d+a],noise[d+b],u),v)
    }
    function paint(cv,layer){
      const g=cv.getContext('2d'),s=cv.width,img=g.createImageData(s,s),p=img.data;
      for(let j=0,k=0;j<s;j++)for(let i=0;i<s;i++,k+=4){
        const x=(2*i+1)/s-1,y=(2*j+1)/s-1,r=sqrt(x*x+y*y);
        if(r>1.002)continue;
        const a=atan2(y,x),v=r*8+14*layer;
        const lng=a-(2.43-.19*layer)*log(.126+r)+.33*layer;
        // Wrapped texture coordinates avoid seams on the negative x axis.
        const u=lng/tau;
        const fold=grain(8*u,v*.61,8);
        const ripple=grain(16*u,v*1.61,16);
        const run=u+.013*fold+.005*ripple+.0022*grain(32*u,v*4,32)+.0008*grain(128*u,v*8,128);
        const q=run*tau;
        const roof=.5+.5*cos(3*q+.30*sin(2*q+r*3)+.39*fold);
        const shoulder=.5+.5*cos(5*q-1+2*r+.43*ripple);
        const wr=grain(32*run,v*.85,32),med=grain(64*run,v*1.35,64),fine=grain(128*run,v*2.2,128);
        const braid=.42*wr+.31*med+.19*fine+.08*grain(256*run,v*4.8,256);
        const cut=cap(.42+.58*braid+.13*fold);
        const edge=step(.34,.53,cut)*step(.65,.525,cut);
        const spume=(.5+.5*grain(128*run,v*7,128))*(.5+.5*grain(256*run,v*12,256));
        const flood=roof**3,thread=shoulder**4;
        const ridge=.22+.48*flood+.30*thread;
        const gleam=cap(.06+1.17*cut+.34*edge+.21*spume);
        const eye=step(.015,.235,r);
        const rim=step(.73,1.04,r);
        const lip=step(.94,1.02,r);
        const fade=step(1.002,.996,r);
        const waves=ridge*(.06+.78*gleam**2+.97*cut**3+.16*spume);
        if(layer){
          const sparkle=step(.4,.92,cut);
          const foam=cap(ridge*(.23*edge+.75*sparkle+.28*spume));
          p[k]=69+121*foam;p[k+1]=172+99*foam;p[k+2]=255;
          p[k+3]=255*fade*eye*step(.08,.90,r)*foam*(.35+.9*rim);
        }else{
          const shaft=(.23+.34*r+.23*rim)*eye;
          const lace=cap(1.25*edge-.68*abs(fine)+.42*spume-.31);
          const lipline=step(.55,.88,roof)*step(.98,.69,roof);
          const sheen=eye*(.48*lace*ridge+.17*lipline+.23*spume*step(.18,.9,r));
          const core=shaft*(.048+.96*waves+.14*edge*ridge+.062*flood)+rim*(.103+.19*cut)+lip*.177+sheen*.84;
          const surf=step(.52,1.25,core);
          const flash=surf*(.42+edge*.47+spume*.28);
          p[k]=3+11*core+54*core*core+151*flash+6*eye*thread;
          p[k+1]=5+102*core+113*core*core+64*flash+9*eye;
          p[k+2]=15+23*eye+235*core+54*core*core;
          p[k+3]=255*fade;
        }
      }
      g.putImageData(img,0,0);
    }
    paint(deep,0);paint(veil,1);
  }

  // The original Whirlpool's seeded foam and fast threads share the
  // same twist with these deeper, slower, irregular ribbons.
  const strands=(()=>{
    const sat=cap,smooth=x=>x*x*(3-2*x);
    function random(s) {
      return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    }
    const rng=random(913);
    const values=Float32Array.from({length:65536},()=>rng()*2-1);
    function noise(x,y) {
      const a=floor(x), b=floor(y), u=smooth(x-a), v=smooth(y-b);
      const i=(a&255),j=(a+1&255),k=(b&255)*256,l=(b+1&255)*256;
      return mix(mix(values[k+i],values[k+j],u),mix(values[l+i],values[l+j],u),v);
    }
    function texture(size,f) {
      const c=sheet(size), ctx=c.getContext('2d');
      const img=ctx.createImageData(size,size), data=img.data;
      for(let y=0;y<size;y++) for(let x=0;x<size;x++){
        const u=(2*x+1-size)/size, v=(2*y+1-size)/size;
        const r=hypot(u,v);
        if(r>1) continue;
        let i=(y*size+x)*4;
        const rgb=f(r,atan2(v,u),u,v);
        data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];data[i+3]=rgb[3]??255;
      }
      ctx.putImageData(img,0,0);
      return c;
    }
    function twist(r) {return 2.75*log(r+.19)+.24*r}
    function sky(seed) {
      // Lots of tiny changes in direction make the ribbons resemble the painted rim.
      return texture(696,(r,a,x,y)=>{
        const b=a-twist(r);
        const n=noise(x*5+seed,y*5), m=noise(14*x,14*y+17);
        const h=b+.18*sin(2*a+3*r+seed)+.08*n+.028*m;
        const w=h+.018*sin(11*h-4*r)+.014*noise(x*35,y*35);
        const arms=4;
        const river=.5+.5*cos(arms*h+.42*sin(h*3-7*r)+.25*sin(5*h+2*r));
        const band=pow(river,3);
        const sliver=pow(.5+.5*cos(arms*w+.32*sin(5*h-3*r)+.64*sin(3*h-7*r)-.53),17);
        const streak=sin(w*27+6*r)+.7*sin(43*w+3*r)+.52*sin(75*w-4*r)+.29*sin(158*w);
        const veil=sat(.5+.23*sin(10*w+6*r)+.19*streak+.28*m+.26*n);
        const crest=pow(.5+.5*cos(arms*w-.25+.44*sin(3*h-7*r)),32);
        const fleck=pow(veil,3);
        const tide=sat(.57+.28*sin(4*a-5*r)+.23*n+.07*streak);
        const strength=(.16+.84*step(.02,.87,r));
        const edge=pow(r,13);
        const body=(.32*river+.72*band+.26*veil+.33*band*streak+.08*n)*strength;
        const foam=(1.3*sliver+.84*crest+.38*band+1.7*fleck)*tide*strength;
        return [2+8*body+foam*17+10*edge,8+55*body+foam*82+68*edge,37+132*body+foam*65+101*edge];
      });
    }
    function threads(s) {
      return texture(472,(r,a,x,y)=>{
        const p=a-twist(r)*(.73+.22*s);
        const n=noise(x*9+s,y*9), m=noise(27*x,27*y+2);
        const tangent=p+.072*n+.035*m+.11*cos(3*a-2*r);
        const v=tangent+.012*sin(tangent*19);
        const line=(.52+.22*sin(21*v+2*r)+.14*sin(38*v-9*r)+.12*sin(58*v)+.09*sin(114*v+4*r));
        const clouds=sat(.48+.4*sin(6*p+3*r)+.3*n+.18*m);
        const gust=.31+.69*pow(.5+.5*cos(5*p+2*n),2);
        const glow=pow(sat(line),2.3)*clouds*gust;
        const hot=pow(.5+.5*cos(8*v-3*r),43)*pow(clouds,2);
        const k=(glow*1.2+hot*.52)*step(1,.82,r)*step(.01,.31,r);
        return [k*48,k*155,k*212];
      });
    }

    const g=deep.getContext('2d');
    g.save();
    g.translate(size/2,size/2);g.rotate(-.053);g.globalCompositeOperation='lighter';
    g.globalAlpha=.245;
    g.drawImage(sky(12),-size/2,-size/2,size,size);
    g.restore();
    const f=veil.getContext('2d');
    f.save();f.globalAlpha=.55;f.globalCompositeOperation='lighter';
    f.drawImage(threads(1),0,0,veil.width,veil.height);
    f.restore();
    return threads(2);
  })();

  // Dashes of light painted directly into the spiral.
  // A narrow broken line at the inner end broadens into a long streak.
  const mist=deep.getContext('2d');
  mist.save();mist.setTransform(size/(2*R),0,0,size/(2*R),size/2,size/2);
  seed=80172;
  for(let j=0;j<2380;j++){
    const r=sqrt((j+.5)/2380)*(R-.45);
    if(r<h-1.7)continue;
    const a=2.39996322973*j,x=r*cos(a),y=r*sin(a);
    const u=step(h-1.7,h+.72,r)*step(R-.55,R-5.45,r);
    const crest=(.5+.5*cos(4*(a-spiral(r/R))))**3;
    const l=step(h+1.2,R,r);
    const density=cos(4*(a-spiral(r/R))+.29*sin(3*a));
    if(rand()<.075+.23*(.5-.5*density)+.41*l)continue;
    mist.globalAlpha=u*(.60+.32*rand())*(1-.19*l)*(.18+.82*step(R-5.42,R-2.05,r));
    mist.fillStyle=rand()>.49?ocean(115+61*crest+18*rand(),.46+.43*cos(a*3-8*r/R)+.08*rand()):'#040b27';
    mist.beginPath();mist.ellipse(x,y,.41+.08*rand()+1.28*l*l,.24+.05*rand()-.15*l,a+1.18+.06*sin(4*a-8*r/R),0,tau);mist.fill();
  }
  mist.restore();
  // Caustics are baked into the fast layer. The fine broken strands pass
  // under the swarm independently of the darker folds in the pool.
  {
    const g=strands.getContext('2d'),sz=strands.width;
    g.save();g.translate(sz/2,sz/2);g.scale(sz/2,sz/2);g.globalCompositeOperation='lighter';
    seed=14955;
    for(let i=0;i<365;i++){
      const r=.103+.889*sqrt(rand()),a=spiral(r)+(i%4)*PI/2+(rand()-.5)*.77;
      const x=r*cos(a),y=r*sin(a);
      const rad=.00064+.0028*rand()**3;
      g.fillStyle=i%4?'#b8eeff':'#79ceff';
      g.globalAlpha=.36+.58*rand();
      g.beginPath();g.ellipse(x,y,rad*1.62,rad,a+1.2,0,tau);g.fill();
      if(i%9===0){
        g.globalAlpha=.37;
        g.drawImage(ice,x-.036,y-.036,.072,.072);
        g.fillStyle='#c1f6ff';
        g.globalAlpha=.8;
        g.beginPath();g.ellipse(x,y,.0023,.010,a+1,0,tau);g.fill();
      }
    }
    g.restore();
  }

  function oval(x,y,angle,a,b,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,max(.001,a),max(.001,b),angle,0,tau);c.fill();
  }

  // The nose is the rounded end. Two longer curves meet at the tail,
  // and smoothly become the other half of a circle as stretch reaches 0.
  function drop(x,y,heading,w,h,stretch,col,bend=0){
    if(stretch<.012){oval(x,y,heading,w,h,col);return}
    const dx=cos(heading),dy=sin(heading);
    const a=w*dx,b=w*dy,u=-h*dy,v=h*dx;
    const point=1+.88*stretch, neck=.55228475*(1-stretch)**2;
    const arc=.55228475,shoulder=arc+.27*stretch,lean=bend*stretch;
    c.beginPath();
    c.moveTo(x+a,y+b);
    c.bezierCurveTo(x+a+u*arc,y+b+v*arc, x+a*arc+u,y+b*arc+v,x+u,y+v);
    c.bezierCurveTo(x+u-a*shoulder,y+v-b*shoulder,
      x-a*point+u*(neck+lean),y-b*point+v*(neck+lean),
      x-a*point+u*lean,y-b*point+v*lean);
    c.bezierCurveTo(x-a*point-u*(neck-lean),y-b*point-v*(neck-lean),
      x-u-a*shoulder,y-v-b*shoulder,x-u,y-v);
    c.bezierCurveTo(x+a*arc-u,y+b*arc-v,x+a-u*arc,y+b-v*arc,x+a,y+b);
    c.closePath();c.fillStyle=col;c.fill();
  }

  function ocean(L,hue,f=1){
    const tone=mix(1,cap(L/113),f);
    const B=min(255,L+119*tone), A=min(254,max(3,(205-199*cap(hue)+.45*(L-124))*tone));
    return rgb(A,(L-.2126*A-.0722*B)/.7152,B);
  }

  const sky=c.createRadialGradient(0,0,R*.8,0,0,half*1.41);
  sky.addColorStop(0,'#03102c');sky.addColorStop(1,'#000002');
  function atmosphere(){
    c.fillStyle='#050b22';c.fillRect(-half*2,-half*2,half*4,half*4);
    c.globalCompositeOperation='lighter';
    c.fillStyle=sky;c.fillRect(-half,-half,2*half,2*half);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  const glow=c.createRadialGradient(0,0,R-2.7,0,0,R+5.5);
  for(const [x,y] of [[0,0],[.22,.1],[.30,.55],[.33,.93],[.36,.52],[.405,.21],[.65,.047],[1,0]])glow.addColorStop(x,'rgba(33,165,255,'+y+')');
  const haze=sheet(416),hc=haze.getContext('2d'),hr=R+5.5;
  hc.setTransform(208/hr,0,0,208/hr,208,208);
  hc.fillStyle=glow;hc.beginPath();hc.arc(0,0,hr,0,tau);hc.fill();
  function rim(){
    c.globalCompositeOperation='lighter';
    c.drawImage(haze,-hr,-hr,2*hr,2*hr);
    function line(r,l,col,start=0,len=tau){c.lineWidth=l;c.strokeStyle=col;c.beginPath();c.arc(0,0,r,start,start+len);c.stroke()}
    line(R,.19,'#7bfbff');line(R+.13,.046,'#c8ffff');
    line(R+1.18,.061,'#1853a1');line(R+1.71,.037,'#2166bc');
    for(let i=0;i<48;i++){
      const a=i*tau/48, len=i%4===0?.32:.14;
      c.strokeStyle=i%4===0?'#458bc1':'#133577';c.lineWidth=.053;
      c.beginPath();c.moveTo((R+1.44-len)*cos(a),(R+1.44-len)*sin(a));
      c.lineTo((R+1.44+len)*cos(a),(R+1.44+len)*sin(a));c.stroke();
    }
    for(let j=0;j<4;j++){
      const a=j*PI/2+.10*sin(j*14);
      const x=R*cos(a),y=R*sin(a);
      light(blue,x,y,4.3,.65);light(ice,x,y,1.45,.87);
      line(R+1.2,.061,'#309cff',a-.23,.39);
      line(R-.08,.09,'#a7ffff',a-.06,.11);
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
  }

  function save(quality,side=640){
    const output=sheet(side),g=output.getContext('2d');
    g.drawImage(canvas,0,0,side,side);
    // Quantize the transparent edges. WebP stores alpha losslessly.
    const image=g.getImageData(0,0,side,side);
    for(let i=3;i<image.data.length;i+=4)image.data[i]=round(image.data[i]/17)*17;
    g.putImageData(image,0,0);
    const data=output.toDataURL('image/webp',quality);
    if(!data.startsWith('data:image/webp;')) throw Error('Expected WebP output');
    c.clearRect(-half-1,-half-1,2*half+2,2*half+2);
    return data.split(',')[1];
  }
  c.setTransform(px,0,0,px,320,320);
  atmosphere();
  c.drawImage(deep,-R,-R,2*R,2*R);
  rim();
  const water=save(.83);

  // Convert the additive highlights to a transparent layer for the compositor.
  c.globalAlpha=.76;
  c.drawImage(veil,-R,-R,2*R,2*R);
  c.globalCompositeOperation='lighter';
  c.globalAlpha=.47;
  c.drawImage(strands,-R,-R,2*R,2*R);
  c.globalCompositeOperation='source-over';
  c.globalAlpha=1;
  const highlights=c.getImageData(0,0,640,640),pixels=highlights.data;
  for(let i=0;i<pixels.length;i+=4){
    const intensity=max(pixels[i],pixels[i+1],pixels[i+2]);
    if(!intensity)continue;
    for(let k=0;k<3;k++)pixels[i+k]=pixels[i+k]*255/intensity;
    pixels[i+3]=pixels[i+3]*intensity/255;
  }
  c.putImageData(highlights,0,0);
  const stream=save(.78,384);

  seed=-1852583677;
  for(let i=0;i<1570;i++){
    const r=(.085+.96*sqrt(rand()))*R;
    const a=spiral(r/R)+i%4*PI/2+(rand()-.5)*(.3+.9*rand());
    const x=r*cos(a),y=r*sin(a),z=rand(),spark=rand();
    const radius=(.11+.23*z)*(.97+.18*spark);
    const lum=97+90*z+27*spark+25*(z>.86);
    const hue=.5+.47*cos(4*a-8*r/R+rand()*2);
    if(z>.86)light(rand()>.5?ice:lilac,x,y,1.75,.36);
    drop(x,y,a-1.73,radius*1.42+.12*(.48+1.2*z),radius*.77,.96,color(lum,hue),-.27);
  }
  const foam=save(.82,448);

  c.setTransform(168,0,0,168,320,320);
  const colors=['#66ecff','#9bc7ff','#d3a4ff','#8efffa','#43abff'];
  for(let i=0;i<284;i++){
    const u=rand(),r=1+(.13+.62*rand())*sin(PI*u),a=rand()*tau;
    const x=r*cos(a),y=r*sin(a),s=rand();
    if(s>.6)light(ice,x,y,.055,.64);
    c.globalAlpha=min(1,2*sin(PI*u))*(.5+.5*rand());
    oval(x,y,a,.004+.007*s,.007+.012*s,s>.85?'#f2ffff':colors[i%colors.length]);
  }
  return {water,stream,foam,spray:save(.78,512)};
}

const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  const layers=await page.evaluate(artwork);
  for(const [name,data] of Object.entries(layers)){
    const asset=Buffer.from(data,'base64');
    await writeFile(new URL('../public/portal-'+name+'.webp',import.meta.url),asset);
    console.log(name,asset.length);
  }
}finally{await browser.close()}
