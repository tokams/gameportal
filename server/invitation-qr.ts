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
