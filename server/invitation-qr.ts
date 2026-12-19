import {PNG} from 'pngjs';

// The deployment selects exactly one encoder.
export { encodeInvitation } from './qr-medium.ts';

// One source pixel per module. The plain image includes a four-cell quiet zone.
export function plainInvitation(matrix:number[][]) {
  const size = matrix.length+8;
  const image = new PNG({width:size,height:size});
  image.data.fill(255);
  for (const [y,row] of matrix.entries()) for (const [x,dark] of row.entries()) {
    if (dark) {
      const offset = 4*((y+4)*size+x+4);
      image.data.fill(0,offset,offset+3);
    }
  }
  return 'data:image/png;base64,'+PNG.sync.write(image).toString('base64');
}

// An opaque centre and a translucent edge on each bead keep the water visible
// while keeping camera samples stable. Finders have continuous light separators.
export function orbitPlate(matrix:number[][]) {
  const n = matrix.length;
  const unit = n===37 ? 9 : 8;
  const size = (n+2)*unit;
  const data = Buffer.alloc(size*size*4);
  for (let row=-1; row<=n; row++) for (let col=-1; col<=n; col++) {
    const dark = matrix[row]?.[col];
    const finder = (row<8 && (col<8 || col>=n-8)) || (row>=n-8 && col<8);
    const alignment = Math.max(Math.abs(row-n+7),Math.abs(col-n+7))<=2;
    const x = col-(n-1)/2, y = row-(n-1)/2;
    const arc = Math.atan2(y,x)-2.5*Math.log(.13+Math.hypot(x,y)/(.73*n+1.7));
    const violet = .5+.5*Math.cos(4*arc);
    const red = dark ? 8 : 73+126*violet;
    const green = dark ? 14 : 226-65*violet;
    const blue = dark ? 50 : 255;
    for (let j=0; j<unit; j++) for (let i=0; i<unit; i++) {
      const k = 4*(((row+1)*unit+j)*size+(col+1)*unit+i);
      const dx = i+.5-unit/2, dy = j+.5-unit/2;
      const coverage = Math.min(1,Math.max(0,unit*.47+.5-Math.sqrt(dx*dx+dy*dy)));
      data[k] = red;
      data[k+1] = green;
      data[k+2] = blue;
      data[k+3] = finder || alignment ? 255 : 255*coverage;
    }
  }
  return {size,data};
}
