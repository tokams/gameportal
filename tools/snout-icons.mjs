// Rasterize the same facets used in the TV into transparent controller and HUD artwork.
import {PNG} from 'pngjs';
import {Vector3,Color} from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=name=>JSON.parse(gunzipSync(readFileSync('public/snout/'+name+'.gz')));
const zero=new Vector3();
function icon(name,items,size,isDog){
  const img=new PNG({width:size,height:size});
  const depth=new Float32Array(size*size).fill(-Infinity);
  const light=new Vector3(-.46,.8,.47);
  for(const {mesh,at} of items)for(let i=0;i<mesh.pos.length;i+=9){
    const [a,b,c]=[0,3,6].map(j=>new Vector3().fromArray(mesh.pos,i+j).add(at)
      .sub(new Vector3(0,isDog?.31:0,0))
      .applyAxisAngle(new Vector3(0,1,0),Math.PI+(isDog?-.32:-.42))
      .applyAxisAngle(new Vector3(1,0,0),isDog?.12:.39)
      .multiplyScalar(size/(isDog?.76:.36)));
    const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const rgb=new Color().fromArray(mesh.col,i/3).multiplyScalar(.71+.43*Math.max(0,normal.dot(light))).getHex();
    const [x,y,z]=a.toArray(),u=b.x-x,v=b.y-y,s=c.x-x,t=c.y-y;
    const det=u*t-s*v;
    if(Math.abs(det)<.001)continue;
    for(let j=Math.floor(Math.min(y,b.y,c.y));j<=Math.max(y,b.y,c.y);j++)
      for(let k=Math.floor(Math.min(x,b.x,c.x));k<=Math.max(x,b.x,c.x);k++){
        const r=((k-x)*t-(j-y)*s)/det,l=((j-y)*u-(k-x)*v)/det;
        if(r<0||l<0||r+l>1)continue;
        const at=(size/2-j)*size+k+size/2;
        const d=z+r*(b.z-z)+l*(c.z-z);
        if(d>depth[at]){
          depth[at]=d;img.data.set([rgb>>16,rgb>>8&255,rgb&255,255],at*4);
        }
      }
  }
  writeFileSync('public/snout/'+name+'.png',PNG.sync.write(img));
}
for(const id of ['Kaziu','Dobi','Fredziu']){
  const offsets=new Map([[null,zero]]);
  const items=[];
  for(const p of read(id).parts){
    const at=new Vector3(...p.position).add(offsets.get(p.parent));
    offsets.set(p.name,at);
    for(const mesh of p.near)items.push({at,mesh});
  }
  icon(id,items,256,true);
}
for(const [name,mesh] of Object.entries(read('sunpatch').objects))
  if(name.startsWith('item.'))icon(name,[{mesh,at:zero}],64,false);
