// Fixed atlas coordinates are shared by the offline mesh baker and the TV renderer.
export const tiles={};
const reserve=(name,x,y,w,h)=>tiles[name]=[x,y,w,h];
const grains=['grass','dirt','mud','sand','snow','ice','gravel','water','stone','field','plank','flat'];
grains.forEach((key,i)=>reserve(key,2+26*i,234,24,24));
const paving=['asphalt','gravel','dirt','snow','ice','wood','sand','grass','mud'];
paving.forEach((key,i)=>reserve('lane'+key,2+72*(i%7),260+26*Math.floor(i/7),70,24));
const sprites=['pine','snowPine','amber','scarlet','goldTree','house0','house1','house2','barn','rocks','crag','sail','flag'];
sprites.forEach((key,i)=>reserve(key,2+62*(i%8),316+64*Math.floor(i/8),60,62));
reserve('lighthouse',320,386,95,110);

const roadColors=['#585674','#ae8974','#a3705a','#cee0ed','#82c8e5','#97634d','#dab777','#8ca748','#63453c'];
export function paintIsland(g,makeSprite,random) {
  function rect(color,x,y,w,h) {
    g.fillStyle=color;
    g.fillRect(x,y,w,h);
  }
  for(const key of grains) {
    const [x,y,w,h]=tiles[key];
    rect('#ffffff',x,y,w,h);
    if(key==='flat')continue;
    for(let i=0;i<56;i++) {
      const length=key==='water'?9:key==='ice'?6:3;
      rect(i%3?'#efefff':'#dadbea',x+Math.floor(random()*(w-length)),y+Math.floor(random()*h),length,1);
    }
    if(key==='field'||key==='plank')for(let i=0;i<h;i+=4)rect('#b7a8b6',x,y+i,w,1);
  }
  for(const [i,key] of paving.entries()) {
    const [x,y,w,h]=tiles['lane'+key];
    rect(roadColors[i],x,y,w,h);
    for(let j=0;j<130;j++)rect(j%2?'#210d3822':'#ffeccc25',
      x+Math.floor(random()*67),y+Math.floor(random()*h),3,1);
    if(key==='wood')for(let j=0;j<h;j+=4)rect('#46364c',x,y+j,w,1);
    for(const side of [x,x+w-3]) {
      rect('#fff3c9',side,y,3,h);
      rect(key==='asphalt'?'#e35a5c':'#eb9637',side,y,3,12);
    }
    if(key==='asphalt')rect('#ffda83',x+34,y+2,2,12);
  }
  for(const key of [...sprites,'lighthouse']) {
    const [x,y,w,h]=tiles[key];
    if(['amber','scarlet','goldTree'].includes(key)) {
      const colors={amber:['#f88b37','#ffc14e'],scarlet:['#cf3d49','#ff6b46'],goldTree:['#eab635','#ffe87d']}[key];
      rect('#5d384a',x+27,y+18,6,44);
      for(let j=0;j<34;j++) {
        const a=j*2.4,r=21*Math.sqrt(random()),dx=Math.round(r*Math.cos(a)),dy=Math.round(r*.8*Math.sin(a));
        const l=x+30+dx,t=y+24+dy;
        rect('#933549',l-9,t-5,18,13);
        rect(colors[0],l-9,t-5,18,9);
        rect(colors[1],l-8,t-6,11,4);
      }
    }else {
      const type=({snowPine:'pine',crag:'rocks',barn:'house0'})[key]??key;
      g.drawImage(makeSprite(type),x,y,w,h);
      if(key==='snowPine'||key==='crag') {
        const pixels=g.getImageData(x,y,w,h),data=pixels.data;
        for(let i=0;i<data.length;i+=4)if(data[i+1]>data[i]) {
          const shade=data[i+1]>130?247:174;
          data[i]=shade-21;data[i+1]=shade;data[i+2]=255;
        }
        g.putImageData(pixels,x,y);
      }
      if(key==='barn') {
        rect('#ad343a',x+8,y+27,44,31);
        rect('#573447',x+18,y+32,24,26);
        for(let i=0;i<24;i++)for(const l of [i,23-i])rect('#ffe4b7',x+18+l,y+32+i,2,2);
      }
    }
  }
}
