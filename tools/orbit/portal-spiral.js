// Geometry and timing from Gameportal Orbit. Only the side length affects
// the trajectories, so matching each droplet to a cell can run offline.
const {PI,abs,atan2,cos,floor,hypot,log,min,round,sin,sqrt}=Math, tau=PI*2;
export const wrap=a=>a-tau*floor((a+PI)/tau);

export function spiral(n){
  const h=(n-1)/2,K=h-3,R=(h+.5)*1.46+1.7;
  const mix=(a,b,t)=>a+(b-a)*t;
  // Four current lines are shared by the free, landing and resident populations.
  const qturn=PI/2, bend=r=>2.5*log(.13+r/R);
  const dk=1.25,brake=2.18,v0=.925+.7*dk,v1=.31;
  function flow(t){
    if(t<dk)return -.925*t-.35*t*t;
    const u=min(1,(t-dk)/brake);
    const travel=v1*(t-dk)+(v0-v1)*brake*(u-u*u*u+.5*u*u*u*u);
    return -.925*dk-.35*dk*dk-travel;
  }

  function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  let seed=-1852583677;

  const particles=[], sources=[], active=[], tiles=[];
  // Retain the reference's seeded scatter, including the random samples
  // originally used for two provisional times and the speed of each mote.
  function mote(x,y){
    const r=hypot(x,y),a=atan2(y,x),ph=tau*rand(),j=rand();
    rand();rand();
    const z=rand(),rc=(.085+sqrt(rand())*.96)*R;
    const init=tau*floor(4*rand())/4+(rand()-.5)*(.3+.9*rand());
    rand();
    const t0=1.45+.2*r/R+.09*j;
    const t1=2.87+.53*r/R+.078*sin(a*4-7*r/R)+.047*j;
    const q={x,y,r,a,ph,j,t0,t1,end:a-bend(r)-flow(t1)+.22};
    sources.push({rc,ph,j,z,init,projected:init+.23*(.5-z)*dk});
    particles.push(q);
    return q;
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
    active.push(mote(x,y));
  }

  // The original foam field consumes five samples per outer position.
  const total=round(PI*(R-.95)**2);
  for(let i=0;i<total;i++){
    if(sqrt((i+.4)/total)*(R-.95)>=h-.1)for(let k=0;k<5;k++)rand();
  }
  // Each polar segment has a separate path and independent colour. No marker bitmap.
  for(let wi=0;wi<wells.length;wi++){
    const [x,y]=wells[wi],small=wi===3;
    for(let b=0;b<=(small?3:4);b++){
      const count=[1,7,14,21,27][b],pitch=tau/count;
      for(let i=0;i<count;i++){
        const a=i*pitch+wi*.9+b*.72,q=mote(x+b*cos(a),y+b*sin(a));
        q.sign=small?(b%2?1:-1):(b===0||b%2?-1:1);
        Object.assign(q,{wi,b,ax:x,ay:y,aa:a,small});
        tiles.push(q);
      }
    }
  }
  return {h,K,R,active,particles,tiles,sources,wells,nearMark,metric,qturn,dk,v1,flow,bend};
}
