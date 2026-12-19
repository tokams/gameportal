// Orbit | Gameportal invitation renderer. One instance per active invitation.
// Both supported versions have three finders and one small alignment target.
const burstAt = 1.56;
export default {
  id: 'orbit',
  burstAt,
  settledAt: 3.8,
  lobbyScale: 0.835,
  supports(n) { return n === 37 || n === 41; },
  create(canvas, matrix) {
    if (!this.supports(matrix.length)) throw new RangeError('Unsupported QR size');
    if (canvas.width !== canvas.height) throw new RangeError('Expected a square canvas');
    let swarm = makeSwarm(canvas, matrix);
    return {
      draw(seconds) { swarm.render(seconds); },
      dispose() { swarm = null; }
    };
  }
};

// Gameportal | Orbit. A deterministic clock lets the same animation run live and on film.
function makeSwarm(canvas,qr) {
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  const {PI,sin,cos,round,sqrt,hypot,atan2,log,max,min,pow,abs,floor,exp}=Math, tau=PI*2;
  const n=qr.length, h=(n-1)/2, K=h-3, R=(h+.5)*1.46+1.7, field=R+6.2, half=field;
  const cap=t=>min(1,max(0,t)), mix=(a,b,t)=>a+(b-a)*t, frac=x=>x-floor(x);
  function step(a,b,x) {const k=cap((x-a)/(b-a));return k*k*(3-2*k)}
  function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  let seed=1291576;
  function sheet(n) {
    const cv=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(n,n) : document.createElement('canvas');
    cv.width=cv.height=n;
    // Keep repeated texture reads on the worker. Otherwise thousands of
    // paths can stall the display compositor as it starts showing the scene.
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
  function twist(id,r) {
    if(id===0) return 2.75*log(r+.19) + .24*r;
    if(id===1) return 3.7*log(r+.07);
    return -3.5*log(r+.23)-.35*r;
  }
  function sky(id,seed) {
    // Lots of tiny changes in direction make the ribbons resemble the painted rim.
    return texture(696,(r,a,x,y)=>{
      const b=a-twist(id,r);
      const n=noise(x*5+seed,y*5), m=noise(14*x,14*y+17);
      const h=b+.18*sin(2*a+3*r+seed)+.08*n+.028*m;
      const w=h+.018*sin(11*h-4*r)+.014*noise(x*35,y*35);
      const arms=id===0?4:id===1?2:2;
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
      if(id===0){
        const body=(.32*river+.72*band+.26*veil+.33*band*streak+.08*n)*strength;
        const foam=(1.3*sliver+.84*crest+.38*band+1.7*fleck)*tide*strength;
        return [2+8*body+foam*17+10*edge,8+55*body+foam*82+68*edge,37+132*body+foam*65+101*edge];
      }
    });
  }
  function threads(id,s) {
    return texture(472,(r,a,x,y)=>{
      const p=a-twist(id,r)*(.73+.22*s);
      const n=noise(x*9+s,y*9), m=noise(27*x,27*y+2);
      const tangent=p+.072*n+.035*m+.11*cos(3*a-2*r);
      const v=tangent+.012*sin(tangent*19);
      const line=(.52+.22*sin(21*v+2*r)+.14*sin(38*v-9*r)+.12*sin(58*v)+.09*sin(114*v+4*r));
      const clouds=sat(.48+.4*sin(6*p+3*r)+.3*n+.18*m);
      const gust=.31+.69*pow(.5+.5*cos((id===2?3:5)*p+2*n),2);
      const glow=pow(sat(line),2.3)*clouds*gust;
      const hot=pow(.5+.5*cos(8*v-3*r),43)*pow(clouds,2);
      const k=(glow*1.2+hot*.52)*step(1,.82,r)*step(.01,.31,r);
      if(id===0) return [k*48,k*155,k*212];
      if(id===1) return [k*66,k*113,k*196];
      return s===1?[k*188,k*59,k*206]:[k*62,k*129,k*218];
    });
  }

    const g=deep.getContext('2d');
    g.save();
    g.translate(size/2,size/2);g.rotate(-.053);g.globalCompositeOperation='lighter';
    g.globalAlpha=.245;
    g.drawImage(sky(0,12),-size/2,-size/2,size,size);
    g.restore();
    const f=veil.getContext('2d');
    f.save();f.globalAlpha=.55;f.globalCompositeOperation='lighter';
    f.drawImage(threads(0,1),0,0,veil.width,veil.height);
    f.restore();
    return threads(0,2);
  })();

  // Dashes of light painted directly into the spiral at load time.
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
  function tintAt(a,r){
    const f=step(0,.24,r),w=(.5+.5*cos(4*a))**3.1;
    return {L:mix(105,115+76*w,f),H:cap(.58+f*(.395*cos(4*a)+.15*cos(2*a+r*18)))};
  }

  let rot,face=1;
  const stars=Array.from({length:104},()=>({x:(rand()-.5)*half*2,y:(rand()-.5)*half*2,r:.026+.064*rand()**3,ph:rand()*tau,speed:.4+rand()*.52}));

  // Keep the opening trajectories independent of the stars.
  seed=-1852583677;
  const particles=[],tiles=[];
  // Each member gets a different approach, duration, orbit, and final phase.
  function mote(x,y,sign,type=0){
    const r=hypot(x,y),a=atan2(y,x),ph=tau*rand(),j=rand();
    const t1=2.70+.34*(r/R)+.27*rand()+.13*sin(4*a-8*r/R)+.14*(type===1);
    const t0=t1-1.03-.4*rand(),z=rand();
    const rc=(.085+sqrt(rand())*.96)*R, initial=tau*floor(4*rand())/4+(rand()-.5)*(.3+.9*rand());
    const q={x,y,sign,r,a,ph,j,t0,t1,z,rc,initial,type,speed:.76+rand()*.61};
    particles.push(q);return q;
  }
  // The three targets and the small alignment target are occupied by orbiting arc segments.
  const wells=[[-K,-K],[K,-K],[-K,K],[K-3,K-3]];
  const metric=(x,y,b)=>mix(hypot(x,y),(x**6+y**6)**(1/6),b);
  function nearMark(x,y){
    for(let i=0;i<wells.length;i++){
      let [a,b]=wells[i];if(abs(x-a)>4.7||abs(y-b)>4.7)continue;
      if(metric(x-a,y-b,i===3?.56:.35)<(i===3?2.89:4.08))return true;
    }
    return false;
  }
  for(let y=-h;y<=h;y++)for(let x=-h;x<=h;x++){
    if(nearMark(x,y))continue;
    mote(x,y,qr[y+h][x+h]?-1:1);
  }
  // Keep the same opening seed as the denser version.
  for(let i=0,total=round(PI*(R-.95)**2);i<total;i++)if(sqrt((i+.4)/total)*(R-.95)>=h-.1){rand();rand();rand();rand();rand()}
  // Each polar segment has a separate path and independent colour. No marker bitmap.
  for(let wi=0;wi<wells.length;wi++){
    const [x,y]=wells[wi],small=wi===3;
    for(let b=0;b<=(small?3:4);b++){
      const count=[1,7,14,21,27][b],pitch=tau/count;
      for(let i=0;i<count;i++){
        const a=i*pitch+wi*.9+b*.72,q=mote(x+b*cos(a),y+b*sin(a),b%2===0?1:-1,1);
        q.sign=small?(b%2?1:-1):(b===0||b%2?-1:1);
        Object.assign(q,{wi,b,count,pitch,ax:x,ay:y,aa:a,small});
        tiles.push(q);
      }
    }
  }

  // Four current lines are shared by the free, landing and resident populations.
  const qturn=PI/2, bend=r=>2.5*log(.13+r/R);
  const dk=1.25,brake=2.18,v0=.925+.7*dk,v1=.31;
  function flow(t){
    if(t<dk)return -.925*t-.35*t*t;
    const u=min(1,(t-dk)/brake);
    const travel=v1*(t-dk)+(v0-v1)*brake*(u-u*u*u+.5*u*u*u*u);
    return -.925*dk-.35*dk*dk-travel;
  }
  const wrap=a=>a-tau*floor((a+PI)/tau);
  // Match the original opening to nearby slots in spiral coordinates.
  // Distances in the direction of travel are weighted by radius.
  const sources=particles.map(q=>({rc:q.rc,ph:q.ph,j:q.j,z:q.z,init:q.initial}));
  const order=[...particles].sort((a,b)=>b.r-a.r);
  for(const q of order){
    q.t0=burstAt+.12*q.j;
    q.t1=2.45+1.06*q.r/R+.078*sin(q.a*4-7*q.r/R)+.047*q.j;
    q.end=q.a-bend(q.r)-flow(q.t1)+.22;
  }
  const projected=s=>s.init+.23*(.5-s.z)*dk;
  function price(q,s){
    const delta=wrap(projected(s)-q.end);
    return ((q.r-.72*s.rc)**2)*1.7+((q.r+5)*delta*.61)**2;
  }
  for(const q of order){
    let id=0,val=1e9;
    for(let k=0;k<sources.length;k++){const d=price(q,sources[k]);if(d<val){val=d;id=k}}
    q.src=sources[id];sources[id]=sources[sources.length-1];sources.pop();
  }
  for(let pass=0;pass<3;pass++)for(let i=1;i<order.length;i++){
    const q=order[i];
    for(let j=max(0,i-180);j<i;j++){
      const p=order[j];if(price(q,p.src)+price(p,q.src)+.001 < price(q,q.src)+price(p,p.src)){
        const m=q.src;q.src=p.src;p.src=m;
      }
    }
  }
  for(const q of particles)q.correct=wrap(q.end-projected(q.src))-.22;
  // A handful of seeds outside the lip, the rest of the current is painted.
  const lanes=[];
  for(let arm=0;arm<4;arm++)for(let j=0;j<15+(arm%2);j++)lanes.push({
      a:arm*qturn,phase:(j+rand()*.8)/(15+(arm%2))+.11*arm,width:(rand()-.5)*.16,
      ph:rand()*tau,z:rand(),arm,row:j%4,rnd:rand()});
  let stream=0;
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
  function flight(q,t,x,y,angle,major,minor,L,H,k){
    const u=cap(k),ease=step(.05,1,u**.84),f=step(.23,.93,k);
    const s=q.src;
    const base=s.rc+.85*sin(s.ph+2*t)+(.5-s.j)*.6*t;
    // Pull each drop into the eye, then launch it along its own spoke.
    // Keep the angular bend at the source radius during launch so the
    // motion reads as an outward blast before the streams curl into cells.
    const charge=step(.49+.24*s.j,burstAt-.08,t);
    const age=t-q.t0;
    const launch=cap(age/(.44+.26*(1-s.z)));
    const travel=1-(1-launch)**3;
    const jet=step(-.06,.05,age)*(1-step(.08,.53,age));
    const reach=.48*base+.48*q.r+R*(.07+.19*s.z);
    const radius=mix(base,mix(.14*base,reach,travel),charge);
    const ra=mix(radius,hypot(x,y),ease);
    const ph=s.init+.23*(.5-s.z)*min(t,dk)+.07*sin(s.ph+3*t)*(1-ease);
    const da=atan2(y*q.x-x*q.y,x*q.x+y*q.y);
    const ang=bend(mix(ra,base,charge*(1-ease)))+ph+stream+.97*charge*(travel-1)
      +ease*(q.correct+da+flow(q.t1)-stream+min(0,t-q.t1)*(-.52));
    const land=step(.946,1,k);
    const px=mix(ra*cos(ang),x,land),py=mix(ra*sin(ang),y,land);
    const spark=.5+.5*sin(s.ph+t*5.4);
    const a=ang-1.73+.94*charge*(travel-1)+1.73*jet;
    const bank=sin(PI*step(.34,.92,u))**2;
    const dir=a+.5*atan2(sin(2*(angle-a)),cos(2*(angle-a)))*f-.46*bank;
    const front=s.z>.86;
    const lu=mix(97+90*s.z+27*spark+25*front,L,f)+25*bank+65*jet;
    const hue=mix(.5+.47*cos(4*ang-8*ra/R+2*t+s.j*2),H,f);
    const tail=(1-f)*(.48+1.2*s.z)*(.46+.49*step(.55,1.6,t));
    const size=(.11+.23*s.z)*(.97+.18*spark);
    const cl=k<.35?color(lu,hue):ocean(lu,hue,f);
    if(front&&f<.98)light(s.j>.5?ice:lilac,px,py,1.75,.36*(1-f));
    const stretch=step(1,.915,k);
    const wide=mix(size*1.42+.18*tail,major,f)+jet*(.23+1.06*s.z);
    const high=mix(size*.77,minor,f)*(1-.22*bank);
    drop(px,py,dir,wide,high*(1-.34*f*stretch),stretch,cl,-.27);
  }

  function ocean(L,hue,f=1){
    const tone=mix(1,cap(L/113),f);
    const B=min(255,L+119*tone), A=min(254,max(3,(205-199*cap(hue)+.45*(L-124))*tone));
    return rgb(A,(L-.2126*A-.0722*B)/.7152,B);
  }
  function crest(a,r){
    const t=a-bend(r)-stream;
    return (.5+.5*cos(4*t))**3.9;
  }


  // Every data point has an independent queue. Each member has one address
  // and one stay, with an uninterrupted approach and an open-ended exit.
  const active=particles.filter(p=>!p.type),far=[],near=[],held=[],cuts=[];
  const overlap=.112, wavePeriod=qturn/v1, cycle=1.5*wavePeriod, anchor=4.12;
  const hash=x=>frac(sin(x*132.74+39.2)*31731.3109);
  function smoother(x){x=cap(x);return x*x*x*(10+x*(-15+6*x))}
  function sweep(s){
    const D=.104,u=cap(s/D);
    return D*u*u*u*(1-.5*u)+max(0,s-D)
  }
  for(let i=0;i<active.length;i++){
    const q=active[i];q.id=i;
    const pod=n*floor((q.y+h)/2.4)+floor((q.x+h)/2.4);
    q.pod=pod;
    const phase=frac((flow(anchor)+bend(q.r)-q.a)/qturn);
    const group=floor(hash(pod+.21)*3);
    q.first=anchor+cycle*frac((phase+.5*group+.12*(hash(pod)-.5))/1.5)+.16*q.j;
    q.off=.035*cos(q.ph);q.dir=q.a+1.16+q.off;
    const scale=hash(i*.32+4.86);
    q.w=.391+.048*scale**.83;
    q.h=.355+.043*(.39*scale+.61*hash(i*2.513));
    q.freq=6+2*floor(3*hash(i+5.311));
  }
  function start(q,i){
    return q.first+cycle*i;
  }
  // A change of aspect ratio, with the centre fixed. Each dot responds
  // to the wave at its location and also oscillates at its own phase.
  function contour(q,phase){
    const common=sin(phase*8-2*q.a+.40*q.r);
    const wobble=.074*sin(phase*q.freq+q.ph)+.024*common;
    return {w:q.w*(1+wobble),h:q.h/(1+wobble),
      dir:q.dir+.32*sin(q.ph-4*phase)+.08*common};
  }
  function surface(q,t){
    const phase=flow(t),shape=contour(q,phase);
    if(q.sign<0)return {hue:.5,lum:16,...shape};
    const u=frac(phase/PI)*phases,i=floor(u),part=u-i;
    const a=q.a-bend(q.r)-PI*i/phases,z=tintAt(a,q.r/R),b=tintAt(a-PI/phases,q.r/R);
    return {hue:mix(z.H,b.H,part),lum:mix(z.L,b.L,part),...shape};
  }

  // A resting school is one lit stencil. Only lift a dot out for an actual
  // exchange, leaving no copy of that address underneath the two swimmers.
  // The outer school extends farther on 41 × 41 invitations.
  // Keep roughly the original texture allocation without clipping the fringe.
  const span=2*Math.ceil(R-1.72),unit=Math.floor(702/span),res=unit*span;
  const plate=sheet(res);
  function plane(cv){
    const g=cv.getContext('2d');
    g.setTransform(unit,0,0,unit,res/2,res/2);
    return g;
  }
  // Each phase stores the resting marks only. Moving members never
  // enter the atlas. Remove addresses from the phase during contact.
  // Only the original N x N points carry information. The continuation
  // outside that field is in the same pitch, colour wave and shape family.
  // Thin and bend the last two rows by distance to the common centre.
  const fringe=[],limit=R-2.72;
  seed=436728;
  for(let j=-floor(limit);j<=floor(limit);j++)for(let i=-floor(limit);i<=floor(limit);i++){
    const d=max(abs(i),abs(j))-h;
    if(d<1)continue;
    const r=hypot(i,j);
    if(r>limit-.12 || nearMark(i,j))continue;
    const a=atan2(j,i);
    const taper=step(limit-2.55,limit+.2,r);
    const bendOut=step(.16,6.52,d);
    const drift=.36*bendOut+.055;
    const xx=i+(rand()-.5)*drift,yy=j+(rand()-.5)*drift;
    const da=.024*bendOut+.014*sin(a*4+r*.21)*bendOut;
    const x=xx*cos(da)-yy*sin(da),y=xx*sin(da)+yy*cos(da);
    const scale=rand(), ph=rand()*tau;
    const w=.391+.048*scale**.83,b=.355+.043*(.39*scale+.61*rand());
    fringe.push({x,y,a,r,ph,freq:6+2*floor(rand()*3),dir:a+1.16+.36*taper+.035*cos(ph),
      w:w*(1+.10*bendOut-.07*taper), h:b*(1-.08*bendOut-.24*taper),
      k:(1-.38*taper),bright:rand()>.49});
  }
  function border(g,phase,amount=1){
    for(const q of fringe){
      const z=tintAt(q.a-bend(q.r)-phase,q.r/R);
      const open=amount<1?step(.09+.08*cos(q.ph),.92+.08*sin(q.ph),amount):1;
      g.globalAlpha=q.k*step(0,.85,open);
      const shape=contour(q,phase);
      g.fillStyle=q.bright?ocean(z.L,z.H):ocean(16,.5);
      if(open<1){
        const flight=1-open,da=flight*(.26+.028*cos(q.ph));
        const r=q.r+(R-.36-q.r)*.62*flight;
        const x=r*cos(q.a+da)+open*(q.x-q.r*cos(q.a));
        const y=r*sin(q.a+da)+open*(q.y-q.r*sin(q.a));
        drop(x,y,shape.dir-PI+da,shape.w,shape.h*(1-.52*flight),step(0,.44,flight),g.fillStyle,-.13);
      }else{
        g.beginPath();g.ellipse(q.x,q.y,shape.w,shape.h,shape.dir,0,tau);g.fill();
      }
    }
    g.globalAlpha=1;
  }

  const rest=plate.getContext('2d'),phases=22;
  const atlas=Array.from({length:phases},(_,index)=>{
    const cell=sheet(res),g=plane(cell);
    border(g,PI*index/phases);
    for(const q of active){
      const z=tintAt(q.a-bend(q.r)-PI*index/phases,q.r/R);
      g.fillStyle=q.sign>0?ocean(z.L,z.H):ocean(16,.5);
      const shape=contour(q,PI*index/phases);
      g.beginPath();g.ellipse(q.x,q.y,shape.w,shape.h,shape.dir,0,tau);g.fill();
    }
    return cell;
  });
  for(const q of active){
    q.l=round(res/2+(q.x-.5)*unit);q.t=round(res/2+(q.y-.5)*unit);
    q.bw=round(res/2+(q.x+.5)*unit)-q.l;q.bh=round(res/2+(q.y+.5)*unit)-q.t;
  }
  function drawRest(t){
    if(t<3.64){
      border(c,stream,step(2.72,3.58,t));
      for(const q of cuts)q.free=true;
      for(const q of active){
        if(q.free)continue;
        const m=surface(q,t);
        oval(q.x,q.y,m.dir,m.w,m.h,ocean(m.lum,m.hue));
      }
      for(const q of cuts)q.free=false;
      return;
    }
    const u=frac(stream/PI)*phases,i=floor(u),part=u-i;
    rest.globalCompositeOperation='copy';
    rest.globalAlpha=1-part;
    rest.drawImage(atlas[i],0,0);
    rest.globalCompositeOperation='lighter';
    rest.globalAlpha=part;
    rest.drawImage(atlas[(i+1)%phases],0,0);
    rest.globalAlpha=1;
    for(const q of cuts)rest.clearRect(q.l,q.t,q.bw,q.bh);
    c.drawImage(plate,-span/2,-span/2,span,span);
  }
  // Dotted finder and alignment eddies. The centreline spacing stays
  // constant while the surrounding beads move tangentially in each band.
  // Restrained contrast between the beads preserves the scan lines.
  const inkDark=38,inkLight=117,lightFloor=121,inkEdge=125,eyeRound=0.256;
  function roundness(small){return small?0.55:eyeRound}
  const ringSize=152,range=4.68;
  function medallion(small){
    const cell=sheet(ringSize),g=cell.getContext('2d');
    const pixels=g.createImageData(ringSize,ringSize),p=pixels.data;
    const maxB=small?3:4;
    for(let j=0,o=0;j<ringSize;j++)for(let i=0;i<ringSize;i++,o+=4){
      const x=(2*(i+.5)/ringSize-1)*range,y=(2*(j+.5)/ringSize-1)*range;
      const r=metric(x,y,roundness(small)),a=atan2(y,x);
      if(r>maxB+.30)continue;
      const outside=step(maxB-.20,maxB+.24,r);
      const band=small?step(.44,.58,r)*step(1.57,1.43,r):step(1.42,1.58,r)*step(2.58,2.42,r);
      const outer=step(maxB-.58,maxB-.42,r);
      const level=mix(mix(inkDark,inkLight,band),inkEdge,outer);
      const lum=level+2.5*sin(4*a+2*r)+2*cos(7*a-r);
      const H=.48+.26*cos(4*a+r*2);
      const tone=cap(lum/113),B=min(255,lum+119*tone),A=min(254,max(3,(205-199*H+.45*(lum-124))*tone));
      p[o]=A;p[o+1]=(lum-.2126*A-.0722*B)/.7152;p[o+2]=B;
      p[o+3]=255*(1-outside*.9)*step(maxB+.30,maxB+.02,r);
    }
    g.putImageData(pixels,0,0);return cell;
  }
  const largeEye=medallion(false),smallEye=medallion(true);
  function drawWells(t){
    const progress=step(3.11,3.50,t);
    if(progress>0){
      c.globalAlpha=progress;
      for(let j=0;j<4;j++){
        const [cx,cy]=wells[j];
        c.drawImage(j===3?smallEye:largeEye,cx-range,cy-range,range*2,range*2);
      }
      c.globalAlpha=1;
    }
    for(const q of tiles){
      const {ax,ay,wi,b,aa,small,ph,sign}=q;
      const a=aa-.36*(t-3.1)/(1+b*.24)+.017*sin(1.7*t+wi+.39*b);
      const co=cos(a),si=sin(a);
      const radius=b/metric(co,si,roundness(small));
      const x=ax+radius*co,y=ay+radius*si;
      const field=tintAt(atan2(y,x)-bend(hypot(x,y))-stream,hypot(x,y)/R);
      const lum=sign<0?21+3*cos(ph+1.2*t):max(lightFloor,field.L*0.86)+5*sin(ph+1.34*t);
      const hue=cap(field.H+.065*sin(ph+.72*t));
      const ell=.051*sin(ph+2.5*t)+.016*cos(1.34*t+wi+b*.8);
      const w=(.396+.031*cos(ph))*(1+ell),minor=(.371+.019*sin(ph))/(1+ell);
      const angle=a+1.45+.24*sin(q.ph+1.74*t);
      if(t<q.t1) flight(q,t,x,y,angle,w,minor,lum,hue,(t-q.t0)/(q.t1-q.t0));
      else oval(x,y,angle,w,minor,ocean(lum,hue));
    }
  }

  // A uniformly timed half circle at Rayleigh-distributed radii gives
  // a half-normal depth distribution. Arrivals use the rear quarter arc,
  // while departures arch out and return to the surrounding current.
  const approach=4.72, release=5.56, depthSigma=1.94;
  function body(q,i){
    if(q.motion&&q.motion.i===i)return q.motion;
    if(q.reserve&&q.reserve.i===i)return q.reserve;
    const key=(q.id+1)*4.13479+i*167.902;
    const row=hash(q.pod+17.32*i);
    const glide=hash(key+3.61), rough=hash(key+5.46);
    const peak=depthSigma*sqrt(-2*log(1-.996*hash(key+9.54)));
    const front=hash(key+21.55)>.076;
    const length=.32+.67*hash(key+12.7)**1.04;
    const girth=.40+.58*hash(key+18.12)**1.13;
    const m={i,row,glide,rough,peak,front,length,girth,phase:tau*hash(key+13.42)};
    if(i%2===0)q.motion=m;else q.reserve=m;
    return m;
  }
  // Smooth screen-space flow. Each point has exactly one QR address.
  // Neither the angle field nor the small lateral correction picks a
  // neighbour to visit. The derivatives stay continuous across tile edges.
  function swimmer(q,i,t,yaw,base){
    const acq=i===0?q.t1:start(q,i-1)+overlap,hit=start(q,i);
    const inbound=t<acq,escape=t>hit;
    const dt=inbound?acq-t:escape?t-hit:0;
    if(inbound&&dt>=approach || escape&&dt>=release)return null;
    const {row,glide,rough,peak,front,length,girth,phase}=body(q,i);
    let x=q.x,y=q.y,z=0,angle=base.dir;
    let L=base.lum,H=base.hue,w=base.w,b=base.h,alpha=1,env=0;
    const forward=!inbound&&front;
    if(inbound||escape){
      const s=sweep(dt);
      const catchUp=step(.38,.02,dt);
      angle+=(q.dir-base.dir)*step(0,.18,dt);
      const u=cap(dt/(inbound?approach:release));
      const soft=step(0,.115+.03*step(1,3,peak),dt);
      const arc=sin((inbound?PI*.5:PI)*u);
      z=(forward?1:-1)*peak*arc*soft;
      const r=q.r,a=q.a;
      const chaos=step(0,2.52,s);
      const loose=step(.08,2.23,s);
      const swing=sin(s*1.07+phase);
      let rad,theta;
      if(inbound){
        const span=R-1.4-r;
        const speed=2.30+.9*row+.43*catchUp;
        const radius=r+span*(1-exp(-s*speed/max(1,span)));
        rad=radius+chaos*(.41+.54*rough)*(.76*swing+.47*sin(1.89*s+.43*phase));
        theta=a+(.282+.088*catchUp)*s+1.99*log((radius+4.5)/(r+4.5))+
          chaos*(s*(.18+.16*row+.09*rough)+.097*sin(.97*s+phase)+.039*sin(2.18*s+q.ph));
        env=1-exp(-1.19*s);
        angle+=theta-a+env*(.034+.11*sin(phase+.52*s))+chaos*(.23*swing+.12*sin(q.ph+1.61*s));
      }else if(forward){
        // The first kick follows the vortex tangent. Its acceleration
        // is continuous at impact and the extra speed decays into flow.
        const v=cap(s/3.32);
        const kick=1-exp(-3.5*s);
        const slide=.76*s+.44*(3.32*v*v*v*(1-.5*v)+max(0,s-3.32));
        const bank=1-exp(-.066*slide*slide);
        const drift=(R*(.72+.17*glide)-r)*bank;
        const nudge=(.94+.34*rough)*kick*exp(-.78*s)*step(.1,3,r);
        rad=r+drift-nudge+bank*(.75*swing+.31*sin(s*.61+q.ph));
        const burst=(3.63+1.23*row)/(r+4.7);
        theta=a-(.29+.042*row+.018*rough)*slide-.042*drift-burst*kick+
          .031*bank*sin(.59*s+q.ph);
        if(r<3.0)rad+=step(3,0,r)*kick*1.86*exp(-.35*s);
        env=1-exp(-1.95*s);
        angle+=theta-a+env*(.037*sin(phase+1.18*s)-q.off);
        // Trajectory turns from inward to outward with the spiral.
        angle+=step(.24,2.32,s)*(.17+.095*step(.82,.23,r/R));
        if(r<3.0)angle+=.91*step(3,0,r)*step(1.88,.03,s)*step(0,.12,s);
      }else{
        const bank=1-exp(-.082*s*s);
        const drift=(R*(.68+.19*glide)-r)*bank;
        const lift=1-exp(-3.7*s);
        rad=r+drift-.94*lift*exp(-.81*s)*step(.1,3,r)+bank*(1.31*swing+.44*sin(1.73*s+phase));
        theta=a-(.38+.19*row)*s-.064*drift-2.6*lift/(r+4.2)+chaos*(.142*swing+.065*sin(2.3*s+q.ph));
        env=1-exp(-1.38*s);
        angle+=theta-a+env*(.31+.19*swing+.08*sin(s*1.9+q.ph));
      }

      x=rad*cos(theta);y=rad*sin(theta);
      // Near members share the local colour band. Wake, shading and
      // long white glints are deliberately absent even at maximum depth.
      const tint=.5+.44*cos(2.27*row+q.r*.18+.93*s+.5*sin(t*.48));
      const softDepth=abs(z)/(1.9+abs(z));
      const travel=cap(.08+.86*tint+q.off);
      if(forward){
        const band=tintAt(theta-bend(rad)-stream,rad/R);
        const tintWeight=.80-.28*loose;
        H=mix(H,mix(travel,band.H,tintWeight),env);
        const carry=q.sign>0?142:30;
        L=mix(L,mix(carry,.73*band.L+8,step(.22,2.45,s)),env);
        // Scale settles into an intrinsic size with weak perspective.
        // The largest bodies stay close to the dimensions of resting dots.
        w=mix(w,.44*length,env);
        b=mix(b,.262*girth,env);
        alpha=1-env*(.27+.14*softDepth+.08*loose);
        alpha*=1-smoother((dt-3.86)/1.70);
      }else{
        H=mix(H,travel,env);
        L=mix(L,98+47*tint+10*swing,env);
        w=mix(w,.409*length*(1-.27*softDepth),env);
        b=mix(b,.25*girth*(1-.30*softDepth),env);
        const vis=inbound?1-smoother((dt-3.25)/1.47):1-smoother((dt-3.84)/1.72);
        alpha=vis*(1-env*(.14+.18*softDepth));
      }
    }
    // The outgoing path is expressed in portal coordinates. Compensate
    // distance magnification in the front view, but keep true parallax.
    const mag=66/(66-z),factor=forward?1:mag;
    let x0=x*factor,y0=y*factor;
    if(forward&&env>0){
      const ease=.56*step(.18,.66,env)*step(3.1,1.54,sweep(dt))*step(h+1.1,h-.6,max(abs(x),abs(y)));
      // Sub-cell flow gently favours overlap. Most of the correction is
      // normal to the trajectory, keeping the along-track speed steady.
      const dx=.079*sin(tau*x),dy=.079*sin(tau*y);
      const ax=cos(angle),ay=sin(angle),drift=.68*(dx*ax+dy*ay);
      x0-=ease*(dx-ax*drift);
      y0-=ease*(dy-ay*drift);
      const axd=abs(x0),ayd=abs(y0);
      if(axd>7&&ayd>7){
        const sm=x0>0&&y0>0,mid=sm?K-3:K;
        const d=max(abs(axd-mid),abs(ayd-mid));
        const cover=1-step(sm?2.9:4.05,sm?4.1:5.3,d);
        alpha*=1-.95*step(0,.6,env)*cover;
      }
    }
    const xx=x0+z*Math.tan(yaw)*mag,yy=y0-.034*z;

    // A pointed tail appears only while moving. The resting shape
    // takes a damped, area-preserving compression on impact.
    const stretch=step(.003,inbound?.124:.129,dt);
    const age=t-acq;
    if(!inbound&&!escape&&age<.36){
      const splash=.177*sin(31*age)*exp(-8.3*age)*step(.36,.27,age);
      w*=1-splash;b/=1-splash;
    }
    if(stretch){
      const kick=escape?step(.54,.12,dt):step(.54,.06,dt);
      const ordinary=1-.07*stretch;
      w*=ordinary*(1+.052*kick*stretch);
      b*=1-stretch*(.165+.23*kick);
    }
    return {x:xx,y:yy,z,w:w*mag,h:b*mag,px:x,py:y,dir:angle,stretch,
            hue:H,L,alpha,env,id:q.id+':'+i,slot:q.id};
  }

  function queue(t,yaw){
    far.length=near.length=held.length=cuts.length=0;
    for(const q of active){
      const assembling=t<q.t1;
      if(assembling){q.initialLook=surface(q,t);cuts.push(q)}
      const latest=floor((t-q.first)/cycle);
      const hit=latest>=0?start(q,latest):-1;
      const next=start(q,latest+1);
      const lifting=t-hit<=overlap+.36||!assembling&&t-q.t1<.36;
      if(lifting)cuts.push(q);
      let base;
      const queueOne=i=>{
        if(!base)base=surface(q,t);
        const m=swimmer(q,i,t,yaw,base);
        if(!m)return;
        if(m.z<0)far.push(m);
        else if(m.z>0)near.push(m);
        else held.push(m);
      };
      if(latest>=0&&t-hit<release)queueOne(latest);
      if(lifting)queueOne(latest+1);
      if(next+overlap-t<approach)queueOne(latest+2);
    }
    far.sort((m,n)=>m.z-n.z);
    near.sort((m,n)=>m.z-n.z);
  }
  function school(batch){
    for(const m of batch){
      const {x,y,z,w,h,dir,L,hue,alpha}=m;
      c.globalAlpha=alpha;
      const billboard=(1/face-1)*m.env;
      if(face<.9999){c.save();c.translate(x,y);c.scale(1+billboard,1);c.translate(-x,-y)}
      drop(x,y,dir-PI,w,h,m.stretch,ocean(L,hue),-.105);
      if(face<.9999)c.restore();
    }
    c.globalAlpha=1;
  }

  function silk(x,y){
    const r=hypot(x,y),ph=atan2(y,x)-stream-bend(r);
    return .54+.345*cos(4*ph+.42*sin(.33*r+2*ph))+.081*sin(9*ph+.1*r);
  }

  function shoals(t){
    const strength=step(1.21,2.74,t);
    if(strength<.001)return;
    for(const q of lanes){
      const u=frac(q.phase+.103*t);
      const r=R*1.12*(1-u)**.68;
      const a=stream+bend(r)+q.a+q.width+.053*sin(8*u+q.arm+.55*t);
      const x=r*cos(a),y=r*sin(a);
      const density=step(0,.068,u)*step(.98,.69,u);
      const group=.43+.57*(.5+.5*cos(u*21-q.arm*2.1+q.row*.19-.92*t))**2;
      const velocity=atan2(r*(.32+.103*1.10*.68*2.5*R/((.13*R+r)*(1-u)**.32)),.103*R*1.10*.68/(1-u)**.32);
      const dir=a+velocity;
      const hot=.5+.5*cos(2*a-.31*r+q.row*.74+.35*t);
      const col=color(166+53*q.z,.13+.82*hot);
      const scale=(.23+.85*q.z)*(.82+.42*group);
      const amt=strength*density*(.63+.36*step(14,25,r))*(.41+.58*q.z)*group;
      if(q.z>.76&&q.row%2===0)light(hot>.5?ice:lilac,x,y,1.42,amt*.42);
      c.globalAlpha=amt;
      drop(x,y,dir-PI,.44*scale,.22*scale,.96,col,-.16);
    }
    c.globalAlpha=1;
  }
  const sky=c.createRadialGradient(0,0,R*.8,0,0,half*1.41);
  sky.addColorStop(0,'#03102c');sky.addColorStop(1,'#000002');
  function atmosphere(t){
    c.fillStyle='#050b22';c.fillRect(-half*2,-half*2,half*4,half*4);
    c.globalCompositeOperation='lighter';
    c.fillStyle=sky;c.fillRect(-half,-half,2*half,2*half);
    for(let q of stars){
      if(abs(q.x)>half||abs(q.y)>half||q.x*q.x+q.y*q.y<R*R)continue;
      let blink=(.5+.5*sin(t*q.speed+q.ph))**12;
      if(q.r>.057)light(ice,q.x,q.y,.5,.32*blink);
      c.globalAlpha=.28+.68*blink;
      oval(q.x,q.y,0,q.r,q.r,'#ccddff');
    }
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  const glow=c.createRadialGradient(0,0,R-2.7,0,0,R+5.5);
  for(const [x,y] of [[0,0],[.22,.1],[.30,.55],[.33,.93],[.36,.52],[.405,.21],[.65,.047],[1,0]])glow.addColorStop(x,'rgba(33,165,255,'+y+')');
  const haze=sheet(416),hc=haze.getContext('2d'),hr=R+5.5;
  hc.setTransform(208/hr,0,0,208/hr,208,208);
  hc.fillStyle=glow;hc.beginPath();hc.arc(0,0,hr,0,tau);hc.fill();
  function rim(t){
    c.globalCompositeOperation='lighter';
    c.drawImage(haze,-hr,-hr,2*hr,2*hr);
    function line(r,l,col,start=0,len=tau){c.lineWidth=l;c.strokeStyle=col;c.beginPath();c.arc(0,0,r,start,start+len);c.stroke()}
    line(R,.19,'#7bfbff');line(R+.13,.046,'#c8ffff');
    line(R+1.18,.061,'#1853a1');line(R+1.71,.037,'#2166bc');
    for(let i=0;i<48;i++){
      const a=i*tau/48+t*.022, len=i%4===0?.32:.14;
      c.strokeStyle=i%4===0?'#458bc1':'#133577';c.lineWidth=.053;
      c.beginPath();c.moveTo((R+1.44-len)*cos(a),(R+1.44-len)*sin(a));
      c.lineTo((R+1.44+len)*cos(a),(R+1.44+len)*sin(a));c.stroke();
    }
    for(let j=0;j<4;j++){
      const a=rot+j*PI/2+.10*sin(t+j*14);
      const x=R*cos(a),y=R*sin(a);
      light(blue,x,y,4.3,.65);light(ice,x,y,1.45,.87);
      line(R+1.2,.061,'#309cff',a-.23,.39);
      line(R-.08,.09,'#a7ffff',a-.06,.11);
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
  }
  function pulse(t,charge){
    const age=t-burstAt;
    const wave=cap(age/.52);
    const r=R*(.08+1.02*(1-(1-wave)**2));
    c.globalCompositeOperation='lighter';
    light(lilac,0,0,R*.84,charge*.85);
    light(ice,0,0,R*(.18+.58*charge),charge);
    const flash=step(-.22,.035,age)*step(.34,.035,age);
    if(flash>0){
      light(ice,0,0,R*.66,flash);
      c.save();
      c.scale(1,.067);
      light(blue,0,0,R*1.46,flash);
      light(ice,0,0,R*.98,flash);
      c.restore();
    }
    // A broad luminous front and a finer trailing ripple cross the water.
    if(wave>0 && wave<1){
      const strength=step(0,.15,wave)*step(1,.5,wave);
      c.globalAlpha=strength;
      c.strokeStyle='#2069c7';c.lineWidth=R*.046*(1-wave);
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
      c.strokeStyle='#73efff';c.lineWidth=.14;
      c.beginPath();c.arc(0,0,r*.94,0,tau);c.stroke();
      c.globalAlpha=1;
    }
    c.globalCompositeOperation='source-over';
  }
  function render(t){
    const yaw=0;

    const px=canvas.width/(2*field);
    c.setTransform(px,0,0,px,canvas.width*.5,canvas.height*.5);
    atmosphere(t);
    face=cos(yaw);c.scale(face,1);
    // A fast current while gathering settles into one shared, slowly turning stream.
    stream=flow(t);rot=mix(-.245*(t-3.33)+(t<3.33?.188*(3.33-t)**2:0),stream+PI,step(1.15,1.98,t));

    queue(t,yaw);
    const lighting=step(1.81,3.23,t);
    const charge=step(.56,burstAt,t)*step(burstAt+.52,burstAt,t);
    const water=1-.58*step(burstAt,burstAt+.43,t)*step(3.58,2.41,t);
    c.save();c.rotate(rot);
    // Leave the stone rim in place as the water drains into the core.
    const swell=1-.74*charge;
    c.scale(swell,swell);
    c.globalAlpha=water;
    c.drawImage(deep,-R,-R,R*2,R*2);
    c.globalCompositeOperation='lighter';
    c.rotate(-.271*t+.13*sin(.41*t));
    c.globalAlpha=.76*water;c.drawImage(veil,-R,-R,R*2,R*2);
    c.rotate(-.26*t+.53);
    const glintRadius=R*(.974+.026*sin(t*.91));
    c.globalAlpha=.47*water;c.drawImage(strands,-glintRadius,-glintRadius,glintRadius*2,glintRadius*2);
    c.restore();
    if(lighting<1){
      c.globalCompositeOperation='lighter';
      light(lilac,0,0,7.5,.6*step(.5,1.74,t)*(1-lighting));
      light(ice,0,0,2.65,.78*step(1.22,1.88,t)*(1-lighting));
      c.globalCompositeOperation='source-over';
    }
    shoals(t);

    school(far);
    for(const q of active)if(t<q.t1){
      const m=q.initialLook;
      flight(q,t,q.x,q.y,m.dir,m.w,m.h,m.lum,m.hue,(t-q.t0)/(q.t1-q.t0));
    }
    if(t>2.36)drawRest(t);
    school(held);

    drawWells(t);
    school(near);
    if(charge>0)pulse(t,charge);
    rim(t);

    c.setTransform(1,0,0,1,0,0);
  }
  return {render};
}
