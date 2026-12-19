import {cellAt,elevation,waterLevel} from './world.js';
import {itinerary} from './navigation.js';
import {makeSprite} from './art.js';

const width=640,height=476;
function stroke(g,points,color,size){
  g.beginPath();
  for(const [x,y] of points)g.lineTo(x,y);
  g.strokeStyle=color;g.lineWidth=size;g.stroke();
}
function tint(hex,light) {
  const n=parseInt(hex.slice(1),16);
  return 'rgb('+[16,8,0].map(s=>Math.floor(((n>>s)&255)*light)).join(',')+')';
}

// Project the baked heightfield, roads and a subset of the actual scenery in metres.
export function miniature(canvas,world) {
  const layer=document.createElement('canvas');
  layer.width=canvas.width=width;layer.height=canvas.height=height;
  const g=layer.getContext('2d'),ctx=canvas.getContext('2d'),scale=2048/world.size;
  const project=({x,y,z})=>[320+scale*(.283*(x-world.size*.5)-.054*(z-world.size*.45)),
    260+scale*(.176*(z-world.size*.45)+.033*(x-world.size*.5)-.42*y)];
  g.lineJoin=g.lineCap=ctx.lineJoin=ctx.lineCap='round';
  g.imageSmoothingEnabled=ctx.imageSmoothingEnabled=false;
  const step=world.cell*2;
  let seed=world.seed;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const land=[],sea=[];
  for(let z=0;z<world.size;z+=step)for(let x=0;x<world.size;x+=step) {
    const y=elevation(world,x,z),water=waterLevel(world,x,z);
    const i=cellAt(world,x,z),biome=world.biomes[world.regions[i]];
    const dx=elevation(world,x+step,z)-y,dz=elevation(world,x,z+step)-y;
    let col=biome.color;
    if(y>125)col='#f7faff';
    else if(y>96)col='#abc4da';
    else if(y<3)col='#ffdd92';
    else if(world.palette[world.cover[i]]==='ice')col='#a7efff';
    const light=Math.min(1.22,Math.max(.59,1+(dx+dz*.63)/36+random()*.09));
    const [u,v]=project({x,y:Math.max(y,water),z});
    const p={u:Math.round(u),v:Math.round(v),col:tint(col,light),d:z+.18*x,h:y};
    if(y>water)land.push(p);
    else {
      // The baked bed flattens offshore. Trace a shallow shelf around the actual shoreline.
      let distance=Infinity;
      for(const radius of [28,56,88]) {
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          if(elevation(world,x+radius*Math.cos(a),z+radius*Math.sin(a))>0){distance=radius;break;}
        }
        if(Number.isFinite(distance))break;
      }
      if(water || distance<Infinity)sea.push({...p,distance});
    }
  }
  for(const {u,v,distance} of sea){
    g.fillStyle=distance<40?'#8efaff':distance<80?'#31d1c3':'#1c96b8';
    g.fillRect(u-4,v-3,9,8);
    if(random()<.035){g.fillStyle='#b7ffed';g.fillRect(u,v,5,1);}
  }
  land.sort((a,b)=>a.d-b.d);
  for(const {u,v,col,h} of land){
    g.fillStyle=h>100?'#8594bd':h<5?'#ad7167':'#507556';
    g.fillRect(u-3,v,7,11);
    g.fillStyle=col;g.fillRect(u-3,v-2,7,7);
  }
  for(const road of world.roads) {
    const points=road.points.map(project);
    if(road.bridge){
      const deck=road.points.filter(p=>p.s/road.length>=road.bridge[0] && p.s/road.length<=road.bridge[1]).map(project);
      stroke(g,deck,'#502f45',11);stroke(g,deck,'#fff6da',9);
    }
    stroke(g,points,'#53455a',6);stroke(g,points,'#f1ca97',3);
  }
  const sprites=new Map(['pine','lighthouse','house0','house1','house2','sail','flag','rocks'].map(k=>[k,makeSprite(k)]));
  const boats=[];
  for(const p of world.miniatures.slice().sort((a,b)=>a.z-b.z)){
    const [u,v]=project(p).map(Math.round);
    const key=p.type==='barn'?'house1':p.type==='crag'?'rocks':p.type;
    if(key==='sail'){boats.push([u,v]);continue;}
    if(sprites.has(key)){
      const h=key==='lighthouse'?32:key.startsWith('house')?16:key==='rocks'?7:key==='flag'?23:7+Math.round(p.h*.47);
      const img=sprites.get(key),w=Math.round(h*img.width/img.height);
      g.drawImage(img,u-(w>>1),v-h,w,h);
    }else if(key!=='dock'){
      g.fillStyle=({amber:'#e5672f',goldTree:'#ffc849',scarlet:'#c43848',snowPine:'#85a6be'})[key]??'#205550';
      g.fillRect(u-3,v-8,7,7);g.fillRect(u-2,v-12,5,6);
      g.fillStyle=key==='snowPine'?'#ffffff':'#ffda64';g.fillRect(u-2,v-12,4,3);
    }
  }
  let zoom=1,cx=320,cy=238,prior,points=[],targetX=cx,targetY=cy,targetZoom=1;
  function select(key){
    if(prior===key)return;
    prior=key;
    points=[];
    targetX=320;targetY=238;targetZoom=1;
    if(!key)return;
    const route=itinerary(world,world.routes.find(r=>r.key===key));
    for(let d=0;d<=route.length;d+=6)points.push(project(route.line(d)));
    points.push(project(route.line(route.length)));
    targetX+=.18*(points.reduce((s,p)=>s+p[0],0)/points.length-320);
    targetY+=.18*(points.reduce((s,p)=>s+p[1],0)/points.length-238);
    targetZoom=route.length>3200?1:1.07;
  }
  return (key,seconds)=>{
    select(key);
    cx+=(targetX-cx)*.12;cy+=(targetY-cy)*.12;zoom+=(targetZoom-zoom)*.12;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(320,238+Math.sin(seconds)*3);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
    ctx.drawImage(layer,0,0);
    for(const [x,y] of boats)ctx.drawImage(sprites.get('sail'),x-9,y-19+Math.sin(x+seconds*2)*2,19,21);
    if(points.length) {
      stroke(ctx,points,'#401c46',14);stroke(ctx,points,'#ff6039',10);stroke(ctx,points,'#ffe046',6);
      const n=points.length;
      for(let i=Math.floor(seconds*12)%26;i<n-3;i+=26){
        const [x,y]=points[i],[u,v]=points[i+3];
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x));
        const arrow=[[-3,-5],[2,0],[-3,5]];
        stroke(ctx,arrow,'#622237',6);stroke(ctx,arrow,'#fffcde',3);ctx.restore();
      }
      const [x,y]=points[0].map(Math.round);
      ctx.fillStyle='#211835';ctx.fillRect(x-3,y-48,6,51);ctx.fillRect(x,y-48,40,28);
      ctx.fillStyle='#fff9db';ctx.fillRect(x-1,y-46,2,46);
      for(let i=0;i<6;i++)for(let j=0;j<4;j++)if(!((i+j)%2))ctx.fillRect(x+2+i*6,y-46+j*6,6,6);
    }
    ctx.restore();
  };
}
