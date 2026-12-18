// Arcane Kit portal.cjs pixel math adapted to the room's QR matrix and RGBA canvases.
// Render off the display thread. The worker never needs the invitation URL.
const SIDE = 768
const ZOOM = 1.6
let plate

self.onmessage = async ({data:modules}) => {
  try {
    const response = await fetch('/plate.gz', {signal:AbortSignal.timeout(12000)})
    if (!response.ok) throw Error('Portal artwork '+response.status)
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    plate = new Uint8Array(await new Response(stream).arrayBuffer())
    if (plate.length !== SIDE * SIDE * 4) throw Error('Unexpected portal plate dimensions')
    const base = swirl()
    self.postMessage({base},[base.buffer])
    const pattern = paint(modules)
    self.postMessage({pattern},[pattern.buffer])
  } catch (error) {
    self.postMessage({error:error.message})
  }
}

const clamp = n => Math.min(1, Math.max(0, n))
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function spiral(X, Y, r) {
  const th = Math.atan2(Y, X)
  const arm = th + .023*r + .22*Math.sin(r*.038) + .08*Math.sin(th*3 + r*.1)
  return Math.sin(4*arm) + .46*Math.sin(10*arm + r*.029) +
    .35*Math.sin(19*arm) + .22*Math.cos(47*arm) + .12*Math.sin(91*arm)
}

// This underlay has no URL input. Only the rim, spiral and central star remain.
function swirl() {
  const stride = 4 * SIDE
  const pixels = new Uint8ClampedArray(SIDE * stride).fill(255)
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const offset = y * stride + 4 * x
      const X = (x + .5 - SIDE / 2) / ZOOM
      const Y = (y + .5 - SIDE / 2) / ZOOM
      const r = Math.hypot(X, Y), rho = Math.hypot(X, Y * .89)
      const p = 4 * (Math.floor(360 + Y) * SIDE + Math.floor(384 + X))
      const fade = smooth(146, 176, rho)
      if (fade >= 1) {
        pixels[offset] = plate[p]
        pixels[offset + 1] = plate[p + 1]
        pixels[offset + 2] = plate[p + 2]
        continue
      }
      const flow = spiral(X, Y, r)
      const arm = clamp(.46 + .55*flow)
      const intensity = .70 + .14*Math.cos(2.5*flow) + .16*Math.exp(-r/45)
      const ray = Math.exp(-Math.min(Math.abs(X), Math.abs(Y))*.88 - r*.07)
      const star = 58*Math.exp(-r*r/39) + 180*ray
      const rgb = [119 - 107*arm, 22 + 67*arm, 192 + 49*arm]
      for (let k = 0; k < 3; k++) {
        const value = Math.min(255, rgb[k]*intensity + star)
        pixels[offset + k] = Math.round(value*(1-fade) + plate[p+k]*fade)
      }
    }
  }
  return pixels
}

function paint(modules) {
  const n = modules.length
  const pitch = Math.floor(306 * ZOOM / (n + 8))

  const stride = 4 * SIDE
  const pixels = new Uint8ClampedArray(SIDE * stride).fill(255)
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const offset = y * stride + 4 * x
      const u = x + .5 - SIDE / 2
      const v = y + .5 - SIDE / 2
      const a = u / pitch + n / 2, b = v / pitch + n / 2
      const i = Math.floor(a), j = Math.floor(b)
      let dark = !!modules[j]?.[i]

      // Radial blend into the stonework. The encoded cells never rotate.
      const mx = Math.min(a, n - a), my = Math.min(b, n - b)
      const edge = Math.min(mx, my)
      const X = u / ZOOM, Y = v / ZOOM
      const r = Math.hypot(X, Y), rho = Math.hypot(X, Y * .89)
      const p = 4 * (Math.floor(360 + Y) * SIDE + Math.floor(384 + X))
      const fade = smooth(146, 176, rho) * smooth(-.35, -3.2, edge)
      if (fade >= 1) {
        pixels[offset] = plate[p]
        pixels[offset + 1] = plate[p + 1]
        pixels[offset + 2] = plate[p + 2]
        continue
      }

      const flow = spiral(X, Y, r)
      const dx = mx - 3.5, dy = my - 3.5
      const d = Math.hypot(dx, dy), angle = Math.atan2(dy, dx)
      const seal = smooth(4.9, 3.7, d)
      let ray = clamp(.46 + .55*flow) * (1-seal) +
        seal*(.45 + .24*Math.cos(8*angle) + .18*Math.sin(d*9) + .12*Math.cos(16*angle))
      const finder = mx < 8 && my < 8 && (i < 8 || j < 8)
      let contrast = finder ? 48 : 34
      if (finder) {
        // Soften finder corners. Keep the middle of each finder dark.
        const norm = (Math.abs(dx)**4 + Math.abs(dy)**4)**.25
        dark = norm < 1.5 || (norm >= 2.5 && norm < 3.5)
      } else if (edge > 0 && i !== 6 && j !== 6) {
        // Blend adjacent cells at their edges, excluding timing patterns.
        const fx = a - i - .5, fy = b - j - .5
        const U = smooth(.15, .69, Math.abs(fx)) * .58
        const V = smooth(.15, .69, Math.abs(fy)) * .58
        const val = (xx, yy) => modules[j+yy]?.[i+xx] ? 1 : -1
        const t = val(0,0)*(1-U)*(1-V) + val(Math.sign(fx),0)*U*(1-V) +
          val(0,Math.sign(fy))*V*(1-U) + val(Math.sign(fx),Math.sign(fy))*U*V
        contrast *= Math.abs(t)
        dark = t > 0
      }
      // Give the four seals a common hue pattern without adding a fourth finder.
      if (d > 3.9 && d < 4.24) ray = .98
      if (d > 4.38 && d < 4.55) ray = .02
      if (d > 4.58 && d < 4.89) ray = Math.sin(18*angle) > .35 ? .96 : .19
      if (d > 1.35 && d < 1.55) ray = .02
      if (d < 4.1) ray += Math.cos(angle*8)*.24

      const star = Math.exp(-(r*r)/39)*58
      const L = 92 + (dark ? -1 : 1)*contrast + flow*4 + star
      const R = Math.min(255, Math.max(4, L + (120-275*ray)))
      const B = Math.min(255, L + (122+107*ray))
      const G = (L - .26*R - .10*B) / .64
      const rgb = [R, G, B]
      const beam = Math.exp(-Math.min(Math.abs(X), Math.abs(Y))*.88 - r*.07)
      const point = Math.exp(-Math.min(Math.abs(dx), Math.abs(dy))*6 - d*1.94)
      for (let k = 0; k < 3; k++) rgb[k] += beam*180 + point*16
      for (let k = 0; k < 3; k++) {
        pixels[offset + k] = Math.round(clamp(rgb[k]/255)*255*(1-fade) + plate[p+k]*fade)
      }
    }
  }
  return pixels
}
