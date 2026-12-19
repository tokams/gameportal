import {generate} from './generate.js';
import {elevation,waterLevel,nearRoad} from '../public/fjord-run/world.js';

const el=id=>document.getElementById(id);
const map=el('map'),g=map.getContext('2d'),profile=el('profile'),plot=profile.getContext('2d');
const select=el('selection'),seed=el('seed');
const name=id=>id.replace(/[A-Z]/g,c=>' '+c).replace(/^./,c=>c.toUpperCase());
let def,world,scale,drag;
async function read(url) {
  const response=await fetch(url);
  if(!response.ok)throw Error('Cannot load '+url+' ('+response.status+')');
  return response.json();
}
function report(message,error=false) {
  el('result').className=error?'error':'';
  el('result').textContent=message;
}
function build(source) {
  const start=performance.now();
  let fresh;
  try {fresh=generate(source);}
  catch(error) {
    report(error.message+'. Edit rejected. Showing last valid world.',true);
    if(!world)throw error;
    seed.value=def.seed;
    draw();
    return;
  }
  def=source;world=fresh;
  const {roads,routes,size,chunk,objects}=world;
  scale=map.width/size;
  seed.value=source.seed;
  el('title').textContent=source.name;
  el('summary').textContent=size+' m × '+size+' m    '+(size/chunk)**2+' chunks\n'+roads.length+' roads    '+
    (roads.reduce((sum,r)=>sum+r.length,0)/1000).toFixed(2)+' km    '+objects.length+' objects';
  const index=select.selectedIndex;
  select.replaceChildren();
  for(const road of roads)select.add(new Option('Road · '+(road.name??name(road.id))));
  for(const route of routes)select.add(new Option('Race · '+name(route.key)));
  select.selectedIndex=Math.max(0,index);
  report('Validated in '+Math.round(performance.now()-start)+' ms');
  draw();
}
function inspection() {
  const i=select.selectedIndex;
  const route=world.routes[i-world.roads.length],road=world.roads[i];
  const edges=route?route.edges:[{i,reverse:false,start:0}];
  const samples=[];
  for(const edge of edges) {
    const r=world.roads[edge.i];
    for(const p of edge.reverse?r.points.toReversed():r.points)
      samples.push([edge.start+(edge.reverse?r.length-p.s:p.s),p.y]);
  }
  if(route) {
    for(const sample of samples)sample[0]-=route.offset;
    const leading=samples.filter(([s])=>s<0);
    samples.splice(0,leading.length);
    if(route.loop)samples.push(...leading.map(([s,y])=>[s+route.length,y]));
  }
  const heights=samples.map(p=>p[1]),low=Math.min(...heights),high=Math.max(...heights),length=(route??road).length;
  const desc=route?route.laps+' × '+Math.round(length)+' m · '+route.surfaces.join(' / '):
    name(road.from)+' → '+name(road.to)+'\n'+Math.round(length)+' m · '+road.width+' m wide · '+road.surface;
  el('info').textContent=desc+'\n'+low.toFixed(1)+' – '+high.toFixed(1)+' m elevation';
  plot.clearRect(0,0,700,240);
  plot.font='22px monospace';plot.fillStyle='#9eadd0';
  for(let i=0;i<=3;i++) {
    const y=196-55*i;
    plot.fillText(Math.round(low+(high-low)*i/3)+' m',12,y+6);
    plot.fillRect(90,y,586,1);
  }
  plot.beginPath();
  for(const [s,y] of samples)plot.lineTo(90+586*s/length,196-165*(y-low)/Math.max(1,high-low));
  plot.lineWidth=4;plot.strokeStyle='#ffcc54';plot.stroke();
  plot.fillText('0 m',91,228);plot.fillText(Math.round(length)+' m',591,228);
  return edges;
}
function handles() {
  if(el('centers').checked)return def.biomes.map(b=>b.center);
  return def.roads[select.selectedIndex]?.points??[];
}
function draw() {
  const {size,cell,chunk,biomes,regions,objects,junctions}=world;
  const w=Math.ceil(cell*scale);
  for(let x=0;x<size;x+=cell)for(let z=0;z<size;z+=cell) {
    const y=elevation(world,x,z),height=el('layer').selectedIndex===1;
    const color=height?'hsl('+(139-y*.65)+' 44% '+Math.min(97,28+y*.31)+'%)':
      biomes[regions[x/cell*(size/cell)+z/cell]].color;
    g.fillStyle=y<=waterLevel(world,x,z)?'#19607d':color;
    g.fillRect(x*scale,z*scale,w,w);
  }
  if(el('grid').checked) {
    g.fillStyle='#14274d6b';
    for(let x=0;x<size;x+=chunk) {
      g.fillRect(x*scale,0,1,map.height);g.fillRect(0,x*scale,map.width,1);
    }
  }
  function dot(x,z,r,color) {
    g.beginPath();g.arc(x*scale,z*scale,r,0,2*Math.PI);g.fillStyle=color;g.fill();
  }
  if(el('objects').checked)for(const p of objects)dot(p.x,p.z,p.landmark?5:1.4,p.landmark?'#fff':'#11264188');
  function path(road,color,width) {
    g.beginPath();
    for(const p of road.points)g.lineTo(p.x*scale,p.z*scale);
    g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  for(const road of world.roads)path(road,'#1e2543',road.width*scale+3);
  for(const road of world.roads)path(road,'#ecebe0',road.width*scale-2);
  for(const edge of inspection())path(world.roads[edge.i],'#ff7134',7);
  g.font='bold 17px system-ui';
  for(const p of junctions) {
    dot(p.x,p.z,8,'#14203d');dot(p.x,p.z,5,'white');
    g.lineWidth=4;g.strokeStyle='#14203d';
    g.strokeText(name(p.key),p.x*scale+9,p.z*scale-9);
    g.fillStyle='#fff';g.fillText(name(p.key),p.x*scale+9,p.z*scale-9);
  }
  for(const [x,z] of handles()) {
    dot(x,z,10,'#162041');dot(x,z,7,el('centers').checked?'#ff716d':'#ffe04f');
  }
}
function position(e) {
  const b=map.getBoundingClientRect();
  return [Math.round((e.clientX-b.left)*world.size/b.width),Math.round((e.clientY-b.top)*world.size/b.height)];
}
map.onpointerdown=e=>{
  const [x,z]=position(e);
  const index=handles().findIndex(([px,pz])=>Math.hypot(x-px,z-pz)*scale<15);
  if(index!==-1) {
    drag={index,original:g.getImageData(0,0,map.width,map.height)};
    map.setPointerCapture(e.pointerId);
  }else {
    const hit=nearRoad(world,x,z);
    if(hit && hit.d2<30**2) {select.selectedIndex=world.roads.indexOf(hit.road);draw();}
  }
};
map.onpointermove=e=>{
  if(!drag)return;
  const [x,z]=position(e);
  g.putImageData(drag.original,0,0);g.fillStyle='#ff384d';g.fillRect(x*scale-9,z*scale-9,18,18);
};
map.onpointerup=e=>{
  if(!drag)return;
  const copy=structuredClone(def);
  const [x,z]=position(e).map(v=>Math.max(0,Math.min(world.size,v)));
  if(el('centers').checked)copy.biomes[drag.index].center=[x,z];
  else copy.roads[select.selectedIndex].points[drag.index]=[x,z];
  drag=null;build(copy);
};
map.onpointercancel=()=>{drag=null;draw();};
for(const id of ['layer','selection','grid','objects','centers'])el(id).onchange=draw;
el('build').onclick=()=>build({...def,seed:seed.valueAsNumber});
el('export').onclick=()=>{
  const a=document.createElement('a');
  a.download=def.id+'.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(def,null,2)+'\n'],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
async function load() {
  select.replaceChildren();
  build(await read('./'+el('world').value));
}
for(const file of await read('/definitions'))el('world').add(new Option(file,file));
el('world').onchange=load;
await load();
