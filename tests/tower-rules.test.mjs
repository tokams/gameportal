import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  PAD_WIDTH, SWING, HEIGHT_TOLERANCE, SHAPES, roofAt, swing, accuracy,
  lostBlocks, outcome, seatOrder, roundShapes, heightRange, matchEnd, standings,
} from '../games/tower-drop/rules.mjs';

const close = (x, y, tolerance = 1e-9) =>
  assert.ok(Math.abs(x - y) <= tolerance, `${x} vs ${y}, tolerance ${tolerance}`);

test('geometry uses full dimensions and bottom-center origins', () => {
  assert.equal(PAD_WIDTH, 3);
  for (const [id, shape] of Object.entries(SHAPES)) {
    const {parts, width, height, roof, centerOfMassY} = shape;
    assert.equal(parts[0].width, width);
    assert.equal(parts.at(-1).width, roof);
    let y = 0;
    for (const part of parts) {
      close(part.centerY - part.height / 2, y);
      y += part.height;
    }
    close(y, height);
    assert.deepEqual(roofAt(id, 3, 10, 0), {x: 3, y: 10 + height, width: roof});
    close(centerOfMassY, id === 'house' ? 0.5673076923076923 : height / 2);
  }
  assert.equal(SHAPES.house.parts.length, 2);
  const tilted = roofAt('house', 1, 12, Math.PI / 6);
  close(tilted.x, 1 - 1.25 / 2);
  close(tilted.y, 12 + 1.25 * Math.sqrt(3) / 2);
  close(tilted.width, Math.sqrt(3));
});

test('swing begins at the left extreme, mirrors and repeats in elapsed time', () => {
  close(swing(0).offset, -4.5);
  close(swing(0).vx, 0);
  close(swing(1.2).bottom, 1.4);
  for (let tick = 0; tick < 240; tick++) {
    const t = tick / 60;
    const a = swing(t), b = swing(t + 2.4), c = swing(t + 4.8);
    close(a.offset, -b.offset);
    close(a.vx, -b.vx);
    close(a.bottom, b.bottom);
    close(a.offset, c.offset);
    close(a.bottom, c.bottom);
    close(a.vx, c.vx);
  }
  assert.throws(() => swing(-0.01), RangeError);
});

test('idealized flight allows centered drops both ways and clean misses for every pairing', () => {
  const arrival = t => {
    const {offset, bottom, vx} = swing(t);
    return offset + vx * Math.sqrt(2 * bottom / -SWING.gravity);
  };
  for (const {width} of Object.values(SHAPES)) {
    for (const roof of [PAD_WIDTH, ...Object.values(SHAPES).map(s => s.roof)]) {
      for (const halfPeriod of [0, 2.4]) {
        assert.ok(Math.abs(arrival(halfPeriod)) > (width + roof) / 2);
        const d = arrival(1.065 + halfPeriod);
        close(d, 0, 0.001);
        assert.equal(accuracy(roof, d), 100);
        assert.ok(accuracy(roof, arrival(1.2 + halfPeriod)) < 100);
      }
    }
  }
});

test('the visible stripe alone grants 100 and roof width controls the scale', () => {
  for (const [d, points] of [[0,100],[0.12,100],[0.120001,99],[0.59,75],[1.06,50],[1.53,25],[2,0],[3,0]]) {
    assert.equal(accuracy(4, d), points);
    assert.equal(accuracy(4, -d), points);
  }
  assert.equal(accuracy(PAD_WIDTH, 0), 100);
  assert.ok(accuracy(2, 0.6) < accuracy(4, 0.6));
  for (const w of [2, 3, 4]) {
    let previous = 100;
    for (let i = 0; i <= 1000; i++) {
      const points = accuracy(w, w * i / 1000);
      assert.ok(Number.isInteger(points) && points >= 0 && points <= previous);
      previous = points;
    }
  }
  assert.throws(() => accuracy(0, 1), RangeError);
  assert.throws(() => accuracy(3, NaN), RangeError);
});

test('a stable zero, a miss, a timeout and a collapse resolve differently', () => {
  const contact = {width: 4, offset: 0};
  assert.deepEqual(outcome({onTarget: true, contact}), {kind: 'placement', points: 100, lost: 0});
  assert.deepEqual(outcome({onTarget: true, contact: {width: 4, offset: 2}}),
    {kind: 'placement', points: 0, lost: 0});
  for (const miss of [{}, {contact}, {onTarget: false, contact}, {onTarget: true, contact: null}]) {
    assert.deepEqual(outcome(miss), {kind: 'miss', points: -25, lost: 0});
  }
  assert.deepEqual(outcome({timedOut: true}), {kind: 'timeout', points: -25, lost: 0});
  assert.throws(() => outcome({timedOut: true, contact}), RangeError);
  for (const [lost, points] of [[1,-50],[2,-75],[3,-100],[4,-125],[5,-150],[63,-150]]) {
    for (const onTarget of [true, false]) {
      assert.deepEqual(outcome({onTarget, contact, lost}), {kind: 'collapse', points, lost});
    }
  }
  assert.throws(() => outcome({lost: -1}), RangeError);
});

test('only missing old IDs count, each at most once', () => {
  assert.equal(lostBlocks([], [3]), 0);
  assert.equal(lostBlocks([1, 2, 3], [1, 2, 3, 4]), 0);
  assert.equal(lostBlocks([1, 2, 2, 3], [1, 4]), 2);
  assert.equal(lostBlocks(new Set(['x', 'y', 'z']), []), 3);
});

test('one circular seat order, rotated for a rematch with the same roster', () => {
  const seats = Object.freeze(['a', 'b', 'c', 'd']);
  const ring = seatOrder(seats, 19);
  assert.deepEqual(ring, seatOrder(seats, 19));
  assert.deepEqual([...ring].sort(), seats);
  assert.deepEqual(seatOrder([...seats].reverse(), 20, ring), [...ring.slice(1), ring[0]]);
  assert.deepEqual(seatOrder(['x', 'y'], 20, ring).sort(), ['x', 'y']);
  assert.throws(() => seatOrder(['a', 'a'], 0), RangeError);
});

test('seeded mixed bags cover all shapes, with no repeated shape across the refill', () => {
  const all = Object.keys(SHAPES).sort();
  for (let seed = 0; seed < 1024; seed++) {
    const bag = roundShapes('mixed', 8, seed);
    assert.equal(bag[0], 'cabin');
    assert.deepEqual(bag.slice(0, 4).sort(), all);
    assert.deepEqual(bag.slice(4).sort(), all);
    assert.notEqual(bag[3], bag[4]);
    assert.deepEqual(roundShapes('mixed', 5, seed), bag.slice(0, 5));
  }
  assert.deepEqual(roundShapes('identical', 4, 0xffffffff), Array(4).fill('cabin'));
});

test('each possible lobby range is achievable even with the shortest legal draw', () => {
  // Enumerate all 108 valid full sequences independently of the shuffle implementation.
  const permutations = a => !a.length ? [[]] : a.flatMap((x, i) =>
    permutations(a.filter((_, j) => i !== j)).map(rest => [x, ...rest]));
  const ids = Object.keys(SHAPES);
  const first = permutations(ids.filter(id => id !== 'cabin'));
  const second = permutations(ids);
  const draws = first.flatMap(a => second.filter(b => b[0] !== a.at(-1)).map(b => ['cabin', ...a, ...b]));
  assert.equal(draws.length, 108);
  for (let n = 2; n <= 8; n++) {
    for (let r = 3; r <= 8; r++) {
      const shortest = Math.min(...draws.map(bag =>
        bag.slice(0, r).reduce((sum, id) => sum + SHAPES[id].height, 0)));
      for (const [mode, perPlayer] of [['identical', r], ['mixed', shortest]]) {
        const bounds = heightRange(n, r, mode);
        assert.deepEqual(bounds, {min: 2 * n, max: Math.min(32, Math.floor(n * perPlayer))});
        assert.ok(bounds.max >= bounds.min);
      }
    }
  }
  assert.deepEqual(heightRange(4, 4, 'identical'), {min: 8, max: 16});
  assert.throws(() => heightRange(9, 3, 'mixed'), RangeError);
  assert.throws(() => heightRange(2, 9, 'mixed'), RangeError);
  assert.throws(() => heightRange(2, 3, 'unknown'), RangeError);
});

test('a valid settled goal ends play, even on the last scheduled drop', () => {
  const turn = {kind: 'placement', settled: true, height: 10, limit: 10, lastTurn: false};
  assert.equal(matchEnd(turn), 'height');
  assert.equal(matchEnd({...turn, settled: false, lastTurn: true}), null);
  assert.equal(matchEnd({...turn, kind: 'miss'}), null);
  assert.equal(matchEnd({...turn, kind: 'collapse', lastTurn: true}), 'rounds');
  assert.equal(matchEnd({...turn, limit: null}), null);
  assert.equal(matchEnd({...turn, height: 10 - HEIGHT_TOLERANCE / 2}), 'height');
  assert.equal(matchEnd({...turn, height: 10 - 2 * HEIGHT_TOLERANCE}), null);
  assert.equal(matchEnd({...turn, lastTurn: true}), 'height');
  assert.equal(matchEnd({...turn, lastTurn: true, limit: null}), 'rounds');
});

test('averages include penalties, break exact ties by damage and allow shared wins', () => {
  const row = (id, points, attempts, knocked = 0, departed = false) => ({id, points, attempts, knocked, departed});
  const rows = [row('A', 180, 2), row('B', 240, 3), row('C', 90, 1),
    row('D', 180, 2, 1), row('E', 0, 0), row('F', 300, 3, 0, true), row('G', -50, 2)];
  const {ranked, waiting, departed} = standings(rows, 10);
  assert.deepEqual(ranked.map(r => [r.id, r.rank, r.value]), [
    ['A',1,90],['C',1,90],['D',3,90],['B',4,80],['G',5,-25],
  ]);
  assert.deepEqual(waiting, [rows[4]]);
  assert.deepEqual(departed, [rows[5]]);
  assert.equal(standings(rows, null).ranked[0].id, 'B');
  const closeScores = standings([row('H', 1, 8), row('I', 1, 7)], 10).ranked;
  assert.equal(closeScores[0].value.toFixed(1), closeScores[1].value.toFixed(1));
  assert.equal(closeScores[0].id, 'I');
  assert.equal(closeScores[1].rank, 2);
});
