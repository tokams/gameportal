import {spiral,wrap} from './portal-spiral.js';
import paths from './portal-paths.js';

// Orbit | Gameportal invitation renderer. One instance per active invitation.
// Both supported versions have three finders and one small alignment target.
export default {
  id: 'orbit',
  settledAt: 3.8,
  transparent: true,
  lobbyScale: 0.835,
  supports(n) { return Object.hasOwn(paths,n); },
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
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const {PI,sin,cos,round,sqrt,hypot,atan2,log,max,min,abs,floor,exp}=Math, tau=PI*2;
  const n=qr.length;
  const {h,K,R,active,particles,tiles,sources,wells,nearMark,metric,qturn,dk,v1,flow,bend}=spiral(n);
  const field=R+6.2;
  if(paths[n].length!==particles.length)throw Error('Invalid Orbit path count');
  for(const [i,q] of particles.entries()){
    q.src=sources[paths[n][i]];
    q.correct=wrap(q.end-q.src.projected)-.22;
  }
  for(const q of active)q.sign=qr[q.y+h][q.x+h]?-1:1;
  const cap=t=>min(1,max(0,t)), mix=(a,b,t)=>a+(b-a)*t, frac=x=>x-floor(x);
  function step(a,b,x) {const k=cap((x-a)/(b-a));return k*k*(3-2*k)}
  function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  let seed=436728;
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
  const lilac=halo('158,68,255'), ice=halo('90,253,255');
  function light(tile,x,y,r,a){c.globalAlpha=cap(a);c.drawImage(tile,x-r,y-r,r*2,r*2);c.globalAlpha=1}
  function tintAt(a,r){
    const f=step(0,.24,r),w=(.5+.5*cos(4*a))**3.1;
    return {L:mix(105,115+76*w,f),H:cap(.58+f*(.395*cos(4*a)+.15*cos(2*a+r*18)))};
  }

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
    const u=cap(k),ease=step(.05,1,u**1.27),f=step(.44,1,k);
    const s=q.src;
    const base=s.rc+.85*sin(s.ph+2*t)+(.5-s.j)*.6*t;
    const ra=mix(base,hypot(x,y),ease);
    const ph=s.init+.23*(.5-s.z)*min(t,dk)+.07*sin(s.ph+3*t)*(1-ease);
    const da=atan2(y*q.x-x*q.y,x*q.x+y*q.y);
    const ang=bend(ra)+ph+stream+ease*(q.correct+da+flow(q.t1)-stream+min(0,t-q.t1)*(-.52));
    const land=step(.946,1,k);
    const px=mix(ra*cos(ang),x,land),py=mix(ra*sin(ang),y,land);
    const spark=.5+.5*sin(s.ph+t*5.4);
    const a=ang-1.73;
    const bank=sin(PI*step(.34,.92,u))**2;
    const dir=a+.5*atan2(sin(2*(angle-a)),cos(2*(angle-a)))*f-.46*bank;
    const front=s.z>.86;
    const lu=mix(97+90*s.z+27*spark+25*front,L,f)+25*bank;
    const hue=mix(.5+.47*cos(4*ang-8*ra/R+2*t+s.j*2),H,f);
    const tail=(1-f)*(.48+1.2*s.z)*(.46+.49*step(.55,1.6,t));
    const size=(.11+.23*s.z)*(.97+.18*spark);
    const cl=k<.35?color(lu,hue):ocean(lu,hue,f);
    if(front&&f<.98)light(s.j>.5?ice:lilac,px,py,1.75,.36*(1-f));
    const stretch=step(1,.915,k);
    const wide=mix(size*1.42+.18*tail,major,f);
    const high=mix(size*.77,minor,f)*(1-.22*bank);
    drop(px,py,dir,wide,high*(1-.34*f*stretch),stretch,cl,-.27);
  }

  function ocean(L,hue,f=1){
    const tone=mix(1,cap(L/113),f);
    const B=min(255,L+119*tone), A=min(254,max(3,(205-199*cap(hue)+.45*(L-124))*tone));
    return rgb(A,(L-.2126*A-.0722*B)/.7152,B);
  }
  // Every data point has an independent queue. Each member has one address
  // and one stay, with an uninterrupted approach and an open-ended exit.
  const far=[],near=[],held=[],cuts=[];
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
  // Match the resting texture to the output, keeping at least eight pixels per cell.
  const span=2*Math.ceil(R-1.72),unit=max(8,floor(canvas.width/(2*field))),res=unit*span;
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
    fringe.push({x,y,a,r,ph,
      freq:6+2*floor(rand()*3),dir:a+1.16+.36*taper+.035*cos(ph),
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

  const rest=plate.getContext('2d'),phases=10;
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
  function swimmer(q,i,t,base){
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
    const yy=y0-.034*z;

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
    return {x:x0,y:yy,z,w:w*mag,h:b*mag,dir:angle,stretch,hue:H,L,alpha};
  }

  function queue(t){
    far.length=near.length=held.length=cuts.length=0;
    for(const q of active){
      const assembling=t<q.t1;
      const latest=floor((t-q.first)/cycle);
      const hit=latest>=0?start(q,latest):-1;
      const next=start(q,latest+1);
      const lifting=t-hit<=overlap+.36||!assembling&&t-q.t1<.36;
      if(assembling||lifting)cuts.push(q);
      let base;
      const queueOne=i=>{
        if(!base)base=surface(q,t);
        const m=swimmer(q,i,t,base);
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
      c.globalAlpha=m.alpha;
      drop(m.x,m.y,m.dir-PI,m.w,m.h,m.stretch,ocean(m.L,m.hue),-.105);
    }
    c.globalAlpha=1;
  }

  function render(t){
    const px=canvas.width/(2*field);
    c.setTransform(px,0,0,px,canvas.width*.5,canvas.height*.5);
    c.clearRect(-field,-field,field*2,field*2);
    stream=flow(t);
    queue(t);
    school(far);
    for(const q of active)if(t<q.t1){
      const m=surface(q,t);
      flight(q,t,q.x,q.y,m.dir,m.w,m.h,m.lum,m.hue,(t-q.t0)/(q.t1-q.t0));
    }
    if(t>2.72)drawRest(t);
    school(held);
    drawWells(t);
    school(near);
  }
  return {render};
}
