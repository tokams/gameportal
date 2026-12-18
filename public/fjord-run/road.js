import {at, clamp, course, line, sections, total, wrap} from './track.js';

// Sample once at the same intervals used by the visible asphalt. The shoulder
// and runoff share the road edge vertices, including the closing seam.
const step = total/sections;
const points = Array.from({length:sections+1},(_,i)=>line(i*step));
const checkpoints = [...course.gates,0];

export function project(pos) {
  let best=Infinity, station;
  for (let i=0;i<sections;i++) {
    const a=points[i], b=points[i+1];
    const x=b.x-a.x, z=b.z-a.z, dx=pos.x-a.x, dz=pos.z-a.z;
    const t=clamp((x*dx+z*dz)/(x*x+z*z),0,1);
    const d=(dx-t*x)**2+(dz-t*z)**2+(pos.y-a.y-(b.y-a.y)*t)**2;
    if (d<best) { best=d; station=(i+t)*step; }
  }
  const p=line(station);
  return {s:station,x:(pos.x-p.x)*Math.cos(p.rot)+(pos.z-p.z)*Math.sin(p.rot),height:pos.y-p.y};
}

export class Progress {
  constructor(station,lane=0) {
    this.laps=0;
    this.next=0;
    this.station=wrap(station,total);
    this.safe={station,pose:line(station,lane)};
    this.distance=station;
  }
  update(pos) {
    const {s,x,height}=project(pos);
    const delta=wrap(s-this.station+total/2,total)-total/2;
    const target=checkpoints[this.next];
    const ahead=wrap(target-this.station,total);
    // Cross the gate volume forwards. Suspension unloading during a bump
    // must not cost the driver a lap.
    if (Math.abs(x)<7.3 && Math.abs(height)<1 &&
        delta>0 && delta<3 && ahead>0 && ahead<=delta+1e-6) {
      this.safe={station:target,pose:line(target)};
      this.next++;
      if (this.next===checkpoints.length) {this.next=0;this.laps++;}
    }
    this.station=s;
    this.distance=this.laps*total+(this.next===0 && s>total/2 ? s-total : s);
    return {s,x,height};
  }
}

function outer(s) {
  const bend=38*clamp(Math.min((s-14)/46,(135-s)/30),0,1);
  const landing=12*clamp(Math.min((s-110)/20,(171-s)/22),0,1);
  return 7.65+Math.max(bend,landing);
}

// Quads serve as both the visual and collision mesh. Normals face the road.
export function buildRoad(practice) {
  const surfaces={asphalt:[],grass:[],slick:[],wall:[]};
  const paint=[];
  for (let i=0;i<sections;i++) {
    const a=i*step,b=(i+1)*step;
    const l=practice?-outer(a):-7.65,r=practice?-outer(b):-7.65;
    const asphalt=[at(a,-6.55),at(a,6.55),at(b,6.55),at(b,-6.55)];
    const slick=practice && a>=97 && a<109;
    surfaces[slick?'slick':'asphalt'].push(asphalt);
    if (slick) paint.push([asphalt.map(([x,y,z])=>[x,y+.012,z]),'#57ddff','road']);
    for(const side of [-1,1]) {
      const left=side<0?l:8.85,right=side<0?r:8.85;
      const strip=[at(a,6.55*side),at(a,left),at(b,right),at(b,6.55*side)];
      if(side<0) strip.reverse();
      surfaces.grass.push(strip);
      paint.push([strip,'#ffffff','land']);
      const wall=[at(a,left,-.25),at(b,right,-.25),at(b,right,1.15),at(a,left,1.15)];
      if(side>0) wall.reverse();
      surfaces.wall.push(wall);
      paint.push([wall,i%2?'#a36771':'#805670','wood']);
      paint.push([[at(a,left,.88),at(b,right,.88),at(b,right,1.16),at(a,left,1.16)],i%2?'#ffd77c':'#fff2c6','white']);
    }
  }
  if (practice) {
    for (const s of [18,33]) paint.push([[at(s,-6.5,.04),at(s,6.5,.04),at(s+.5,6.5,.04),at(s+.5,-6.5,.04)],'#ffdc78','white']);
    const barrier=[at(105,6.6),at(116,3.8),at(116,3.8,1.3),at(105,6.6,1.3)];
    surfaces.wall.push(barrier);
    paint.push([barrier,'#ffc958','R']);
    const ramp=[at(120,-5.8,.02),at(120,1.5,.02),at(128,1.5,1.9),at(128,-5.8,1.9)];
    surfaces.asphalt.push(ramp);
    paint.push([ramp,'#ffffff','boost']);
    const base=[at(120,-5.8),at(120,1.5),at(128,1.5),at(128,-5.8)];
    for(const [a,b] of [[1,2],[2,3],[3,0]]){
      const side=[ramp[a],ramp[b],base[b],base[a]];
      surfaces.wall.push(side);
      paint.push([side,'#644374','wood']);
    }
  }
  return {surfaces,paint,practice};
}
