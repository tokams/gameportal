// The collision field stays resident. Only visible or predicted near meshes enter the GPU cache.
export const capacity=64;
const near=250;
export function visibleChunks(world,{x,z,dx,dz,aspect}) {
  const visible=[],half=world.chunk/2,r=Math.SQRT2*half+20;
  const side=r*Math.hypot(1,aspect);
  for(const chunk of world.chunks) {
    const u=chunk.x+half-x,v=chunk.z+half-z,depth=u*dx+v*dz;
    if(depth< -r || Math.abs(u*dz-v*dx)>depth*aspect+side)continue;
    const d=Math.hypot(Math.max(0,Math.abs(u)-half),Math.max(0,Math.abs(v)-half));
    visible.push({chunk,d});
  }
  return visible;
}

export function chunkCache(world,upload,release) {
  const active=new Map();
  function load(chunk) {
    let mesh=active.get(chunk);
    if(mesh)active.delete(chunk);
    else {
      if(active.size===capacity) {
        const oldest=active.keys().next().value;
        release(active.get(oldest));
        active.delete(oldest);
      }
      mesh=upload(chunk);
    }
    active.set(chunk,mesh);
    return mesh;
  }
  return {
    get size(){return active.size;},
    prepare(camera) {
      const {velocity,x,z}=camera;
      if(velocity) {
        const px=x+velocity.x*2,pz=z+velocity.z*2;
        for(const c of world.chunks)if(px>=c.x-48 && px<c.x+world.chunk+48 &&
          pz>=c.z-48 && pz<c.z+world.chunk+48)load(c);
      }
      return visibleChunks(world,camera).map(({chunk,d})=>({chunk,d,mesh:d<=near?load(chunk):null}));
    },
    dispose() {
      for(const mesh of active.values())release(mesh);
      active.clear();
    },
  };
}

export function landscape(gl,world,program) {
  let bytes=0,uploads=0,loadMs=0,visible=0;
  function upload(data) {
    const start=performance.now(),buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    bytes+=data.byteLength;
    loadMs+=performance.now()-start;
    uploads++;
    return {buf,bytes:data.byteLength};
  }
  function release(mesh) {
    gl.deleteBuffer(mesh.buf);
    bytes-=mesh.bytes;
  }
  const {geometry,chunks}=world;
  const portion=(a,b)=>geometry.subarray(a.offset,b.offset+24*b.count);
  const skyline=upload(portion(chunks[0].far,chunks.at(-1).grove));
  const cache=chunkCache(world,c=>upload(portion(c.ground,c.detail)),release);
  function bind(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
    for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,24,12);
    gl.vertexAttribPointer(2,3,gl.SHORT,true,24,16);
  }
  return {
    draw(camera,draw) {
      const tiles=cache.prepare(camera);
      visible+=tiles.length;
      gl.uniform1f(program.shiftScale,32767/1024);
      bind(skyline);
      let first=0,count=0;
      for(const layer of ['far','grove'])for(const {chunk,d,mesh} of tiles) {
        if(layer==='far'?mesh:d>500)continue;
        const batch=chunk[layer],start=batch.offset/24;
        if(start!==first+count) {
          if(count)draw(first,count);
          first=start;
          count=0;
        }
        count+=batch.count;
      }
      if(count)draw(first,count);
      for(const {chunk:c,d,mesh} of tiles)if(mesh) {
        bind(mesh);
        draw(0,c.ground.count+c.road.count+(d<=100?c.detail.count:0));
      }
      gl.uniform1f(program.shiftScale,1);
    },
    report() {
      const result={loaded:cache.size,visible,geometryBytes:bytes,loadMs,uploads};
      visible=uploads=loadMs=0;
      return result;
    },
    dispose(){cache.dispose();release(skyline);},
  };
}

// Course signs are transient. All use the same path, widths and gate planes as scoring.
export function raceFurniture(mesh,course) {
  const at=(s,x,h=0)=>{
    const p=course.line(s,x);
    return [p.x,p.y+h,p.z];
  };
  for(const [a,b,c,d] of course.barriers) {
    const across=(p,q,k)=>p.map((v,i)=>v+(q[i]-v)*k/12);
    for(let k=0;k<12;k++)mesh.quad(across(a,b,k),across(a,b,k+1),across(d,c,k+1),across(d,c,k),
      k%2?'#ff5954':'#fff0ce');
  }
  for(const gate of [course.line(0),...course.gates]) {
    const s=gate.s??0,w=gate.width/2;
    const finish=s===0 || s===course.length;
    if(s===0 && course.loop)continue;
    for(const x of [-w,w]) {
      const p=at(s,x);
      mesh.box(p[0],p[1]+2.6,p[2],.35,5.6,.35,finish?'#ffb932':'#26e2bf');
      mesh.billboard(at(s,x*1.17),2,3,'flag');
    }
    mesh.quad(at(s,-w,4.4),at(s,w,4.4),at(s,w,5.5),at(s,-w,5.5),
      finish?'#ffffff':'#60ffbf',finish?'start':'white');
    if(finish)mesh.quad(at(s-.6,-w,.1),at(s-.6,w,.1),at(s+.6,w,.1),at(s+.6,-w,.1),'#ffffff','start');
  }
  for(let i=0;i<4;i++)for(const lane of [-2.4,2.4]) {
    const s=-1.5-i*5;
    mesh.quad(at(s,lane-1.3,.09),at(s,lane+1.3,.09),at(s+.28,lane+1.3,.09),at(s+.28,lane-1.3,.09),'#fff4bc');
  }
  for(const s of course.turns) {
    const a=course.line(s-8),b=course.line(s+9);
    const side=Math.sin(b.rot-a.rot)>0?1:-1;
    for(const lead of [52,29,16]) {
      const lane=-side*(a.width/2+1);
      mesh.billboard(at(s-lead,lane,1),4,2.5,side>0?'R':'L');
    }
    for(const k of [-1,0,1]) {
      const p=at(s+9+k*4,-side*9);
      mesh.billboard(p,3,1.6,side>0?'R':'L');
    }
  }
}
