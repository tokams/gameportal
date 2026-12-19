import {tiles} from '../public/fjord-run/island-art.js';
import {elevation,cellAt,surface,mix} from '../public/fjord-run/world.js';
import {materials} from '../public/fjord-run/materials.js';
import {biome,stream} from './generate.js';

const white=0xffffff;
const rgb=c=>typeof c==='string'?parseInt(c.slice(1),16):c;
const tone=(c,f)=>[16,8,0].map(k=>Math.min(255,Math.round((rgb(c)>>k&255)*f)));
const colors={grass:0x95b850,mud:0x795350,dirt:0xe5af52,sand:0xf8cf87,snow:0xdfeaff,ice:0x8cdaff,gravel:0x928091};
const xyz=(p,lane=0,h=0)=>[p.x+Math.cos(p.rot)*lane,p.y+h,p.z+Math.sin(p.rot)*lane];

// Compact interleaved GPU vertices. No JS terrain tessellation or sprite placement on TV.
class Batch {
  bytes=new ArrayBuffer(4096);
  count=0;
  vertex(p,color,key,u,v,shift=0) {
    const k=this.count++*24;
    if(k+24>this.bytes.byteLength)this.bytes=this.bytes.transfer(this.bytes.byteLength*2);
    const view=new DataView(this.bytes);
    for(let i=0;i<3;i++) {
      view.setFloat32(k+4*i,p[i],true);
      view.setUint8(k+12+i,color[i]);
    }
    const [x,y,w,h]=tiles[key];
    view.setInt16(k+16,Math.round((x+.15+u*(w-.3))*32767/512),true);
    view.setInt16(k+18,Math.round((y+.15+v*(h-.3))*32767/512),true);
    view.setInt16(k+20,Math.round(shift*1024),true);
  }
  quad([a,b,c,d],color,key='flat',width=0) {
    for(const [point,u,v] of [[a,0,1],[b,1,1],[c,1,0],[a,0,1],[c,1,0],[d,0,0]])
      this.vertex(point,color,key,u,v,(u-.5)*width);
  }
  tri(a,b,c,color,key='flat') {
    this.vertex(a,color,key,0,0);this.vertex(b,color,key,1,0);this.vertex(c,color,key,0,1);
  }
}

// Cut textured road markings on the same diagonals as the collision field.
function clip(polygon,plane) {
  const result=[];
  let a=polygon.at(-1);
  for(const b of polygon) {
    const u=plane(a),v=plane(b);
    if((u<0)!==(v<0))result.push(a.map((x,k)=>mix(x,b[k],u/(u-v))));
    if(v>=0)result.push(b);
    a=b;
  }
  return result;
}
function pave(world,batch,quad,tile,offset) {
  const {cell}=world;
  const poly=quad.map(([x,,z],i)=>[x,z,Number(i===1||i===2),Number(i<2)]);
  const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);
  const color=tone(white,1);
  for(let x=Math.floor(Math.min(...xs)/cell)*cell;x<=Math.max(...xs);x+=cell)
    for(let z=Math.floor(Math.min(...zs)/cell)*cell;z<=Math.max(...zs);z+=cell) {
      let slice=poly;
      for(const plane of [p=>p[0]-x,p=>x+cell-p[0],p=>p[1]-z,p=>z+cell-p[1]])slice=clip(slice,plane);
      for(const sign of [1,-1]) {
        const part=clip(slice,p=>sign*(p[0]+p[1]-x-z-cell));
        for(let i=2;i<part.length;i++)for(const [a,b,u,v] of [part[0],part[i-1],part[i]])
          batch.vertex([a,elevation(world,a,b)+offset,b],color,tile,u,v);
      }
    }
}

function structures(world,at) {
  const surfaces=world.surfaces={wall:[]};
  for(const road of world.roads) {
    const {points,width,length}=road,w=width/2;
    const frames=points.map((p,i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      return {...p,rot:Math.atan2(b.x-a.x,a.z-b.z)};
    });
    for(let j=1;j<frames.length;j++) {
      const a=frames[j-1],b=frames[j],s=(a.s+b.s)/2;
      const span=pair=>pair && s/length>=pair[0] && s/length<pair[1];
      const bridge=span(road.bridge),tunnel=span(road.tunnel);
      const batch=at(a.x,a.z).road;
      const quad=[xyz(a,-w),xyz(a,w),xyz(b,w),xyz(b,-w)];
      const key=surface(road,s);
      if(bridge) {
        (surfaces[key]??=[]).push(quad);
        batch.quad(quad.map(([x,y,z])=>[x,y+.025,z]),tone(white,1),'lane'+(road.deck??key));
      }else pave(world,batch,quad,'lane'+materials[key].texture,.025);
      if(!bridge && !tunnel)continue;
      function wall(q,col,tile='stone') {
        surfaces.wall.push(q);
        batch.quad(q,tone(col,1),tile);
      }
      for(const d of [-1,1]) {
        const col=road.deck==='wood'?0xad6748:0x67718b;
        const h=tunnel?5:1;
        wall([xyz(a,d*w,-.7),xyz(b,d*w,-.7),xyz(b,d*w,h),xyz(a,d*w,h)],col,bridge?'plank':'stone');
        batch.quad([xyz(a,d*w,h),xyz(b,d*w,h),xyz(b,d*w,h+.18),xyz(a,d*w,h+.18)],
          tone(j%3?0xffde7c:0xff7657,1));
        if(tunnel)wall([xyz(a,d*w,5),xyz(b,d*w,5),xyz(b,d*(w-2),7),xyz(a,d*(w-2),7)],0x595376);
        else if(j%4===0)wall([xyz(a,d*w,-.6),xyz(a,d*(w-1),-.6),xyz(a,d*(w-1),-23),xyz(a,d*w,-23)],col);
      }
      if(tunnel) {
        wall([xyz(a,2-w,7),xyz(b,2-w,7),xyz(b,w-2,7),xyz(a,w-2,7)],j%4?0x423c61:0xffdda3);
        batch.quad([xyz(a,-w-3,7.2),xyz(b,-w-3,7.2),xyz(b,w+3,7.2),xyz(a,w+3,7.2)],tone(0xc8d5ed,1),'snow');
      }
    }
  }
  for(const p of world.junctions) {
    const batch=at(p.x,p.z).road;
    for(let i=0;i<20;i++) {
      const point=k=>[p.x+p.radius*Math.cos(k*Math.PI/10),p.y+.05,p.z+p.radius*Math.sin(k*Math.PI/10)];
      batch.tri([p.x,p.y+.05,p.z],point(i),point(i+1),tone(0x585674,1),'stone');
    }
  }
}

function scenery(world,at,random) {
  for(const obj of world.objects) {
    const {x,y,z,h,type,width,landmark}=obj;
    const target=at(x,z);
    const m=landmark||random()<.3?target.grove:target.detail;
    if(type==='dock') {
      const q=[[x-3,y+1,z+h/2],[x+3,y+1,z+h/2],[x+3,y+1,z-h/2],[x-3,y+1,z-h/2]];
      m.quad(q,tone(0xaf7350,1),'plank');
      (world.surfaces.dirt??=[]).push(q);
      continue;
    }
    const a=[x,y-.2,z],b=[x,y+h,z];
    const tint=tone(white,landmark?1:.82+random()*.18);
    m.quad([a,a,b,b],tint,type,width);
    if(type==='sail'||type==='flag')continue;
    const r=width*(type.startsWith('house')||type==='barn'?.38:type==='rocks'||type==='crag'?.26:.055);
    const corners=[[-r,-r],[-r,r],[r,r],[r,-r]];
    for(let j=0;j<4;j++) {
      const point=(k,dy)=>[x+corners[k%4][0],y+dy,z+corners[k%4][1]];
      world.surfaces.wall.push([point(j,-1),point(j+1,-1),point(j+1,h*.7),point(j,h*.7)]);
    }
  }
}

export function bake(world) {
  const {size,cell,chunk}=world,n=size/chunk,random=stream(world.seed+15);
  const chunks=Array.from({length:n*n},(_,i)=>({x:i%n*chunk,z:Math.floor(i/n)*chunk,
    ground:new Batch(),far:new Batch(),road:new Batch(),grove:new Batch(),detail:new Batch()}));
  const at=(x,z)=>chunks[Math.floor(x/chunk)+Math.floor(z/chunk)*n];
  const point=(x,z)=>[x,elevation(world,x,z),z];
  for(const c of chunks) {
    for(let x=c.x;x<c.x+chunk;x+=cell)for(let z=c.z;z<c.z+chunk;z+=cell) {
      const a=point(x,z),b=point(x+cell,z),d=point(x,z+cell),e=point(x+cell,z+cell);
      const key=world.palette[world.cover[cellAt(world,x,z)]];
      const base=key==='grass'?biome(world,x,z).color:colors[key];
      const steep=Math.max(Math.abs(a[1]-b[1]),Math.abs(a[1]-d[1]))>cell*.74;
      const tint=steep?0x8d8499:base,tile=steep?'stone':key==='dirt'?'field':materials[key].texture;
      const shade=1+.08*random()+Math.max(-.34,Math.min(.12,(b[1]-d[1])*.039));
      c.ground.quad([d,e,b,a],tone(tint,shade),tile);
    }
    // Far tiles retain every perimeter sample, so any neighboring LOD can meet this tile.
    const step=4*cell;
    for(let x=c.x;x<c.x+chunk;x+=step)for(let z=c.z;z<c.z+chunk;z+=step) {
      const center=point(x+step/2,z+step/2);
      const corners=[[x,z],[x+step,z],[x+step,z+step],[x,z+step]];
      for(let i=0;i<4;i++) {
        const [ax,az]=corners[i],[bx,bz]=corners[(i+1)%4];
        const count=ax===bx && ax%chunk===0 || az===bz && az%chunk===0?4:1;
        const edge=j=>point(mix(ax,bx,j/count),mix(az,bz,j/count));
        for(let j=0;j<count;j++) {
          const a=edge(j),b=edge(j+1);
          const color=biome(world,x,z).color;
          c.far.tri(center,a,b,tone(color,Math.max(.52,Math.min(1.1,.94+.012*(a[1]-b[1])))));
        }
      }
    }
    const sea=[[c.x,0,c.z],[c.x+chunk,0,c.z],[c.x+chunk,0,c.z+chunk],[c.x,0,c.z+chunk]];
    for(const m of [c.ground,c.far])m.quad(sea,tone(0x20caca,1),'water');
  }
  for(const lake of world.water)if(!lake.ice && lake.level>0) {
    const {x,z,level,rx,rz}=lake;
    const edge=i=>[x+rx*Math.cos(i*Math.PI/20),level,z+rz*Math.sin(i*Math.PI/20)];
    for(let i=0;i<40;i++) {
      const a=edge(i),b=edge(i+1),c=at(a[0],a[2]);
      for(const m of [c.ground,c.far])m.tri([x,level,z],a,b,tone(0x32c5c9,1),'water');
    }
  }
  structures(world,at);
  scenery(world,at,random);
  const parts=[];
  let bytes=0;
  function append(c,key) {
    const batch=c[key],length=batch.count*24;
    c[key]={offset:bytes,count:batch.count};
    if(length)parts.push(new Uint8Array(batch.bytes,0,length));
    bytes+=length;
  }
  // One contiguous horizon buffer, followed by independent local buffers.
  for(const key of ['far','grove'])for(const c of chunks)append(c,key);
  for(const c of chunks)for(const key of ['ground','road','detail'])append(c,key);
  return {chunks,bytes,parts};
}
