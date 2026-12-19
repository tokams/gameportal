import {spiral, wrap} from './portal-spiral.js';
import paths from './portal-paths.js';

export default {
  id: 'orbit',
  settledAt: 3.8,
  transparent: true,
  lobbyScale: .835,
  supports(n) { return Object.hasOwn(paths,n); },
  create(canvas, matrix) {
    if (!this.supports(matrix.length)) throw new RangeError('Unsupported QR size');
    if (canvas.width !== canvas.height) throw new RangeError('Expected a square canvas');
    let render = scene(canvas, matrix, this.settledAt);
    return {
      draw(seconds) { render(seconds); },
      dispose() { render = null; }
    };
  }
};

const {PI, cos, sin, atan2, hypot, min, max, round} = Math;
const turn = 2*PI;
const mix = (a,b,t) => a+(b-a)*t;
function step(a,b,x) {
  const u = min(1,max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

function surface(width,height) {
  const canvas = new OffscreenCanvas(width,height);
  return canvas.getContext('2d',{willReadFrequently:true});
}

// Paint the complete invitation once at output resolution. No per-frame
// simulation, sampling or interpolation of the cells a camera needs to read.
function pattern(qr, size, px, R, bend) {
  const g = surface(size,size);
  g.setTransform(px,0,0,px,size/2,size/2);
  const h = (qr.length-1)/2;
  const dark = '#080e32';
  const palette = ['#61ecff','#50ceff','#71baff','#abacff','#df9cff','#adbfff','#82dcff'];
  function tint(x,y) {
    const r = hypot(x,y), a = atan2(y,x)-bend(r);
    return palette[round(3+2.2*cos(4*a)+.8*sin(2*a+r*.89))];
  }

  // The three finders and one alignment mark have fixed geometry in both
  // supported QR versions. Join their bands to keep scan lines continuous.
  function marker(x,y,radius) {
    // Give each finder its full one-cell light separator. The alignment
    // mark has no separator, so its neighbouring data stays untouched.
    const outer = radius===3 ? radius+1 : radius;
    for (let r=outer; r>=radius-2; r--) {
      const d = r+.5;
      g.fillStyle = r===radius || r===radius-2 ? dark : tint(x,y);
      g.beginPath();
      g.roundRect(x-d,y-d,2*d,2*d,d*.35);
      g.fill();
    }
  }
  function dot(x,y,r,ink) {
    g.fillStyle = ink;
    g.beginPath();
    g.arc(x,y,r,0,turn);
    g.fill();
  }

  // Continue the beadwork into the water, tapering away from the square.
  const limit = R-2;
  for (let y=-Math.floor(limit); y<=limit; y++) for (let x=-Math.floor(limit); x<=limit; x++) {
    const edge = max(Math.abs(x),Math.abs(y))-h;
    const r = hypot(x,y);
    if (edge<=0 || r>=limit) continue;
    const wave = sin(x*73+y*41.1);
    const fade = step(limit,limit-3,r);
    g.globalAlpha = fade * (edge===1 ? .94 : .67);
    dot(x+.12*wave,y+.1*sin(x+y),.42+.06*wave,edge>1 && wave<0 ? dark : tint(x,y));
  }
  g.globalAlpha = 1;
  for (let y=-h; y<=h; y++) for (let x=-h; x<=h; x++) {
    const black = qr[y+h][x+h];
    dot(x,y,black ? .49 : .455,black ? dark : tint(x,y));
  }
  const k = h-3;
  marker(-k,-k,3);
  marker(k,-k,3);
  marker(-k,k,3);
  marker(k-3,k-3,2);
  return g.canvas;
}

// One small strip of reusable droplets. Keep curves, gradients and colour
// parsing out of the animation loop on the TV.
const tile = 32;
function droplets() {
  const colours = ['#89faff','#37cfff','#b6acff','#f5a6ff'];
  const g = surface(tile*colours.length,tile);
  for (const colour of colours) {
    const light = g.createLinearGradient(0,0,tile,0);
    light.addColorStop(0,colour+'00');
    light.addColorStop(.64,colour);
    light.addColorStop(1,'#efffff');
    g.fillStyle = light;
    g.beginPath();
    g.moveTo(1,10);
    g.bezierCurveTo(10,19,15,1,26,5);
    g.bezierCurveTo(35,10,30,27,20,28);
    g.quadraticCurveTo(9,28,1,10);
    g.fill();
    g.translate(tile,0);
  }
  return g.canvas;
}

function scene(canvas,qr,settledAt) {
  const c = canvas.getContext('2d',{willReadFrequently:true});
  const n = qr.length;
  const {R,field,particles,sources,flow,bend,spin} = spiral(n);
  if (paths[n].length!==particles.length) throw Error('Invalid Orbit path count');
  for (const [i,q] of particles.entries()) {
    q.src = sources[paths[n][i]];
    q.arrival = wrap(q.end-q.src.projected)+flow(q.land);
  }
  const size = canvas.width, center = size/2, px = center/field;
  const plate = pattern(qr,size,px,R,bend);
  const sprites = droplets();

  function drop(index,x,y,heading,w,h) {
    const dx = cos(heading)*px, dy = sin(heading)*px;
    c.setTransform(dx,dy,-dy,dx,center+px*x,center+px*y);
    c.drawImage(sprites,index%4*tile,0,tile,tile,-w,-h,2*w,2*h);
  }

  function assemble(t) {
    const stream = flow(t);
    for (let i=0; i<particles.length; i++) {
      const q = particles[i], s = q.src;
      if (t>=q.land) continue;
      const travel = step(q.start,q.land,t);
      const radius = mix(s.rc+.8*sin(s.phase+2*t),q.r,travel);
      const angle = bend(radius)+s.init+s.drift*min(t,spin)
        + mix(stream,q.arrival+.52*(q.land-t),travel);
      const tail = (1-travel)*(.5+s.size);
      const width = .32+.22*s.size;
      c.globalAlpha = 1-step(.86,1,travel);
      drop(i,radius*cos(angle),radius*sin(angle),angle-1.73,width+tail,width*.86);
    }
  }

  return t => {
    c.clearRect(0,0,size,size);
    if (t>2.55) {
      c.drawImage(plate,0,0);
      if (t<settledAt) {
        // A soft wave reveals the resting cells from the centre outwards.
        const front = mix(-.25,1.25,(t-2.55)/(settledAt-2.55));
        const mask = c.createRadialGradient(center,center,0,center,center,R*px);
        mask.addColorStop(max(0,front-.25),'black');
        mask.addColorStop(min(1,front+.25),'transparent');
        c.globalCompositeOperation = 'destination-in';
        c.fillStyle = mask;
        c.fillRect(0,0,size,size);
        c.globalCompositeOperation = 'source-over';
      }
    }
    if (t<settledAt) assemble(t);
    if (t>3.5) {
      // The rim is outside even the corners of the code. Use only a small
      // fraction of the original droplets once the invitation is readable.
      const opacity = step(3.5,settledAt,t);
      for (let i=0; i<32; i++) {
        const s = sources[i];
        const angle = s.phase-t*(.3+.22*s.size);
        const r = R-.65+.58*sin(s.phase*3+t);
        c.globalAlpha = opacity*(.5+.28*cos(2*angle+t));
        drop(i,r*cos(angle),r*sin(angle),angle-PI/2,.66+.6*s.size,.22+.1*s.size);
      }
    }
    c.globalAlpha = 1;
    c.setTransform(1,0,0,1,0,0);
  };
}
