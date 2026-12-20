import * as T from './three.module.min.js';

async function load(id){
  const response=await fetch('/snout/'+id+'.gz',{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Model unavailable '+id);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}

// Clip each doorway by the camera near plane and the visible rectangle inherited
// from its parent. Two different paths into the same room may reveal different doors.
function visibleRooms(home,camera){
  const {x,z}=camera.position;
  const start=home.rooms.find(r=>x>=r.x&&x<r.x+r.w&&z>=r.z&&z<r.z+r.d);
  const visible=new Set();
  const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  function visit(room,left,right,bottom,top,path){
    visible.add(room);
    for(const door of home.doors){
      const next=room===door.a?door.b:room===door.b?door.a:null;
      if(!next||path.includes(next))continue;
      const quad=[[-1,0],[1,0],[1,1],[-1,1]].map(([s,y])=>{
        const point=new T.Vector4(door.x,home.doorHeight*y,door.z,1);
        point[door.axis]+=s*door.width/2;
        return point.applyMatrix4(matrix);
      });
      const clipped=[];
      for(let i=0;i<4;i++){
        const a=quad[i],b=quad[(i+1)%4];
        if(a.w>0)clipped.push(a);
        if((a.w>0)!==(b.w>0))clipped.push(a.clone().lerp(b,(a.w-.00001)/(a.w-b.w)));
      }
      const xs=clipped.map(p=>p.x/p.w),ys=clipped.map(p=>p.y/p.w);
      const l=Math.max(left,Math.min(...xs)),r=Math.min(right,Math.max(...xs));
      const b=Math.max(bottom,Math.min(...ys)),t=Math.min(top,Math.max(...ys));
      if(l<r&&b<t)visit(next,l,r,b,t,[...path,next]);
    }
  }
  visit(start.id,-1,1,-1,1,[start.id]);
  return visible;
}
function geometry(pos,colors,uv){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}
function facets(meshes){
  const positions=[],colors=[];
  for(const {pos,col} of meshes){
    positions.push(...pos);
    for(let i=0;i<col.length;i+=3)for(let j=0;j<3;j++)colors.push(col[i],col[i+1],col[i+2]);
  }
  return geometry(positions,colors);
}
// One rigid bone per vertex. Repeated picks share both geometry buffers, but each
// dog owns its animation clock and transforms. Each body takes one draw per pane.
function model(data){
  function body(lod){
    const g=facets(data.parts.flatMap(p=>p[lod]));
    const joints=data.parts.flatMap((p,i)=>p[lod].flatMap(m=>Array(m.pos.length/3).fill(i)));
    g.setAttribute('joint',new T.Float32BufferAttribute(joints,1));
    g.boundingSphere=new T.Sphere(new T.Vector3(0,.3,0),.56);
    return g;
  }
  return {...data,clips:data.clips.map(c=>T.AnimationClip.parse(c)),near:body('near'),far:body('far'),
    nose:facets(data.parts.find(p=>p.name==='Muzzle').near)};
}
function actor(data,entry,color){
  const rig=new T.Group(),bones=new Map([[null,rig]]);
  for(const p of data.parts){
    const part=new T.Group();
    part.name=p.name;
    part.position.fromArray(p.position);
    bones.get(p.parent).add(part);
    bones.set(p.name,part);
  }
  const mixer=new T.AnimationMixer(rig);
  const actions=Object.fromEntries(data.clips.map(clip=>[clip.name,mixer.clipAction(clip)]));
  const transforms=data.parts.map(p=>bones.get(p.name).matrixWorld);
  const material=new T.ShaderMaterial({
    vertexColors:true,transparent:true,uniforms:{pose:{value:transforms},fade:{value:1}},
    vertexShader:`
      uniform mat4 pose[12];
      attribute float joint;
      varying vec3 tint;
      void main(){
        mat4 part=pose[int(joint)];
        vec3 n=mat3(modelMatrix*part)*normal;
        tint=color*(.73+.46*max(0.,dot(n,vec3(-.47,.81,.34))));
        gl_Position=projectionMatrix*modelViewMatrix*part*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float fade;
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,fade);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(data.near,material);
  const icon=document.createElement('canvas');
  icon.width=icon.height=64;
  const c=icon.getContext('2d');
  c.fillStyle=color;c.beginPath();c.arc(32,32,30,0,2*Math.PI);c.fill();
  c.lineWidth=4;c.strokeStyle='#281e3a';c.stroke();
  c.fillStyle='#281e3a';c.textAlign='center';c.font='bold 44px monospace';c.fillText(entry.slot+1,32,48);
  const map=new T.CanvasTexture(icon);map.colorSpace=T.SRGBColorSpace;
  const badge=new T.Sprite(new T.SpriteMaterial({map}));
  badge.scale.setScalar(.158);badge.position.y=.725;mesh.add(badge);
  const shadow=new T.Mesh(new T.CircleGeometry(.22,8),
    new T.MeshBasicMaterial({color:0x30153e,transparent:true,opacity:.25,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.009;mesh.add(shadow);
  let clip;
  return {mesh,data,update(pose,dog,delta,tick){
    const [x,y,z,yaw,,speed]=pose;
    mesh.position.set(x,y-.28,z);mesh.rotation.y=-yaw;
    const key=dog.air?'Jump':dog.card.sniff-tick>102?'Sniff':speed>.12?'Trot':'Idle';
    if(key!==clip){
      actions[clip]?.fadeOut(.09);
      actions[key].reset().fadeIn(.09).play();clip=key;
    }
    mixer.update(delta*(key==='Trot'?Math.max(.4,speed/2.6):1));
    rig.updateMatrixWorld();
    shadow.visible=!dog.air;
  }};
}
function sample(old,now,f,angles=false){
  if(!old||old.snap!==now.snap)return now.pose;
  const a=old.pose,b=now.pose;
  if(!angles){
    const q=new T.Quaternion().fromArray(a,3).slerp(new T.Quaternion().fromArray(b,3),f);
    return [...b.slice(0,3).map((v,i)=>a[i]+(v-a[i])*f),...q.toArray()];
  }
  return b.map((v,i)=>{
    const d=v-a[i];
    return a[i]+f*(i===3?Math.atan2(Math.sin(d),Math.cos(d)):d);
  });
}
export async function scene(canvas,view,palette,failed){
  const ids=[...new Set(view.grid.map(e=>e.dog))];
  const [home,texture,...models]=await Promise.all([load(view.settings.house),
    new T.TextureLoader().loadAsync('/snout/sunpatch.png'),...ids.map(load)]);
  if(home.revision!==view.settings.revision)throw Error('House revision mismatch');
  const cache=new Map(ids.map((id,i)=>[id,model(models[i])]));
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'low-power'});
  renderer.autoClear=false;renderer.setScissorTest(true);
  renderer.debug.onShaderError=()=>{throw Error('Hunt shader compilation failed');};
  canvas.addEventListener('webglcontextlost',failed);
  const world=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.025,25);
  texture.magFilter=T.NearestFilter;texture.minFilter=T.NearestMipmapLinearFilter;
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;
  const walls=new T.MeshBasicMaterial({map:texture});
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const roomGroups=new Map();
  const roomAt=p=>home.rooms.find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.z&&p.z<r.z+r.d)?.id;
  for(const [name,{pos,uv}] of Object.entries(home.batches)){
    const group=new T.Group();
    group.add(new T.Mesh(geometry(pos,null,uv),walls));
    world.add(group);roomGroups.set(name,group);
  }
  const toys=home.slots.map(slot=>{
    const mesh=new T.Mesh(facets([home.objects['item.'+view.bindings[slot.id]]]),paint);
    mesh.position.set(slot.x,slot.y,slot.z);
    roomGroups.get(roomAt(mesh.position)).add(mesh);
    return {slot,mesh};
  });
  const loose=new Map();
  for(const {id} of view.frame.props){
    let mesh;
    if(home.objects[id])mesh=new T.Mesh(facets([home.objects[id]]),paint);
    else if(id==='bowl')mesh=new T.Mesh(new T.CylinderGeometry(.12,.07,.16,8,1,true),
      new T.MeshLambertMaterial({color:0x398ddc,side:T.DoubleSide}));
    else mesh=new T.Mesh(id==='block'?new T.BoxGeometry(.17,.17,.17):new T.BoxGeometry(.28,.31,.26),
      new T.MeshLambertMaterial({color:id==='block'?0xff6c4a:0xe99f4c}));
    loose.set(id,mesh);world.add(mesh);
  }
  function light(scene){
    const sun=new T.DirectionalLight(0xffeed2,1.65);sun.position.set(-4,8,3);
    scene.add(sun,new T.HemisphereLight(0xfff6e6,0xf8c4cf,2.3));
  }
  light(world);
  const actors=view.grid.map(e=>actor(cache.get(e.dog),e,palette[e.slot]));
  actors.forEach(a=>world.add(a.mesh));
  const near=new T.Scene(),noseCamera=new T.OrthographicCamera(-1,1,1,-1,.01,2);
  noseCamera.position.z=1;
  const muzzle=new T.Mesh(actors[0].data.nose,paint);
  near.add(muzzle);light(near);
  muzzle.rotation.x=.52;
  for(const data of cache.values()){
    data.nose.computeBoundingBox();
    const box=data.nose.boundingBox;
    data.nose.translate(0,-box.max.y,0);
  }
  let width=768,last=0,slow=0;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(previous,frame,panes,at,received,playing){
    const delta=last?Math.min(.1,(at-last)/1000):0;
    if(delta>.041)slow++;else slow=Math.max(0,slow-1);
    if(slow>20&&width>480){width=width===768?640:480;slow=0;}
    last=at;
    const height=Math.round(width*canvas.clientHeight/Math.max(1,canvas.clientWidth)/2)*2;
    if(!height)return;
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    const f=previous?Math.min(1,(at-received)/Math.max(1,(frame.tick-previous.tick)*1000/60)):1;
    const poses=frame.dogs.map((d,i)=>sample(previous?.dogs[i],d,f,true));
    actors.forEach((a,i)=>a.update(poses[i],frame.dogs[i],playing?delta:0,frame.tick));
    for(const {slot,mesh} of toys)mesh.visible=!frame.claimed.includes(slot.id);
    const moved=[];
    for(const [id,mesh] of loose){
      const prop=frame.props.find(p=>p.id===id);
      mesh.visible=false;
      if(!prop)continue;
      const pose=sample(previous?.props.find(p=>p.id===id),prop,f);
      mesh.position.fromArray(pose);mesh.quaternion.fromArray(pose,3).normalize();
      moved.push([roomAt(mesh.position),mesh]);
    }
    const w=panes.length===1?width:width/2,h=panes.length>2?height/2:height;
    for(const [i,index] of panes.entries()){
      const [x,y,z,yaw,pitch]=poses[index];
      camera.aspect=w/h;
      camera.fov=Math.min(50,2*Math.atan(Math.tan(38*Math.PI/180)/camera.aspect)*180/Math.PI);
      camera.position.set(x,y+.12,z);camera.rotation.set(pitch,-yaw,0,'YXZ');
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      const visible=visibleRooms(home,camera);
      for(const [id,group] of roomGroups)group.visible=visible.has(id);
      for(const [room,mesh] of moved)mesh.visible=visible.has(room);
      actors.forEach(({mesh,data},j)=>{
        const range=mesh.position.distanceTo(camera.position);
        mesh.visible=index!==j&&visible.has(roomAt(mesh.position))&&range>.44;
        mesh.material.uniforms.fade.value=Math.min(1,(range-.44)*4);
        mesh.geometry=range>(panes.length>2?2.6:3.5)?data.far:data.near;
      });
      const left=(i%2)*w,bottom=height-h-Math.floor(i/2)*h;
      renderer.setViewport(left,bottom,w,h);renderer.setScissor(left,bottom,w,h);
      renderer.clear();renderer.render(world,camera);
      renderer.clearDepth();
      muzzle.geometry=actors[index].data.nose;
      const twitch=!quiet.matches&&frame.dogs[index].card.hint?Math.sin(at*.023)*.018:0;
      const scale=3.65;
      muzzle.scale.set(scale/camera.aspect,scale*(1+Math.min(0,pitch)*.33),scale);
      muzzle.position.y=-.94+twitch+Math.min(0,pitch)*.065;
      renderer.render(near,noseCamera);
    }
  }
  return {draw,revision:home.revision,dispose(){
    canvas.removeEventListener('webglcontextlost',failed);
    const resources=new Set();
    for(const s of [world,near])s.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}
    });
    for(const m of cache.values())for(const g of [m.near,m.far,m.nose])resources.add(g);
    for(const r of resources)r.dispose();
    renderer.dispose();renderer.forceContextLoss();
  }};
}
