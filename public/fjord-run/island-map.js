import {elevation,waterLevel} from './world.js';
import {kartColors} from './art.js';

// North stays up on both the selection chart and the in-race map.
export function chart(world,route,size) {
  const map=document.createElement('canvas');
  map.width=map.height=size;
  const g=map.getContext('2d'),scale=size/world.size;
  const {cell}=world,n=world.size/cell,step=size/n;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++) {
    const x=i*cell,z=j*cell,h=elevation(world,x,z),index=i*n+j;
    const level=waterLevel(world,x,z);
    const land=h>level;
    g.fillStyle=land?(h<3?'#f6d385':world.palette[world.cover[index]]==='ice'?'#8de2ff':
      world.biomes[world.regions[index]].color):h>level-3?'#54dace':h>level-7?'#238caa':'#185377';
    const px=Math.floor(i*step),pz=Math.floor(j*step),w=Math.ceil(step);
    g.fillRect(px,pz,w,w);
    if(land) {
      const slope=h-elevation(world,x+cell,z+cell);
      g.fillStyle=slope>0?'white':'#151339';
      g.globalAlpha=Math.min(.36,.06+Math.abs(slope)*.017);
      g.fillRect(px,pz,w,w);
      g.globalAlpha=1;
    }
  }
  if(size>=200) {
    g.fillStyle='#bdefff35';
    for(let i=1;i<8;i++) {
      g.fillRect(Math.floor(size*i/8),0,1,size);
      g.fillRect(0,Math.floor(size*i/8),size,1);
    }
  }
  const path=(roads,color,width)=>{
    g.beginPath();g.lineJoin=g.lineCap='round';
    for(const road of roads) {
      g.moveTo(road.points[0].x*scale,road.points[0].z*scale);
      for(const p of road.points)g.lineTo(p.x*scale,p.z*scale);
    }
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  const large=size>=200;
  path(world.roads,'#172142',large?4:2);
  path(world.roads,route?'#acbcd5':'#fff3d9',large?2:1);
  if(route) {
    const roads=route.edges.map(e=>world.roads[e.i]);
    path(roads,'#342445',large?7:3);
    path(roads,'#ffc132',large?4:1.6);
  }
  if(large)for(const p of world.junctions) {
    const x=Math.round(p.x*scale),z=Math.round(p.z*scale);
    g.fillStyle='#121a39';g.fillRect(x-4,z-4,9,9);
    g.fillStyle='#fff7d7';g.fillRect(x-2,z-2,5,5);
  }
  return map;
}

export function islandHud({t,ink,tile,rect,text,dark,cream,gold,mint,ice}) {
  const panel='#141a3c',shade='#26335d';
  const center=(str,x,y,k,c)=>text(str,x,y,k,c,'center');
  const right=(str,x,y,k,c)=>text(str,x,y,k,c,'right');
  let selected,overview,mini;
  const km=length=>(length/1000).toFixed(2)+' KM';
  function select(state) {
    const {island,preview}=state;
    if(!overview || selected!==preview) {
      selected=preview;
      overview=chart(island,preview,258);
    }
    rect(0,0,640,360,'#090f29');
    tile(10,10,620,340,panel,6);
    if(island.flag) {
      const [base,cross,inner]=island.flag;
      rect(23,23,36,23,base);rect(32,23,7,23,cross);rect(23,31,36,7,cross);
      rect(34,23,3,23,inner);rect(23,33,36,3,inner);
    }
    text(island.name,island.flag?72:23,24,3);
    right(t('worlds'),615,29,2,mint);
    rect(23,56,592,2,shade);
    rect(22,67,262,262,'#4d7194');
    ink.drawImage(overview,24,69);
    tile(31,76,25,26,dark);center('N',43,82,2,cream);
    tile(31,301,111,18,dark);
    rect(38,309,Math.round(500*258/island.size),2,cream);text('500 M',105,307,1,ice);
    state.rows.forEach(([key],i)=>{
      const active=i===state.selection,y=66+i*23;
      tile(298,y,318,21,active?mint:shade,2);
      text(t(key),309,y+4,2,active?dark:cream);
      right(i===0||i===state.rows.length-1?'>':String(i).padStart(2,'0'),605,y+4,2,active?dark:gold);
    });
    if(preview) {
      const {length,laps,difficulty,surfaces,rise,loop}=preview;
      const stats=[['distance',km(length)],['lap',loop?laps:t('oneWay')],['totalDistance',km(length*laps)],
        ['difficulty',t(difficulty)],['rise',Math.round(rise)+' M']];
      stats.forEach(([label,value],i)=>{
        const x=300+i%3*106,y=i<3?278:297;
        text(t(label),x,y,1,ice);
        text(value,x,y+9,1,i===0?gold:cream);
      });
      text(t('surfaces')+'   '+surfaces.map(t).join(' / '),300,318,1,cream);
    }else {
      text(t('explore'),300,284,1,gold);
      island.biomes.forEach(({key,color},i)=>{
        const x=300+i%2*154,y=301+14*Math.floor(i/2);
        rect(x,y,8,8,color);text(t(key),x+14,y,1,cream);
      });
    }
    center(t(state.catalog.length>1?'changeWorld':'chooseRoute'),320,336,1,mint);
  }
  function track(state,car,h) {
    const course=state.sim.road.course;
    if(!mini || mini.route!==course)mini={route:course,canvas:chart(state.island,course,76)};
    const x=12,y=h-86;
    tile(x-2,y-2,80,80,dark);
    ink.drawImage(mini.canvas,x,y);
    const scale=76/state.island.size;
    for(const c of [...state.racers,car])if(c.active) {
      const px=x+Math.round(c.pos.x*scale),py=y+Math.round(c.pos.z*scale);
      if(c===car) {
        ink.save();ink.translate(px,py);ink.rotate(car.yaw);
        ink.beginPath();ink.moveTo(0,-6);ink.lineTo(4,4);ink.lineTo(-4,4);ink.closePath();
        ink.strokeStyle=dark;ink.lineWidth=3;ink.stroke();ink.fillStyle=kartColors[c.id];ink.fill();
        ink.restore();
      }else {
        rect(px-2,py-2,5,5,dark);rect(px-1,py-1,3,3,kartColors[c.id]);
      }
    }
    if(!course || !car.active)return;
    const progress=state.sim.progress[car.id];
    const gate=progress.next<0?course.line(0):course.gates[progress.next];
    const dx=gate.x-car.pos.x,dz=gate.z-car.pos.z;
    const angle=Math.atan2(dx,-dz)-car.yaw;
    tile(265,9,110,25);
    ink.save();ink.translate(281,21);ink.rotate(angle);
    ink.fillStyle=mint;ink.beginPath();ink.moveTo(0,-10);ink.lineTo(8,8);
    ink.lineTo(0,4);ink.lineTo(-8,8);ink.fill();ink.restore();
    right(Math.round(Math.hypot(dx,dz))+' M',367,15,2,gold);
  }
  function diagnostics(state) {
    const d=state.metrics;
    if(!d || !state.diagnostics)return;
    const rows=[
      d.fps.toFixed(1)+' FPS   P95 '+d.frame.toFixed(1)+' MS   '+t('step')+' '+d.step.toFixed(2),
      t('chunks')+' '+d.loaded+' / '+d.visible+'   '+d.triangles+' TRI   '+d.calls+' GL',
      'GPU '+(d.geometryBytes/1048576).toFixed(1)+' MB + '+(d.textureBytes/1048576).toFixed(1)+' MB   '+d.uploads+' / '+d.loadMs.toFixed(2)+' MS'
    ];
    tile(164,41,312,40,dark);
    rows.forEach((line,i)=>center(line,320,47+11*i,1,mint));
  }
  return {select,track,diagnostics};
}
