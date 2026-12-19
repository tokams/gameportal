// @ts-check
/** @typedef {'cabin'|'girder'|'crate'|'house'} ShapeId */
export const PAD_WIDTH = 3;
export const MIN_CORE = 0.30;
export const TICK_HZ = 60;
export const SWING = Object.freeze({
  period: 4.8, amplitude: 4.5, cable: 6.5, gap: 1.4, carry: 0.30, gravity: -14, aimSeconds: 10,
});

/** Full dimensions, bottom to top. Body origin is at the center of the bottom edge.
 * @param {[number, number][]} tiers */
function shape(tiers) {
  let height = 0, area = 0, moment = 0;
  const parts = tiers.map(([width, h]) => {
    const centerY = height + h / 2;
    height += h;
    area += width * h;
    moment += width * h * centerY;
    return Object.freeze({width, height: h, centerY});
  });
  return Object.freeze({
    width: tiers[0][0], height, roof: tiers[tiers.length - 1][0],
    centerOfMassY: moment / area, parts: Object.freeze(parts),
  });
}

export const SHAPES = Object.freeze({
  cabin: shape([[3, 1]]),
  girder: shape([[4, 0.75]]),
  crate: shape([[2, 1.5]]),
  house: shape([[3, 0.75], [2, 0.5]]),
});

/** Use only for an upward-facing roof. Support is determined by contact physics.
 * @param {ShapeId} id @param {number} x @param {number} y @param {number} angle radians */
export function roofAt(id, x, y, angle) {
  const {height, roof} = SHAPES[id];
  return {
    x: x - height * Math.sin(angle),
    y: y + height * Math.cos(angle),
    width: roof * Math.abs(Math.cos(angle)),
  };
}

/** @param {number} elapsedSeconds Pause-aware offset from aim start. */
export function swing(elapsedSeconds) {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) throw new RangeError('elapsedSeconds');
  const {period, amplitude, gap, cable, carry} = SWING;
  const omega = 2 * Math.PI / period;
  const phase = omega * elapsedSeconds;
  const offset = -amplitude * Math.cos(phase);
  return {
    offset,
    bottom: gap + (cable - Math.sqrt(cable * cable - offset * offset)),
    vx: carry * amplitude * omega * Math.sin(phase),
  };
}

/** @param {number} width @param {number} nominal @param {number} tier */
export function tierWidth(width,nominal,tier) {
  return Math.min(width, Math.max(MIN_CORE, width*tier/nominal));
}

/** @param {ShapeId} shape @param {number} roof @param {boolean} breakaway */
export function loadWidth(shape,roof,breakaway) {
  const nominal=SHAPES[shape].width;
  return breakaway ? Math.min(nominal, Math.max(MIN_CORE, roof)) : nominal;
}
