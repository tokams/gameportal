import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {generate} from './generate.js';
import {bake} from './geometry.js';

const source=new URL('./',import.meta.url),output=new URL('../public/fjord-run/',source);
const catalog=[];
for(const file of readdirSync(source).filter(name=>name.endsWith('.json')).sort()) {
  const start=performance.now();
  const world=generate(JSON.parse(readFileSync(new URL(file,source),'utf8')));
  const {chunks,bytes,parts}=bake(world);
  const {heights,cover,objects,surfaces,...metadata}=world;
  metadata.miniatures=objects.filter((p,i)=>p.landmark || i%8===0).map(({type,x,y,z,h})=>({type,x,y,z,h}));
  const walls=Float32Array.from(surfaces.wall.flat(2));
  function pack(render,geometry){
    const header=Buffer.from(JSON.stringify({...metadata,...render,wallFloats:walls.length,
      surfaces:{...surfaces,wall:undefined}}));
    const prefix=Buffer.alloc(4+Math.ceil(header.length/4)*4);
    prefix.writeUInt32LE(header.length);
    header.copy(prefix,4);
    return Buffer.concat([prefix,new Uint8Array(heights.buffer),cover,new Uint8Array(walls.buffer),...geometry]);
  }
  const asset=gzipSync(pack({chunks,bytes},parts));
  // The server needs the same road and collision data without a copy of the TV meshes.
  const physics=pack({bytes:0,miniatures:undefined,regions:undefined},[]);
  writeFileSync(new URL('../games/race/island-'+world.id+'.bin',source),physics);
  if(catalog.some(w=>w.id===world.id))throw Error('Duplicate island '+world.id);
  catalog.push({id:world.id,name:world.name,tracks:world.routes.map(({key,loop,laps,length,rise,difficulty,surfaces})=>
    ({key,loop,laps,length,rise,difficulty,surfaces}))});
  writeFileSync(new URL('island-'+world.id+'.gz',output),asset);
  console.log(world.name,Math.round(world.roads.reduce((n,r)=>n+r.length,0))+' m',chunks.length+' chunks',
    objects.length+' objects',bytes+' GPU source bytes',asset.length+' gzip bytes',Math.round(performance.now()-start)+' ms');
}
if(!catalog.length)throw Error('No island definitions');
writeFileSync(new URL('islands.js',output),'export const islands='+JSON.stringify(catalog)+';\n');
