// All geography is in metres. X east, Z south, Y up. Samples are ordered by distance.
export const format=1;
const clamp=t=>Math.max(0,Math.min(1,t));
export const mix=(a,b,t)=>a+(b-a)*t;

export function lineAt(points,s,lane=0) {
  let low=0,high=points.length-1;
  while(low+1<high) {
    const mid=(low+high)>>1;
    if(points[mid].s<=s) low=mid;
    else high=mid;
  }
  const a=points[low],b=points[high],t=clamp((s-a.s)/(b.s-a.s));
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  return {x:mix(a.x,b.x,t)-lane*dz/len,z:mix(a.z,b.z,t)+lane*dx/len,y:mix(a.y,b.y,t),
    slope:(b.y-a.y)/len,rot:Math.atan2(dx,-dz)};
}

export function projection(a,b,x,z) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
  const rx=x-a.x-dx*t,rz=z-a.z-dz*t;
  return {d2:rx*rx+rz*rz,s:mix(a.s,b.s,t),y:mix(a.y,b.y,t),lane:(-dz*rx+dx*rz)/Math.hypot(dx,dz)};
}

export function surface(road,s) {
  const f=s/road.length;
  return road.patches?.find(([a,b])=>a<=f && f<b)?.[2]??road.surface;
}

// Rapier stores Z rows within each X column and splits the cell at u+v=1.
export function elevation({size,cell,heights},x,z) {
  const n=size/cell,m=n+1;
  const a=clamp(x/size)*n,b=clamp(z/size)*n;
  const i=Math.min(n-1,Math.floor(a)),j=Math.min(n-1,Math.floor(b)),k=i*m+j;
  const u=a-i,v=b-j,h=heights;
  return u+v<=1?h[k]*(1-u-v)+h[k+m]*u+h[k+1]*v:
    h[k+m+1]*(u+v-1)+h[k+m]*(1-v)+h[k+1]*(1-u);
}

export function nearRoad(world,x,z) {
  const {bin,bins,size,roads}=world;
  if(x<0 || z<0 || x>=size || z>=size)return;
  const candidates=bins[Math.floor(x/bin)+Math.floor(z/bin)*(size/bin)];
  let best;
  if(candidates)for(let i=0;i<candidates.length;i+=2) {
    const road=roads[candidates[i]],k=candidates[i+1];
    const hit=projection(road.points[k],road.points[k+1],x,z);
    if(!best || hit.d2<best.d2) best={...hit,road};
  }
  return best;
}

export function cellAt({size,cell},x,z) {
  const n=size/cell;
  return Math.min(n-1,Math.floor(clamp(x/size)*n))*n+Math.min(n-1,Math.floor(clamp(z/size)*n));
}

export function ground(world,x,z) {
  for(const node of world.junctions)
    if((node.x-x)**2+(node.z-z)**2<node.radius**2)return node.surface;
  const hit=nearRoad(world,x,z);
  if(hit && hit.d2<=(hit.road.width/2)**2) {
    // Deck contacts come from their own colliders. A wheel beneath one touches the riverbed.
    if(!hit.road.bridge || hit.y-elevation(world,x,z)<.15)return surface(hit.road,hit.s);
  }
  return world.palette[world.cover[cellAt(world,x,z)]];
}

export function waterLevel(world,x,z) {
  let level=0;
  for(const lake of world.water) {
    if(!lake.ice && ((lake.x-x)/lake.rx)**2+((lake.z-z)/lake.rz)**2<=1)
      level=Math.max(level,lake.level);
  }
  return level;
}

export function decodeWorld(bytes) {
  const length=new DataView(bytes).getUint32(0,true);
  const world=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  if(world.format!==format)throw Error('Unsupported island format '+world.format);
  const offset=4+Math.ceil(length/4)*4,n=world.size/world.cell;
  world.heights=new Float32Array(bytes,offset,(n+1)**2);
  world.cover=new Uint8Array(bytes,offset+world.heights.byteLength,n*n);
  const walls=new Float32Array(bytes,world.cover.byteOffset+world.cover.byteLength,world.wallFloats);
  world.surfaces.wall=walls;
  world.geometry=new Uint8Array(bytes,walls.byteOffset+walls.byteLength);
  if(world.geometry.length!==world.bytes)throw Error('Incomplete island geometry');
  return world;
}

export async function loadWorld(id) {
  const response=await fetch(new URL('./island-'+id+'.gz',import.meta.url),{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Island '+response.status);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  return decodeWorld(await new Response(stream).arrayBuffer());
}
