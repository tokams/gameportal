import {makeKart} from './art.js';

// Reuse the actual chassis mesh without reserving a WebGL context for each player.
export function portrait(canvas,build) {
  const triangles=[];
  const mesh={
    tri(a,b,c,hex) {triangles.push([a,b,c,parseInt(hex.slice(1),16)]);},
    quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col);},
    box(x,y,z,w,h,d,col){
      const corners=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2]);
      for(const [a,b,c,e] of [[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[2,3,7,6],[0,1,5,4]])
        this.quad(corners[a],corners[b],corners[c],corners[e],col);
    }
  };
  makeKart(mesh,0,build);
  const g=canvas.getContext('2d'),{width:w,height:h}=canvas,s=Math.min(w*.34,h*.46);
  const pixels=g.createImageData(w,h),depth=new Float32Array(w*h);
  return angle=>{
    const co=Math.cos(angle),si=Math.sin(angle);
    function project([x,y,z]){
      const d=x*si-z*co;
      return [w/2+s*(x*co+z*si),h*.84+s*(d*.32-y*.947),d*.947+y*.32];
    }
    depth.fill(-Infinity);
    pixels.data.fill(0);
    for(const [a,b,c,col] of triangles) {
      const [x,y,z]=project(a),[u,v,r]=project(b),[l,m,n]=project(c);
      const det=(u-x)*(m-y)-(v-y)*(l-x);
      if(Math.abs(det)<.001)continue;
      const endX=Math.min(w-1,Math.max(x,u,l)),endY=Math.min(h-1,Math.max(y,v,m));
      for(let j=Math.max(0,Math.ceil(Math.min(y,v,m)));j<=endY;j++)
        for(let i=Math.max(0,Math.ceil(Math.min(x,u,l)));i<=endX;i++){
          const f=((i-x)*(m-y)-(j-y)*(l-x))/det,k=((j-y)*(u-x)-(i-x)*(v-y))/det;
          if(f<0 || k<0 || f+k>1)continue;
          const at=j*w+i,d=z+f*(r-z)+k*(n-z);
          if(d<depth[at])continue;
          depth[at]=d;
          pixels.data[at*4]=col>>16;
          pixels.data[at*4+1]=(col>>8)&255;
          pixels.data[at*4+2]=col&255;
          pixels.data[at*4+3]=255;
        }
    }
    g.putImageData(pixels,0,0);
  };
}
