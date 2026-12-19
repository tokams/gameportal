import {materials} from '../public/fjord-run/materials.js';
import {format,mix,projection,nearRoad,elevation,waterLevel,cellAt,lineAt} from '../public/fjord-run/world.js';

const limit=t=>Math.max(0,Math.min(1,t));
const smooth=t=>limit(t)**2*(3-2*limit(t));
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function stream(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function noise(seed,x,z) {
  return (Math.sin(x*.021+seed)+Math.sin(z*.028-seed)+Math.sin((x-z)*.041+seed*.77)
    +.34*Math.sin(x*.08+z*.057+seed))*.47;
}
function requireValid(condition,reason) {
  if(!condition)throw Error(reason);
}

function sample(def,nodes) {
  const {id,from,to,width,surface,points:controls}=def;
  requireValid(nodes[from] && nodes[to] && from!==to && width>=10 && width<=24 && materials[surface],'Invalid road '+id);
  const via=[nodes[from],...controls,nodes[to]],points=[];
  let length=0;
  for(let i=0;i<via.length-1;i++) {
    const b=via[i],c=via[i+1],a=via[i-1]??b,d=via[i+2]??c;
    const count=Math.ceil(distance(b,c)/5);
    requireValid(count>1,'Degenerate segment on '+id);
    for(let j=i?1:0;j<=count;j++) {
      const t=j/count;
      const at=k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*b[k]-a[k]-3*c[k]+d[k])));
      const x=at(0),z=at(1),last=points.at(-1);
      if(last) length+=Math.hypot(x-last.x,z-last.z);
      points.push({x,z,s:length});
    }
  }
  // A level junction apron and a constant middle grade joined with quadratic easements.
  const end=26,ramp=48,span=length-2*end-ramp;
  requireValid(span>ramp,'Road too short '+id);
  const grade=(nodes[to][2]-nodes[from][2])/span;
  requireValid(Math.abs(grade)<=.125,'Excessive grade on '+id);
  for(const p of points) {
    const t=Math.max(0,Math.min(p.s,length-p.s)-end);
    const rise=grade*(t<ramp?t*t/(2*ramp):t-ramp/2);
    p.y=p.s<length/2?nodes[from][2]+rise:nodes[to][2]-rise;
  }
  for(const [a,b,key] of def.patches??[])requireValid(a>=0 && b<=1 && a<b && materials[key],'Bad surface patch '+id);
  for(const pair of [def.bridge,def.tunnel])if(pair)
    requireValid(pair[0]>0 && pair[1]<1 && pair[1]>pair[0],'Bad span '+id);
  return {...def,length,points};
}

function network(def) {
  const {size,nodes}=def,bin=32,n=size/bin,bins={};
  const roads=def.roads.map(r=>sample(r,nodes));
  const exits=Object.fromEntries(Object.keys(nodes).map(k=>[k,{}]));
  for(const [i,road] of roads.entries()) {
    const {id,from,to,points}=road;
    requireValid(!exits[from][to] && roads.findIndex(r=>r.id===id)===i,'Duplicate connection '+id);
    exits[from][to]={i,reverse:false};
    if(!road.oneWay)exits[to][from]={i,reverse:true};
    for(let k=0;k<points.length-1;k++) {
      const a=points[k],b=points[k+1];
      requireValid(a.x>20 && a.z>20 && a.x<size-20 && a.z<size-20,'Road out of bounds '+id);
      const r=road.width/2+6;
      for(let x=Math.floor((a.x-r)/bin);x<=Math.floor((a.x+r)/bin);x++)
        for(let z=Math.floor((a.z-r)/bin);z<=Math.floor((a.z+r)/bin);z++)
          (bins[x+n*z]??=[]).push(i,k);
    }
  }
  const visited=new Set([roads[0].from]);
  for(const key of visited)for(const next of Object.keys(exits[key]))visited.add(next);
  requireValid(visited.size===Object.keys(nodes).length,'Disconnected road graph');
  const junctions=Object.entries(nodes).map(([key,[x,z,y]])=>({key,x,z,y,radius:16,surface:'asphalt'}));
  return {roads,bin,bins,exits,junctions};
}

function itinerary({nodes,key,laps,difficulty},world) {
  const edges=[],surfaces=new Set(),heights=[];
  let length=0;
  const loop=nodes[0]===nodes.at(-1);
  requireValid(nodes.length>=2 && Number.isInteger(laps) && laps>0 && (loop || laps===1),'Invalid laps '+key);
  for(let j=1;j<nodes.length;j++) {
    const link=world.exits[nodes[j-1]]?.[nodes[j]];
    requireValid(link,'Invalid route '+key+' at '+nodes[j]);
    const road=world.roads[link.i];
    edges.push({...link,start:length});
    length+=road.length;
    surfaces.add(road.surface);
    for(const patch of road.patches??[])surfaces.add(patch[2]);
    for(const point of road.points)heights.push(point.y);
  }
  const offset=44;
  return {key,laps,difficulty,edges,loop,offset,length:length-(loop?0:offset),
    surfaces:[...surfaces],rise:Math.max(...heights)-Math.min(...heights)};
}

function coastline(x,z,coast) {
  let inside=false,d2=Infinity;
  for(let i=0;i<coast.length;i++) {
    const [ax,az]=coast[i],[bx,bz]=coast[(i+1)%coast.length];
    if((az>z)!==(bz>z) && x<ax+(z-az)*(bx-ax)/(bz-az))inside=!inside;
    const dx=bx-ax,dz=bz-az;
    const t=limit(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
    d2=Math.min(d2,(x-ax-dx*t)**2+(z-az-dz*t)**2);
  }
  return Math.sqrt(d2)*(inside?1:-1);
}

function relief(def,x,z) {
  const {base,rise,origin,hills,noise:gain,water}=def.terrain;
  const variation=noise(def.seed,x,z);
  const shore=coastline(x,z,def.coast)+variation*11;
  let y=base+(origin-z)*rise+variation*gain;
  for(const [cx,cz,h,rx,rz] of hills)y+=h*Math.max(0,1-Math.hypot((x-cx)/rx,(z-cz)/rz))**1.25;
  y=shore<=0?Math.max(-8,shore*.25):mix(shore*.16,Math.max(2,y),smooth(shore/130));
  for(const lake of water) {
    const d=Math.hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz);
    if(d<1.4)y=mix(y,lake.level-(lake.ice?0:4),smooth((1.4-d)/.7));
  }
  return y;
}

export function biome(world,x,z) {
  const dx=x+noise(world.seed+1,x,z)*46,dz=z+noise(world.seed-1,x,z)*46;
  let best,d=Infinity;
  for(const region of world.biomes) {
    const dist=(dx-region.center[0])**2+(dz-region.center[1])**2;
    if(dist<d) {best=region;d=dist;}
  }
  return best;
}

function terrain(def,world) {
  const {size,cell,roads,seed}=world,n=size/cell;
  const heights=new Float32Array((n+1)**2),cover=new Uint8Array(n*n);
  const nearest=new Float32Array(heights.length).fill(Infinity);
  const palette=Object.keys(materials);
  const regions=[];
  Object.assign(world,{heights,cover,palette,regions});
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)heights[i*(n+1)+j]=relief(def,i*cell,j*cell);
  const raw=heights.slice();
  for(const road of roads)for(let k=1;k<road.points.length;k++) {
    const a=road.points[k-1],b=road.points[k];
    const reach=64;
    for(let i=Math.max(0,Math.floor((a.x-reach)/cell));i<=Math.min(n,(a.x+reach)/cell);i++)
      for(let j=Math.max(0,Math.floor((a.z-reach)/cell));j<=Math.min(n,(a.z+reach)/cell);j++) {
        const hit=projection(a,b,i*cell,j*cell),index=i*(n+1)+j;
        if(hit.d2>=nearest[index])continue;
        nearest[index]=hit.d2;
        const [start,end]=road.bridge??[1,0];
        const below=smooth((Math.min(hit.s-start*road.length,end*road.length-hit.s)-14)/24);
        const blend=smooth((Math.sqrt(hit.d2)-road.width/2-12)/40);
        heights[index]=mix(mix(hit.y,Math.min(raw[index],hit.y-6),below),raw[index],blend);
      }
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++) {
    const x=(i+.5)*cell,z=(j+.5)*cell,y=elevation(world,x,z);
    const region=biome(world,x,z);
    regions.push(world.biomes.indexOf(region));
    let mat=region.ground;
    if(y<3)mat='sand';
    else if(y<waterLevel(world,x,z)+1.6 || noise(seed+7,x,z)>1.13 && mat==='grass')mat='mud';
    if(world.water.some(l=>l.ice && Math.hypot((x-l.x)/l.rx,(z-l.z)/l.rz)<.95))mat='ice';
    if(def.terrain.fields.some(([cx,cz,rx,rz])=>Math.abs(cx-x)<rx && Math.abs(cz-z)<rz))mat='dirt';
    requireValid(materials[mat],'Unknown terrain '+mat);
    cover[i*n+j]=palette.indexOf(mat);
  }
}

function populate(def,world) {
  const objects=[],random=stream(def.seed+183),details=stream(def.seed+33);
  function place(type,x,z,h,landmark) {
    const aquatic=type==='sail' || type==='dock';
    const y=aquatic?waterLevel(world,x,z):elevation(world,x,z);
    const width=h*(type==='pine'||type==='snowPine'?.58:type==='rocks'?1.9:1);
    const road=nearRoad(world,x,z);
    const valid=x>0 && z>0 && x<world.size && z<world.size &&
      (aquatic || y>waterLevel(world,x,z)+.3) &&
      (!road || Math.sqrt(road.d2)>road.road.width/2+width/2+2) &&
      world.junctions.every(p=>Math.hypot(p.x-x,p.z-z)>p.radius+width/2);
    if(landmark)requireValid(valid,'Obstructed landmark '+type+' at '+x+', '+z);
    if(valid)objects.push({type,x,y,z,h,width,landmark});
  }
  for(const [type,x,z,h] of def.landmarks) {
    if(type==='village') {
      for(let j=-2;j<=2;j++)place('house'+Math.floor(details()*3),x+j*13,z+details()*6,h+details()*3,j===0);
    }else place(type,x,z,h,true);
  }
  const landmarks=objects.slice();
  for(let i=0;i<world.size;i+=11)for(let j=0;j<world.size;j+=11) {
    const x=i+random()*11,z=j+random()*11,region=biome(world,x,z);
    const pick=random(),scale=random(),chance=random();
    if(chance>region.density || world.palette[world.cover[cellAt(world,x,z)]]==='dirt')continue;
    const type=region.trees[Math.floor(region.trees.length*pick)];
    const h=type==='rocks'?1+3*scale:5+scale*9;
    if(landmarks.some(p=> Math.hypot(p.x-x,p.z-z)<p.width))continue;
    place(type,x,z,h,false);
  }
  return objects;
}

export function validate(world) {
  const {roads,size,cell,heights}=world;
  requireValid(heights.length===(size/cell+1)**2 && heights.every(Number.isFinite),'Missing collision sample');
  for(const [i,road] of roads.entries()) {
    for(const [k,p] of road.points.entries()) {
      const {bin,bins}=world;
      const neighbors=bins[Math.floor(p.x/bin)+size/bin*Math.floor(p.z/bin)];
      for(let j=0;j<neighbors.length;j+=2) {
        const other=roads[neighbors[j]],index=neighbors[j+1];
        if(neighbors[j]<i || (i===neighbors[j] && Math.abs(other.points[index].s-p.s)<28))continue;
        const hit=projection(other.points[index],other.points[index+1],p.x,p.z);
        if(hit.d2>((road.width+other.width)/2)**2)continue;
        const shared=world.junctions.some(n=>[road.from,road.to].includes(n.key) &&
          [other.from,other.to].includes(n.key) && Math.hypot(n.x-p.x,n.z-p.z)<30);
        requireValid(shared,'Unintended intersection '+road.id+' / '+other.id+' near '+Math.round(p.s));
      }
      const inside=road.bridge && p.s>road.bridge[0]*road.length+4 && p.s<road.bridge[1]*road.length-4;
      for(const lane of [-road.width/2,0,road.width/2]) {
        const q=lineAt(road.points,p.s,lane);
        const gap=elevation(world,q.x,q.z)-p.y;
        requireValid(inside?gap<.025:Math.abs(gap)<.22,'Road bed gap '+road.id+' at '+p.s);
      }
      if(k===0 || k===road.points.length-1) {
        const node=world.junctions.find(n=>n.key===(k?road.to:road.from));
        requireValid(Math.hypot(node.x-p.x,node.z-p.z,node.y-p.y)<.001,'Broken junction '+road.id);
      }
    }
  }
  const positions=[];
  for(const {road:id,station,lane} of world.spawns) {
    const road=roads.find(r=>r.id===id);
    requireValid(road && station>=0 && station<=road.length && Math.abs(lane)<road.width/2-1,'Invalid spawn '+id);
    const p=lineAt(road.points,station,lane);
    requireValid(p.y>waterLevel(world,p.x,p.z),'Submerged spawn '+id);
    requireValid(positions.every(a=>Math.hypot(p.x-a.x,p.z-a.z)>3),'Overlapping spawns');
    positions.push(p);
  }
}

export function generate(def) {
  const {id,name,size,cell,chunk,seed,biomes,spawns}=def;
  requireValid(/^[a-z][a-z0-9-]*$/.test(id) && Number.isSafeInteger(seed) && size%chunk===0 &&
    chunk%(cell*4)===0 && size%32===0 && spawns.length>=2,'Invalid island definition');
  const world={id,name,size,cell,chunk,seed,biomes,spawns,flag:def.flag,format,water:def.terrain.water,...network(def)};
  world.routes=def.routes.map(route=>itinerary(route,world));
  requireValid(new Set(world.routes.map(r=>r.key)).size===world.routes.length,'Duplicate route');
  terrain(def,world);
  validate(world);
  world.objects=populate(def,world);
  return world;
}
