// @ts-check
// Tower Drop · browser and Node. All lengths are metres. Time is in seconds.
// Call these functions with validated game state, never raw controller input.

/** @typedef {'identical'|'mixed'} Mode */
/** @typedef {'cabin'|'girder'|'crate'|'house'} ShapeId */
/** @typedef {{width:number, offset:number}} Contact */
/** @typedef {'placement'|'miss'|'timeout'|'collapse'} Kind */
/** @typedef {{id:string, points:number, attempts:number, knocked:number, departed?:boolean}} Row */

import {SHAPES} from '../../public/tower/geometry.js';
export * from '../../public/tower/geometry.js';
export const HEIGHT_TOLERANCE = 0.01;

/** Measure at first valid contact. Use this score only if the load holds.
 * @param {number} width Marked roof's horizontal span.
 * @param {number} offset Signed horizontal center-of-mass error. */
export function accuracy(width, offset) {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(offset)) throw new RangeError('contact');
  const d = Math.abs(offset);
  if (d <= 0.03 * width) return 100;
  return Math.min(99, Math.round(100 * Math.max(0, (0.5 * width - d) / (0.47 * width))));
}

/** Use final pad-connected survivors after cleanup. The new block has no prior ID.
 * @param {Iterable<number|string>} beforeIds @param {Iterable<number|string>} afterIds */
export function lostBlocks(beforeIds, afterIds) {
  const lost = new Set(beforeIds);
  for (const id of afterIds) lost.delete(id);
  return lost.size;
}

/** One score delta per settled turn. A timeout leaves the existing tower intact.
 * @param {{lost?:number, onTarget?:boolean, contact?:Contact|null, timedOut?:boolean}} turn
 * @returns {{kind:Kind, points:number, lost:number}} */
export function outcome({lost = 0, onTarget = false, contact = null, timedOut = false}) {
  if (!Number.isSafeInteger(lost) || lost < 0) throw new RangeError('lost');
  if (timedOut) {
    if (lost || onTarget || contact) throw new RangeError('timeout after release');
    return {kind: 'timeout', points: -25, lost: 0};
  }
  if (lost) return {kind: 'collapse', points: -Math.min(150, 50 + 25 * (lost - 1)), lost};
  if (onTarget && contact) {
    return {kind: 'placement', points: accuracy(contact.width, contact.offset), lost: 0};
  }
  return {kind: 'miss', points: -25, lost: 0};
}

/** Replayable random numbers for game ordering. Supply a fresh server seed each match.
 * @param {number} seed */
function randomSource(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('seed');
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @template T @param {readonly T[]} values @param {()=>number} next */
function shuffled(values, next) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** @param {number} count */
function checkPlayerCount(count) {
  if (!Number.isInteger(count) || count < 2 || count > 8) throw new RangeError('players');
}

/** @param {Mode} mode @param {number} rounds */
function checkSettings(mode, rounds) {
  if (mode !== 'identical' && mode !== 'mixed') throw new RangeError('mode');
  if (!Number.isInteger(rounds) || rounds < 3 || rounds > 8) throw new RangeError('rounds');
}

/** Preserve this ring across rounds. Pass the previous ring on a rematch.
 * @param {readonly string[]} ids @param {number} seed @param {readonly string[]} [previous] */
export function seatOrder(ids, seed, previous = []) {
  checkPlayerCount(ids.length);
  if (new Set(ids).size !== ids.length) throw new RangeError('duplicate seat');
  if (previous.length === ids.length && ids.every(id => previous.includes(id))) {
    return [...previous.slice(1), previous[0]];
  }
  return shuffled(ids, randomSource(seed));
}

/** @type {readonly ShapeId[]} */
const otherShapes = ['girder', 'crate', 'house'];

/** One shape per round for all players. Persist the returned list in the match.
 * @param {Mode} mode @param {number} rounds @param {number} seed @returns {ShapeId[]} */
export function roundShapes(mode, rounds, seed) {
  checkSettings(mode, rounds);
  const next = randomSource(seed);
  if (mode === 'identical') return Array(rounds).fill('cabin');
  /** @type {ShapeId[]} */
  const order = ['cabin', ...shuffled(otherShapes, next)];
  if (rounds > 4) {
    /** @type {ShapeId[]} */
    const bag = shuffled(/** @type {ShapeId[]} */ (['cabin', ...otherShapes]), next);
    if (bag[0] === order[3]) {
      const j = 1 + Math.floor(next() * (bag.length - 1));
      [bag[0], bag[j]] = [bag[j], bag[0]];
    }
    order.push(...bag);
  }
  return order.slice(0, rounds);
}

/** Inclusive integer metre bounds. Off is always allowed separately as null.
 * @param {number} playerCount @param {number} rounds @param {Mode} mode */
export function heightRange(playerCount, rounds, mode) {
  checkPlayerCount(playerCount);
  checkSettings(mode, rounds);
  const cabin = SHAPES.cabin.height;
  const others = otherShapes.map(id => SHAPES[id].height).sort((a, b) => a - b);
  // Sorting both bags by height is legal. The first ends in a crate and the next starts with a girder.
  const shortest = [cabin, ...others, ...[cabin, ...others].sort((a, b) => a - b)];
  const perPlayer = mode === 'mixed'
    ? shortest.slice(0, rounds).reduce((sum, h) => sum + h, 0)
    : rounds * cabin;
  return {min: 2 * playerCount, max: Math.min(32, Math.floor(playerCount * perPlayer))};
}

/** Call again after settling. An in-flight crossing or a missed load never wins height.
 * @param {{settled:boolean, kind:Kind, height:number, limit:number|null, lastTurn:boolean}} turn
 * @returns {'height'|'rounds'|null} */
export function matchEnd({settled, kind, height, limit, lastTurn}) {
  if (!settled) return null;
  if (kind === 'placement' && limit !== null && height + HEIGHT_TOLERANCE >= limit) return 'height';
  return lastTurn ? 'rounds' : null;
}

/** Ranking compares integer ratios before UI formatting. Points and attempts are server totals.
 * @param {readonly Row[]} rows @param {number|null} limit */
export function standings(rows, limit) {
  const byAverage = limit !== null;
  /** @param {Row} a @param {Row} b */
  const compare = (a, b) => {
    const difference = byAverage ? b.points * a.attempts - a.points * b.attempts : b.points - a.points;
    return difference || a.knocked - b.knocked;
  };
  const played = rows.filter(r => !r.departed && r.attempts > 0).sort(compare);
  let rank = 0;
  const ranked = played.map((row, i) => {
    if (i === 0 || compare(played[i - 1], row) !== 0) rank = i + 1;
    return {...row, rank, value: byAverage ? row.points / row.attempts : row.points};
  });
  return {
    ranked,
    waiting: rows.filter(r => !r.departed && r.attempts === 0),
    departed: rows.filter(r => r.departed),
  };
}
