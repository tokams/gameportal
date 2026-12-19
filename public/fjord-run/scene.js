import {landscape,raceFurniture} from './chunks.js';
import {paintIsland} from './island-art.js';
import {makeSky, makeSprite, makeKart} from './art.js';
import {paving,straightScenery} from './paving.js';
import {front,rear,stock} from './equipment.js';
import {course, sections, total, line, at, deltaAngle, clamp} from './track.js';

const {sin, cos} = Math;

// Bake one circuit and eight karts per WebGL context. Both cameras draw into the same buffer.
export function createScene(screen3D,t,road) {
  const opts={alpha:false,antialias:false,stencil:false,depth:true,preserveDrawingBuffer:false};
  const gl=screen3D.getContext('webgl2',opts)||screen3D.getContext('webgl',opts);
  if(!gl) throw new Error(t('noGL'));
  const webgl=gl.getParameter(gl.VERSION).includes('WebGL 2')?'WEBGL 2':'WEBGL 1';
  const island=road?.terrain;
  let seed=island?.seed??5621;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function rgb(s){
   if(typeof s!='string')return s;
   const n=parseInt(s.slice(1),16);return [(n>>16)/255,(n>>8&255)/255,(n&255)/255];
  }
  const shade=(s,b)=>rgb(s).map(a=>a*b);
  function program(vs,fs,attrs){
   const p=gl.createProgram();
   for(const [source,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);gl.deleteShader(s);
   }
   attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a));
   gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
   const loc={};
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const n=gl.getActiveUniform(p,i).name;loc[n]=gl.getUniformLocation(p,n);
   }
   return {p,...loc};
  }
  function texture(canvas){
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
   return t;
  }
  function buffer(data,usage=gl.STATIC_DRAW){
   const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);return buf;
  }
  // Rotational panorama. Horizontal and vertical rays are reconstructed in the sky shader.
  const skyP=program(`
   attribute vec2 pos;
   uniform vec2 f;
   varying highp vec2 st;
   void main(){gl_Position=vec4(pos,1.,1.);st=pos*f;}`,`
   precision highp float;
   varying vec2 st;
   uniform float yaw, pitch;
   uniform sampler2D tex;
   void main(){
    float dz=cos(pitch)-sin(pitch)*st.y;
    float dy=sin(pitch)+cos(pitch)*st.y;
    float v=atan(dy,length(vec2(st.x,dz)));
    vec2 uv=vec2(fract(.5+(atan(st.x,dz)+yaw+.14)*.15915494),.65625-v*1.10);
    gl_FragColor=texture2D(tex,uv);
   }`,['pos']);
  const skyV=buffer([-1,-1,3,-1,-1,3]);
  let day=false,skyTex=texture(makeSky());
  const worldP=program(`
   attribute vec3 xyz;
   attribute vec3 tint;
   attribute vec3 coord;
   uniform vec3 eye, forwardV, rightV, upV, origin;
   uniform vec2 f, steer;
   uniform mat3 basis;
   uniform vec4 ride, rollCos, rollSin, frontHub, rearHub, travel;
   uniform bool vehicle;
   uniform float shiftScale;
   varying mediump vec2 uv;
   varying lowp vec4 color;
   void main(){
     vec3 p=xyz, lit=tint;
     // For a kart the billboard channel holds the wheel index, keeping
     // moving tires and chassis in a single draw.
     if(vehicle && coord.z>0.){
       int i=int(coord.z)-1;
       vec4 hub=i<2?frontHub:rearHub;
       hub.x*=sign(xyz.x);
       float c=rollCos[i],s=rollSin[i];
       p.yz=hub.yz+mat2(c,s,-s,c)*(p.yz-hub.yz);
       if(i<2) p.xz=hub.xz+mat2(steer.x,steer.y,-steer.y,steer.x)*(p.xz-hub.xz);
       if(fract(coord.z)>.1) lit=mix(tint,vec3(.24,.17,.29),smoothstep(.7,2.6,travel[i]));
       lit*=.88+.39*(p.y-hub.y)/hub.w;
       p.y+=ride[i];
     }
     vec3 d=basis*p+origin-eye;
     float z=dot(d,forwardV);
     gl_Position=vec4((dot(d,rightV)+(vehicle?0.:coord.z*shiftScale))*f.x, dot(d,upV)*f.y,${island?'1.00012':road?.straight?'1.001':'1.0025'}*z-.4005,z);
     color=vec4(lit,${island?'smoothstep(75.,1750.,z)*.69':road?.straight?'smoothstep(32.,166.,z)*.45':'smoothstep(32.,166.,z)*.84'});uv=coord.xy;
   }`,`
   precision mediump float;
   varying mediump vec2 uv;
   varying lowp vec4 color;
   uniform sampler2D atlas;
   void main(){
    vec4 px=texture2D(atlas,uv);
    if(px.a<.45) discard;
    gl_FragColor=vec4(mix(px.rgb*color.rgb,vec3(.71,.49,.76),color.a),1.);
   }`,['xyz','tint','coord']);
  const tiles={},size=512;
  function atlasTexture(){
   const c=document.createElement('canvas');c.width=c.height=size;
   const g=c.getContext('2d');g.imageSmoothingEnabled=false;
   const tile=(name,x,y,w,h)=>tiles[name]=[(x+.1)/size,(y+.1)/size,(x+w-.1)/size,(y+h-.1)/size];
   g.fillStyle='white';g.fillRect(0,0,4,4);tile('white',0,0,3,3);
   let ox=0,oy=120;
   for(const name of ['pine','house0','house1','house2','lighthouse','sail','flag','rocks']){
    const sprite=makeSprite(name),w=sprite.width,h=sprite.height;
    if(ox+w>size){ox=0;oy+=138}
    tile(name,ox,oy,w,h);g.drawImage(sprite,ox,oy);ox+=w+4;
   }
   function scatter(name,ox,oy,w,h,colors){
    tile(name,ox,oy,w,h);
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
     g.fillStyle=colors[Math.floor(random()*colors.length)];g.fillRect(ox+i,oy+j,1,1);
    }
   }
   scatter('road',6,0,64,12,['#5a547a','#575076','#595277','#564f73','#565075','#5a5477','#554e73','#524d70']);
   scatter('land',6,30,18,12,['#8bad4f','#8ba549','#839b4b','#a2ad50','#b5bc59','#879a45']);
   scatter('cliff',6,56,8,10,['#936780','#a47783','#825d7b','#765673','#825977','#705475']);
   scatter('wood',62,60,24,12,['#7a4d58','#875966','#794d60','#98626a']);
   for(let side=0;side<2;side++){
    const x=108+side*38;tile(side?'R':'L',x,0,34,21);
    g.fillStyle='#302343';g.fillRect(x,0,34,21);g.fillStyle='#ffbd21';g.fillRect(x+1,1,32,19);
    g.fillStyle='#201938';
    for(let i=-8;i<=8;i++)for(let k=0;k<2;k++)
     g.fillRect(x+3+k*14+(side?8-Math.abs(i):Math.abs(i)),10+i,6,1);
   }
   tile('boost',110,30,32,32);g.fillStyle='#23506b';g.fillRect(110,30,32,32);
   g.lineWidth=2;g.strokeStyle='#30efa6';g.strokeRect(111,31,30,30);g.fillStyle='#c1ff99';
   for(let i=0;i<24;i++)for(let k=0;k<2;k++)g.fillRect(114+i,35+10*k+Math.floor(Math.abs(i-11.5)*.6),1,5);
   tile('start',155,30,64,4);
   for(let x=0;x<64;x++)for(let y=0;y<4;y++){
    g.fillStyle=(x+y)%2?'#fff3d5':'#2f2145';g.fillRect(155+x,30+y,1,1);
   }
   if(road)paving(g,tile,random);
   if(island)paintIsland(g,makeSprite,random);
   return texture(c);
  }
  const atlas=atlasTexture();
  class Mesh{
   constructor(){this.v=[];}
   add(a,c,u,v,b=0){this.v.push(...a,...c,u,v,this.wheel||b);}
   tri(a,b,c,col){let t=rgb(col);for(const p of [a,b,c])this.add(p,t,.002,.002)}
   quad(a,b,c,d,col,tile='white',left=0,right=0){
    const [s,t,u,v]=tiles[tile],k=rgb(col);
    this.add(a,k,s,v,left);this.add(b,k,u,v,right);this.add(c,k,u,t,right);
    this.add(a,k,s,v,left);this.add(c,k,u,t,right);this.add(d,k,s,t,left);
   }
   box(x,y,z,w,h,d,col){
    let a=x-w/2,b=x+w/2,r=y-h/2,s=y+h/2,u=z-d/2,v=z+d/2;
    this.quad([a,r,v],[b,r,v],[b,s,v],[a,s,v],col);
    this.quad([a,r,u],[b,r,u],[b,s,u],[a,s,u],shade(col,.9));
    this.quad([a,r,v],[a,r,u],[a,s,u],[a,s,v],shade(col,.92));
    this.quad([b,r,v],[b,r,u],[b,s,u],[b,s,v],shade(col,.73));
    this.quad([a,s,u],[b,s,u],[b,s,v],[a,s,v],shade(col,1.16));
    this.quad([a,r,u],[b,r,u],[b,r,v],[a,r,v],shade(col,.53));
   }
   billboard(p,w,h,t,col='#ffffff'){
    const a=[p[0],p[1]+h,p[2]];
    this.quad(p,p,a,a,col,t,-w/2,w/2);
   }
   bake(){
    const obj={buf:buffer(this.v),count:this.v.length/9};this.v=null;return obj;
   }
  }
  function bind(buf){
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   for(let i=0;i<3;i++){ gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12); }
  }
  const matrix=new Float32Array(9);
  const rollCos=new Float32Array(4),rollSin=new Float32Array(4),travel=new Float32Array(4);
  gl.useProgram(worldP.p);
  for(const [location,hub] of [[worldP.frontHub,front],[worldP.rearHub,rear]])
   gl.uniform4f(location,hub.x,hub.height,hub.z,hub.radius);
  function transform(px,py,pz,a,slope,car){
   gl.uniform3f(worldP.origin,px,py,pz);
   gl.uniform1i(worldP.vehicle,car?1:0);
   if(car?.q){
    const {x,y,z,w}=car.q;
    matrix.set([1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),
     2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),
     2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]);
   }else matrix.set([cos(a),0,sin(a),0,1,0,-sin(a),-slope,cos(a)]);
   gl.uniformMatrix3fv(worldP.basis,false,matrix);
   if(car){
    const steering=(car.steer||0)*Math.PI/180;
    gl.uniform2f(worldP.steer,cos(steering),sin(steering));
    if(car.compression)gl.uniform4fv(worldP.ride,car.compression);
    else gl.uniform4f(worldP.ride,0,0,0,0);
    for(let i=0;i<4;i++){
     const angle=car.angles?.[i]??0;
     rollCos[i]=cos(angle);rollSin[i]=sin(angle);
     travel[i]=Math.abs(car.rates?.[i]??0)*frameSeconds;
    }
    gl.uniform4fv(worldP.rollCos,rollCos);
    gl.uniform4fv(worldP.rollSin,rollSin);
    gl.uniform4fv(worldP.travel,travel);
   }
  }

  function makeCourse(){
   const m=new Mesh(), white='#ffffff';
   if(road)for(const [quad,color,tile] of road.paint)m.quad(...quad,color,tile);
   if(road?.straight){
    straightScenery(m);
    return m.bake();
   }
   function strip(a,b,l,r,h,k,col,tex){
    m.quad(at(a,l,h),at(a,r,k),at(b,r,k),at(b,l,h),col,tex);
   }
   const gate=(s)=>{
    const rim=[[-7,0],[-7,3.2],[-4,6.5],[4,6.5],[7,3.2],[7,0]];
    [1.082,1,.952,.90].forEach((k,i)=>{
     if(!i)return;
     const sc=[1.082,1,.952][i-1];
     const r=(j,t)=>at(s,rim[j][0]*t,rim[j][1]*t);
     for(let j=0;j<5;j++)m.quad(r(j,k),r(j,sc),r(j+1,sc),r(j+1,k),['','#12bdad','#8affbf','#eeffbf'][i]);
    });
   };
   // One static draw for the course, including the thin stripes on the kerbs and rail.
   for(let i=0;i<sections;i++){
    const a=total*i/sections,b=total*(i+1)/sections;
    if(!road)strip(a,b,-6.55,6.55,0,0,i%2?'#ffffff':'#fdfdff','road');
    const rail=a>250&&a<360;
    for(const d of [-1,1]){
     if(!road){
      strip(a,b,d*6.55,d*7.24,0,.04,i%2?'#ff515b':'#fff0ce');
      strip(a,b,d*7.24,d*7.34,.04,-.1,i%2?'#bd3b59':'#dbacaf');
     }
     const land=d===1&&!rail;
     if(!road)strip(a,b,d*7.34,d*8.9,-.10,land?.05:-1.6,white,land?'land':'wood');
     if(road&&!land)continue;
     // Join adjacent hillside sections at identical heights.
     const hillAt=s=>d<0?-3.2:(1.2+.56*sin(s*.14))*clamp(Math.min(Math.abs(s-250),Math.abs(s-360))/10,0,1)*(s>250&&s<360?0:1);
     const ha=hillAt(a),hb=hillAt(b);
     m.quad(at(a,d*8.9,land?.05:-1.6),at(a,d*10,ha),at(b,d*10,hb),at(b,d*8.9,land?.05:-1.6),white,land?'cliff':'wood');
     if(land){
      m.quad(at(a,10,ha),at(a,18,ha+.4),at(b,18,hb+.4),at(b,10,hb),white,'land');
      m.quad(at(a,18,ha+.4),at(a,18.6,-8),at(b,18.6,-8),at(b,18,hb+.4),white,'cliff');
      for(const s of [a,b])if(Math.abs(s-250)<2.4||Math.abs(s-360)<2.4){
       const k=hillAt(s);
       m.quad(at(s,7.34,-.1),at(s,18,k+.4),at(s,18,-8),at(s,7.34,-8),white,'cliff');
      }
     } else{
      strip(a,b,7.65*d,7.65*d,.47,.65,'#7a546d');
      strip(a,b,7.54*d,7.82*d,.65,.65,'#ffd9ab');

      if(i%2===0)m.box(...at(a,7.65*d,.32),.23,.94,.23,'#906579');
     }
     if(!land)continue;
     if(i%3===0){
      const h=6+random()*6;
      m.billboard(at(a,16.5,.5+ha),h*.57,h,'pine');
     }
     if(i%4===2){
      const village=(a<100||a>395&&a<530||a>175&&a<222);
      const h=village?6+random()*2:4+random()*6;
      m.billboard(at(a,12,ha-.25),h*(village?1.05:.55),h,village?'house'+(i>>1)%3:'pine');
      if(village&&i%16===2)m.billboard(at(a+4,10.6,ha-.15),4.5,6,'flag');
     }
     if(i%3===1)m.billboard(at(a,9.5,.03),2.25,1.05,'rocks');
    }
   }
   if(road?.practice)for(const s of [43,51,59]){
    m.billboard(at(s,7.65,1.35),2.5,1.6,'R');
   }
   for(const [s,x,w,type] of course.landmarks) {
    if(road?.practice && s<135)continue;
    const pos=at(s,x);pos[1]=-1.15;
    m.billboard(pos,w,w*(type==='lighthouse'?1.18:1),type);
   }
   for(const s of course.gates)gate(s);
   for(let s=19;s<total;s+=11.6){
    if(road?.practice && s<135)continue;
    const bend=deltaAngle(line(s+14).rot,line(s-3).rot);
    if(Math.abs(bend)<.21&&s>54)continue;
    const d=bend>0?-1:1;
    m.box(...at(s,d*7.65,1.2),.16,2.38,.16,'#57445f');
    const a=7.67*d;
    m.quad(at(s,a-1.16,1.21),at(s,a+1.16,1.21),at(s,a+1.16,2.64),at(s,a-1.16,2.64),white,bend>0?'R':'L');
   }
   if(!road)for(const [s,x] of course.pads)strip(s-2.3,s+2.3,x-1.55,x+1.55,.045,.045,white,'boost');
   strip(-.55,.55,-6.54,6.54,.025,.025,white,'start');
   return m.bake();
  }
  gl.uniform1f(worldP.shiftScale,1);
  const land=island?landscape(gl,island,worldP):null;
  const courseMesh=island?null:makeCourse();
  let signs,activeCourse,calls,triangles;
  const karts=[];
  function kart({id,build=stock}){
   const last=karts[id];
   if(last?.build===build)return last;
   if(last)gl.deleteBuffer(last.buf);
   const m=new Mesh();makeKart(m,id,build);
   if(!road)m.quad([-1,.018,1],[1,.018,1],[.97,.018,-1.06],[-.97,.018,-1.06],'#362b50');
   return karts[id]={...m.bake(),build};
  }
  const fxMesh=new Mesh();
  for(const d of [-1,1])for(let i=0;i<7;i++){
   const x=d*(.87+.071*i),y=.14+random()*.38,z=1+.15*i;
   fxMesh.billboard([x,y,z],.073,.077,'white',i%3?'#64ffdb':'#fbff91');
  }
  const sparks=fxMesh.bake();

  function trianglesAt(first,count){
   calls++;triangles+=count/3;
   gl.drawArrays(gl.TRIANGLES,first,count);
  }
  function draw(mesh){
   bind(mesh.buf);trianglesAt(0,mesh.count);
  }
  function camera(car,bottom,{racers,panes,clock,preview}){
   const w=screen3D.width,h=screen3D.height/panes, split=panes===2;
   gl.viewport(preview?-Math.round(w*.26):0,bottom?0:screen3D.height-h,w,h);
   const p=car.pos, dist=car.fly?0:preview?4.2:split?7.1:5.08;
   const heading=car.heading??line(car.s+2.3).rot;
   const slope=car.q?clamp(2*(car.q.x*car.q.w-car.q.y*car.q.z)*cos(heading-car.yaw),-.09,.09):p.slope;
   const pitch=car.fly?car.pitch:Math.atan(slope)-(preview?.415:split?.146:.104);
   const z=cos(heading),x=sin(heading),ct=cos(pitch),st=sin(pitch);
   const focal=(preview?1.98:split?2.48:1.78)-(car.boost>0?.09*Math.min(1,car.boost*4):0);
   const ex=p.x-x*dist,ey=car.fly?p.y:p.y+(split?2.84:2.36)-slope*dist,ez=p.z+z*dist;
   gl.disable(gl.DEPTH_TEST);gl.useProgram(skyP.p);
   gl.bindTexture(gl.TEXTURE_2D,skyTex);
   gl.uniform2f(skyP.f,w/h/focal,(split?1.56:1)/focal);gl.uniform1f(skyP.yaw,heading);gl.uniform1f(skyP.pitch,pitch);
   gl.bindBuffer(gl.ARRAY_BUFFER,skyV);gl.enableVertexAttribArray(0);
   gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
   gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   trianglesAt(0,3);
   gl.enable(gl.DEPTH_TEST);gl.useProgram(worldP.p);gl.bindTexture(gl.TEXTURE_2D,atlas);
   gl.uniform2f(worldP.f,focal*h/w,focal);
   gl.uniform3f(worldP.eye,ex,ey,ez);
   gl.uniform3f(worldP.forwardV,x*ct,st,-z*ct);
   gl.uniform3f(worldP.upV,-x*st,ct,z*st);
   gl.uniform3f(worldP.rightV,z,0,x);
   transform(0,0,0,0,0);
   if(land) {
    land.draw({x:ex,z:ez,dx:x,dz:-z,aspect:w/(h*focal),velocity:car.velocity},trianglesAt);
    if(signs)draw(signs);
   }else draw(courseMesh);
   for(const a of racers){
    if(a.active===false)continue;
    const b=a.pos, depth=(b.x-ex)*x-(b.z-ez)*z;
    if(depth<1||depth>160)continue;
    if(a!==car&&depth<dist-1.18&&Math.abs((b.x-p.x)*z+(b.z-p.z)*x)<2.08)continue;
    transform(b.x,b.y+.018,b.z,a.yaw,b.slope,a);
    draw(kart(a));
    if(road ? a.grounded>=2 && a.slip>1.6 : a.boost>0||Math.abs(a.vx)>3||Math.abs(deltaAngle(line(a.s+8).rot,b.rot))>.15){
     transform(b.x,b.y+.08*sin(clock*29),b.z,a.yaw+.033*sin(clock*57),b.slope??0);
     draw(sparks);
    }
   }
  }
  let frameSeconds=0;
  function render(state){
   if(state.phase==='routes')return;
   calls=triangles=0;
   frameSeconds=state.frameSeconds??0;
   if((state.time==='day')!==day){
    day=!day;
    gl.deleteTexture(skyTex);
    skyTex=texture(makeSky(day));
   }
   const course=state.sim?.road.course;
   if(land && course!==activeCourse) {
    if(signs)gl.deleteBuffer(signs.buf);
    activeCourse=course;
    signs=null;
    if(course) {
     const mesh=new Mesh();
     raceFurniture(mesh,course);
     signs=mesh.bake();
    }
   }
   const {racers, panes, width, height}=state;
   if(screen3D.width!==width){
    screen3D.width=width;
    screen3D.height=height;
   }
   gl.clear(gl.DEPTH_BUFFER_BIT);
   if(state.phase==='garage'){
    const id=state.editor,pos=land?state.sim.road.spawnAt(0,0):road.straight?{x:-3,y:0,z:0,slope:0,rot:0}:line(12);
    const car={id,pos,build:state.seats[id].build,yaw:pos.rot,heading:pos.rot+.65};
    return camera(car,false,{racers:[car],panes:1,preview:true});
   }
   const views=state.views??racers;
   camera(views[0],false,state);
   if(panes===2)camera(views[1],true,state);
   if(land) {
    const stats=land.report();
    stats.geometryBytes+=36*(karts.reduce((n,k)=>n+(k?.count??0),0)+(signs?.count??0)+sparks.count);
    state.measure({...stats,calls,triangles,textureBytes:(1536*256+size*size)*4});
   }
  }
  return {webgl,render,dispose:()=>land?.dispose()};
}
