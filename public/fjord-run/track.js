const {sin, cos} = Math;
const mix = (a,b,t) => a+(b-a)*t;
export const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
export const wrap = (x,len) => x-Math.floor(x/len)*len;

// Levels share a closed centerline. Landmarks/pads are placed in metres along it.
// Point order [x, elevation, z]. Driving starts toward -Z.
const course={
 name:'FJORD RUN',
 points:[[0,1,0],[0,1,-42],[20,2,-83],[69,4,-93],[115,7,-64],[165,9,-90],[204,7,-64],[191,3,-15],[138,2,18],[144,1,64],[102,2,86],[66,4,57],[14,3,48]],
 gates:[52,188,314,484,579],
 pads:[[16,1.35],[34,1.35],[121,-2.5],[170,1.4],[281,0],[359,-3],[447,1],[561,-1]],
 landmarks:[[32,-28,13,'lighthouse'],[95,-26,7,'sail'],[164,-22,10,'sail'],[310,-32,20,'lighthouse'],[470,-26,9,'sail'],[555,-32,6,'sail']]
};
const pts=course.points, nodes=[], N=pts.length;
function curve(a,b,c,d,t){return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))}
let total=0,prev;
for(let i=0;i<=N*90;i++){
 const j=Math.floor(i/90), p=pts[j%N].map((_,k)=>curve(pts[(j+N-1)%N][k],pts[j%N][k],pts[(j+1)%N][k],pts[(j+2)%N][k],i/90%1));
 if(prev)total+=Math.hypot(...p.map((v,k)=>v-prev[k]));
 nodes.push({p,s:total}); prev=p;
}
// Visual strips and physical surfaces meet at the same stations.
export const sections=Math.round(total/2.3/2)*2;
let ix=0;
const steps=Math.round(total*2), path=Array.from({length:steps},(_,i)=>{
 const s=i*total/steps;
 while(nodes[ix+1].s<s)ix++;
 const a=nodes[ix],b=nodes[ix+1],part=(s-a.s)/(b.s-a.s);
 return a.p.map((v,k)=>mix(v,b.p[k],part));
});
function sample(s){
 const i=wrap(s,total)*steps/total,j=Math.floor(i)%steps,f=i-Math.floor(i),a=path[j],b=path[(j+1)%steps];
 return [mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
}
const deltaAngle=(a,b)=>Math.atan2(sin(a-b),cos(a-b));
function line(s,side=0){
 const a=sample(s-.7),b=sample(s+.7),p=sample(s);
 const rot=Math.atan2(b[0]-a[0],a[2]-b[2]);
 return {x:p[0]+side*cos(rot),y:p[1],z:p[2]+side*sin(rot),rot,slope:(b[1]-a[1])/1.4};
}
function at(s,offset=0,y=0){
 const a=line(s,offset);return [a.x,a.y+y,a.z];
}

export {course, total, path, line, at, deltaAngle};
