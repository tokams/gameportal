// Offline import only. The game loads the baked files, never an authoring scene.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {PNG} from 'pngjs';
import {MeshoptSimplifier as opt} from 'meshoptimizer';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {AnimationClip,Vector3,Color} from 'three';

const [source,...files]=process.argv.slice(2);
if(files.length!==3)throw Error('Expected proposal folder and three GLBs in photo order');
const read=name=>JSON.parse(readFileSync('games/snout-scouts/houses/sunpatch/'+name));
const home=read('sunpatch.json'),model=read('Sunpatch-Colliders.json');
const write=(name,data)=>writeFileSync('public/snout/'+name,data);
const pack=(name,data)=>write(name+'.gz',gzipSync(JSON.stringify(data,(_,v)=>
  typeof v==='number'?Math.round(v*1e5)/1e5:v),{level:9}));
const load=path=>new GLTFLoader().parseAsync(new Uint8Array(readFileSync(path)).buffer,'');
await opt.ready;
const axes=['x','y','z'];
function faces(mesh,world=false) {
  const {attributes:{position,color},index}=mesh.geometry;
  const result=[];
  for(let i=0;i<(index?.count??position.count);i+=3){
    const points=[i,i+1,i+2].map(j=>{
      const point=new Vector3().fromBufferAttribute(position,index?index.getX(j):j);
      return (world?point.applyMatrix4(mesh.matrixWorld):point).toArray();
    });
    result.push({points,rgb:new Color().fromBufferAttribute(color,index?index.getX(i):i).toArray()});
  }
  return result;
}
// Weld face corners for simplification. Restore flat facets and the source coat palette afterwards.
function reduce(triangles,budget){
  const vertices=[],colors=[],weld=new Map(),indices=[];
  for(const {points,rgb} of triangles)for(const p of points){
    const key=p.map(v=>Math.round(v*1e6)).join();
    if(!weld.has(key)){
      weld.set(key,vertices.length);
      vertices.push(p);
      colors.push(rgb);
    }
    indices.push(weld.get(key));
  }
  const [out]=opt.simplifyWithAttributes(new Uint32Array(indices),new Float32Array(vertices.flat()),3,
    new Float32Array(colors.flat()),3,[.055,.055,.055],null,3*Math.min(budget,indices.length/3),1,['Prune']);
  const pos=[],col=[];
  for(let i=0;i<out.length;i+=3){
    const ids=out.slice(i,i+3);
    for(const n of ids)pos.push(...vertices[n]);
    const [a,b,c]=ids;
    col.push(...(colors[b].join()===colors[c].join()?colors[b]:colors[a]));
  }
  return {pos,col};
}
for(const [i,name] of ['Kaziu','Dobi','Fredziu'].entries()){
  const {scene,animations}=await load(files[i]);
  const root=scene.children[0];
  root.name=name;
  const parts=[];
  root.traverse(node=>{
    if(!node.userData.name && node!==root)return;
    const part={name:node.name,parent:node===root?null:node.parent.name,position:node.position.toArray()};
    const meshes=node.isMesh?[node]:node.children.filter(c=>c.isMesh&&!c.userData.name);
    const budget=({Head:[235,95],Muzzle:[114,44],Body:[134,62],Tail:[40,16],Jaw:[26,10]})[part.name]
      ?? (part.name.startsWith('Ear')?[56,24]:[52,22]);
    for(const [k,lod] of ['near','far'].entries()){
      part[lod]=meshes.flatMap((m,j)=>{
        const n=meshes.length===1?budget[k]:Math.floor(budget[k]*(j===0?.72:.28));
        const tris=faces(m);
        if(part.name!=='Head'||j!==1||lod==='far')return [reduce(tris,n)];
        // Preserve both catchlights even though these tiny islands are the first to be pruned.
        const bright=f=>f.rgb.every(c=>c>.95);
        return [reduce(tris.filter(f=>!bright(f)),n-16),reduce(tris.filter(bright),16)];
      });
    }
    parts.push(part);
  });
  const count=lod=>parts.reduce((n,p)=>n+p[lod].reduce((s,m)=>s+m.pos.length/9,0),0);
  console.log(name,count('near'),count('far'));
  pack(name,{parts,clips:animations.map(clip=>{
    const data=AnimationClip.toJSON(clip);
    delete data.uuid;
    return data;
  })});
}

const {scene}=await load(source+'/model/Sunpatch-House.glb');
scene.updateMatrixWorld(true);
const meshes=new Map();
scene.traverse(o=>{if(o.isMesh)meshes.set(o.userData.name,o);});
if(model.revision!==home.revision || model.bodies.some(b=>!meshes.has(b.node)))throw Error('House mismatch');
const objects={},batches={},patches=[];
const light=new Vector3(-.48,.82,.3).normalize();
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sum=(a,b)=>a.map((v,i)=>v+b[i]);
const scale=(a,k)=>a.map(v=>v*k);
const vector=(axis,n=1)=>axes.map((_,i)=>axis===i?n:0);
// Rasterize relief, stitches, windows and floor patterns to box faces in a shared pixel atlas.
function face(room,triangles,center,size,d,sign,material){
  const a=(d+1)%3,b=(d+2)%3;
  const n=vector(d,sign),origin=sum(center,scale(n,size[d]/2));
  const w=Math.max(2,Math.round(size[a]*48)),h=Math.max(2,Math.round(size[b]*48));
  const depth=new Float32Array(w*h).fill(-Infinity);
  const pixels=Array(w*h).fill([.45,.23,.13]);
  const project=p=>[(p[a]-center[a])/size[a]*w+w/2,(p[b]-center[b])/size[b]*h+h/2,(p[d]-origin[d])*sign];
  for(const {points,rgb} of triangles){
    const [[x,y,z],[u,v,k],[s,t,q]]=points.map(project);
    const det=(u-x)*(t-y)-(s-x)*(v-y);
    if(Math.abs(det)<1e-6 || Math.min(z,k,q)>.13 || Math.max(z,k,q)<-.12)continue;
    for(let j=Math.max(0,Math.floor(Math.min(y,v,t)));j<Math.min(h,Math.max(y,v,t));j++)
      for(let i=Math.max(0,Math.floor(Math.min(x,u,s)));i<Math.min(w,Math.max(x,u,s));i++){
        const r=((i+.5-x)*(t-y)-(j+.5-y)*(s-x))/det;
        const l=((j+.5-y)*(u-x)-(i+.5-x)*(v-y))/det;
        if(r<-.00001||l<-.00001||r+l>1.00001)continue;
        const dist=z+(k-z)*r+(q-z)*l,idx=j*w+i;
        if(dist>=depth[idx]){depth[idx]=dist;pixels[idx]=rgb;}
      }
  }
  const batch=batches[room]??={pos:[],uv:[]};
  const point=(u,v)=>sum(sum(origin,vector(a,(u-.5)*size[a])),vector(b,(v-.5)*size[b]));
  const corners=sign>0?[[0,0],[1,0],[1,1],[0,1]]:[[0,0],[0,1],[1,1],[1,0]];
  const start=batch.pos.length/3*2;
  for(const i of [0,1,2,0,2,3])batch.pos.push(...point(...corners[i]));
  patches.push({w,h,draw(atlas,left,top){
    const uv=(u,v)=>[(left+.25+u*(w-.5))/atlas.width,(top+.25+v*(h-.5))/atlas.height];
    for(const [j,i] of [0,1,2,0,2,3].entries()){
      const [u,v]=uv(...corners[i]);batch.uv[start+2*j]=u;batch.uv[start+2*j+1]=v;
    }
    for(let i=0;i<w*h;i++){
      const x=i%w,y=Math.floor(i/w);
      const [px,py,pz]=point((x+.5)/w,(y+.5)/h);
      const stripe=(px+pz*.47+py*.38)%5.5;
      const sun=stripe>1.1&&stripe<3.6&&Math.abs(stripe-2.3)>.065&&py<1.55;
      const shade=(.69+.34*Math.max(0,dot(light.toArray(),n)))*(material==='wall'?Math.min(1,.65+py):1);
      const c=new Color(...pixels[i]).multiplyScalar(shade);
      if(sun){c.r=c.r*1.23+.055;c.g=c.g*1.14+.025;c.b*=1.04;}
      const offset=4*((top+y)*atlas.width+left+x);
      const color=c.getHex();
      atlas.data.set([color>>16,color>>8&255,color&255,255],offset);
    }
  }});
}
for(const room of home.rooms){
  const {x,z,w,d,id}=room;
  face(id,faces(meshes.get('room.'+id),true),[x+w/2,0,z+d/2],[w,0,d],1,1,'floor');
  face(id,faces(meshes.get('ceiling'),true),[x+w/2,home.wallHeight,z+d/2],[w,0,d],1,-1,'ceiling');
}
for(const spec of model.bodies){
  const mesh=meshes.get(spec.node);
  if(spec.body!=='fixed'){
    objects[spec.node]=reduce(faces(mesh),spec.role==='cover'?156:180);
    continue;
  }
  if(['foundation','ceiling'].includes(spec.node))continue;
  const triangles=faces(mesh,true);
  for(const {center,halfExtents} of spec.colliders){
    const c=sum(center,spec.position),size=scale(halfExtents,2);
    for(let d=0;d<3;d++)for(const sign of [-1,1]){
      if(spec.role==='furniture'){
        face(mesh.userData.room,triangles,c,size,d,sign,'furniture');
        continue;
      }
      // Clip long wall strips to the room they face. Keep the jambs on both sides.
      for(const r of home.rooms){
        const lo=[r.x,0,r.z],hi=[r.x+r.w,home.wallHeight,r.z+r.d];
        const at=c[d]+halfExtents[d]*sign;
        if(at<lo[d]||at>hi[d])continue;
        const lower=c.map((v,i)=>i===d?v:Math.max(lo[i],v-halfExtents[i]));
        const upper=c.map((v,i)=>i===d?v:Math.min(hi[i],v+halfExtents[i]));
        const span=upper.map((v,i)=>i===d?size[i]:v-lower[i]);
        if(span.some(v=>v<.0001))continue;
        face(r.id,triangles,scale(sum(lower,upper),.5),span,d,sign,'wall');
      }
    }
  }
}
const atlas=new PNG({width:2048,height:2048});
let x=0,y=0,row=0;
for(const patch of patches.sort((a,b)=>b.h-a.h)){
  if(x+patch.w>atlas.width){x=0;y+=row;row=0;}
  if(y+patch.h>atlas.height)throw Error('Atlas overflow');
  patch.draw(atlas,x,y);x+=patch.w;row=Math.max(row,patch.h);
}
console.log('Atlas height',y+row,'static triangles',Object.values(batches).reduce((s,b)=>s+b.pos.length/9,0));
write('sunpatch.png',PNG.sync.write(atlas));
const {rooms,doors,revision,doorHeight}=home;
pack('sunpatch',{revision,batches,objects,rooms,doors,doorHeight,slots:home.slots.map(({id,x,y,z})=>({id,x,y:y+.11,z}))});
