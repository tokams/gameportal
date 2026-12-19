// Shared by the offline path planner and the worker. The animation samples
// landing sites across the grid, independently of which modules are dark.
const {PI, atan2, floor, hypot, log, min, sqrt} = Math;
const turn = 2*PI;
export const wrap = a => a - turn*floor((a+PI)/turn);

export function spiral(n) {
  const R = n*.73 + 1.7;
  const bend = r => 2.5*log(.13+r/R);
  const spin = 1.25, brake = 2.18, speed = .925 + .7*spin;
  function flow(t) {
    if (t < spin) return -.925*t - .35*t*t;
    const u = min(1, (t-spin)/brake);
    return -.925*spin - .35*spin*spin - .31*(t-spin)
      - (speed-.31)*brake*(u-u**3+.5*u**4);
  }

  let seed = -1852583677;
  function rand() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0)/4294967296;
  }

  // One droplet per region, with a little variation in where it lands.
  // The full matrix is painted separately, including the four QR markers.
  const side = 16, h = (n-1)/2;
  const coordinate = i => floor((i+.12+.76*rand())*n/side)-h;
  const particles = [], sources = [];
  for (let row=0; row<side; row++) for (let col=0; col<side; col++) {
    const x = coordinate(col), y = coordinate(row);
    const r = hypot(x,y), angle = atan2(y,x);
    const start = 1.4 + .2*r/R + .12*rand();
    const land = 2.8 + .86*r/R + .1*rand();
    particles.push({r, start, land, end:angle-bend(r)-flow(land)});

    const rc = (.085 + sqrt(rand())*.96)*R;
    const init = (row+col)%4*PI/2 + .7*(rand()-.5);
    const drift = .23*(.5-rand());
    sources.push({rc, init, drift, projected:init+drift*spin, phase:turn*rand(), size:rand()});
  }
  return {R, field:R+6.2, particles, sources, flow, bend, spin};
}
