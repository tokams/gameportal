// Four variations per surface, baked into unused space in the atlas.
export function paving(g,tile,random) {
  function rect(color,x,y,w,h) {
    g.fillStyle=color;
    g.fillRect(x,y,w,h);
  }
  const pick=n=>Math.floor(random()*n);
  for(let i=0;i<4;i++){
    for(const wet of [false,true]){
      const x=224+i*68,y=wet?16:0;
      tile((wet?'slick':'asphalt')+i,x,y,64,12);
      rect(wet?'#383d68':'#585374',x,y,64,12);
      for(const dx of [14,24,40,50])rect(wet?'#33385a':'#524d6c',x+dx,y,3,12);
      for(let n=0;n<48;n++)rect(wet?'#474e7b':n%2?'#60597a':'#4f496b',x+pick(61),y+pick(12),1+pick(3),1);
      if(wet)for(let j=0;j<4;j++){
        const dx=pick(47),dy=pick(9);
        rect('#607ba4',x+dx,y+dy,15,2);
        rect('#accadd',x+dx+3,y+dy,5+pick(8),1);
        rect('#789ec1',x+dx+8,y+dy+2,9,1);
      }
      else if(i!==1){
        const dx=pick(46),dy=pick(9);
        rect('#454164',x+dx,y+dy,6,1);
        rect('#494467',x+dx+5,y+dy+1,5+pick(7),1);
      }
    }
    const x=224+20*i,y=32;
    tile('grass'+i,x,y,16,12);
    rect('#849041',x,y,16,12);
    for(let n=0;n<13;n++){
      const dx=x+pick(12),dy=y+1+pick(10);
      rect(n%2?'#647637':'#a2ac4c',dx,dy,4,2);
      rect('#b1b756',dx+1,dy-1,1+pick(2),2);
    }
    const sx=224+60*i;
    tile('metres'+i,sx,56,54,26);
    rect('#1a1837',sx,56,54,26);
    rect(i===3?'#53ffca':'#ffc952',sx+1,57,52,24);
    g.fillStyle='#241f42';g.font='bold 22px monospace';g.textAlign='center';
    g.fillText(String(50*(i+1)),sx+27,77);
  }
}

export function straightScenery(m) {
  for(const d of [-1,1]){
    for(let s=0;s<330;s+=12){
      m.billboard([d*(11+s%5),0,-s],4,8+s%5,'pine');
      if(s%36===0)m.billboard([d*10,0,-s-6],4,5,'house'+(s/36)%3);
    }
    for(let i=0;i<4;i++){
      const z=-50*(i+1);
      m.box(d*7.6,.5,z,.15,1,.15,'#805670');
      m.billboard([d*7.6,1,z],3.4,1.65,'metres'+i);
    }
    m.box(d*7,3.5,-200,.38,7,.4,'#57ebcc');
  }
  m.box(0,7,-200,14.4,.6,.45,'#67ffdf');
  m.quad([-7,5.4,-200],[7,5.4,-200],[7,6.8,-200],[-7,6.8,-200],'#ffffff','start');
}
