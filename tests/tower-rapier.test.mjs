import test from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import { createTowerWorld, TICK_HZ } from '../games/tower-drop/rapier-world.mjs';
import { SHAPES, PAD_WIDTH, SWING, outcome, matchEnd } from '../games/tower-drop/rules.mjs';

await R.init();
assert.equal(R.version(), '0.21.0', 'Revalidate the adapter and fixtures on a dependency upgrade');

function usingTower(run) {
  const tower = createTowerWorld(R);
  try { run(tower); } finally { tower.dispose(); }
}

function drop(tower, id, seconds, shape = 'cabin') {
  const target = tower.target();
  tower.release(id, shape, seconds);
  for (let tick = 1; tick <= 6 * TICK_HZ; tick++) {
    const result = tower.step();
    if (!result) continue;
    assert.equal(result.ticks, tick);
    assert.equal(result.targetId, target.id);
    assert.equal(result.height, tower.target().y);
    assert.equal(tower.step(), null, 'A result must only fire once');
    return result;
  }
  assert.fail('Unresolved drop beyond six seconds');
}

test('All 16 ordered roof/load pairs and four pad loads from each side', () => {
  for (const lower of Object.keys(SHAPES)) {
    for (const seconds of [1.065, 3.465]) {
      for (const upper of Object.keys(SHAPES)) {
        usingTower(tower => {
          const a = drop(tower, 'old', seconds, lower);
          const b = drop(tower, 'new', seconds, upper);
          assert.equal(a.contact.width, PAD_WIDTH);
          assert.equal(outcome(a).points, 100);
          assert.equal(outcome(b).points, 100, lower + ' supports ' + upper);
          assert.ok(Math.abs(b.contact.width - SHAPES[lower].roof) < 0.001);
          assert.deepEqual(tower.frame().map(row => row.shape), [lower, upper]);
        });
      }
    }
  }
});

test('A miss cannot create a new support or reroll an old turn', () => {
  usingTower(tower => {
    assert.throws(() => tower.release('bad', 'cabin', SWING.aimSeconds + 0.01));
    tower.release('one', 'cabin', 1.065);
    assert.throws(() => tower.release('two', 'crate', 0.2));
    let result;
    for (let i = 0; i < 360 && !result; i++) result = tower.step();
    assert.ok(result?.onTarget);
    assert.throws(() => tower.release('one', 'cabin', 0));
    const miss = drop(tower, 'two', 0, 'girder');
    assert.equal(miss.contact, null);
    assert.equal(outcome(miss).points, -25);
    const slip = drop(tower, 'three', 1.4);
    assert.ok(slip.contact);
    assert.equal(outcome(slip).points, -25);
    assert.equal(tower.target().id, 'one');
    assert.equal(tower.frame().length, 1);
    tower.dispose();
    assert.throws(() => tower.release('four', 'cabin', 0.5));
  });
});

test('A partial collapse keeps its supported base', () => {
  usingTower(tower => {
    drop(tower, 0, 1.065);
    drop(tower, 1, 1.21);
    const result = drop(tower, 2, 1.26);
    assert.deepEqual(result.removed, [1]);
    assert.equal(outcome(result).points, -50);
    assert.equal(tower.target().id, 0);
    assert.deepEqual(tower.frame().map(row => row.id), [0]);
  });
});

test('Full collapse removes both old IDs and reopens the pad', () => {
  usingTower(tower => {
    drop(tower, 0, 1.2);
    drop(tower, 1, 1.2);
    const result = drop(tower, 2, 1.2);
    assert.deepEqual(result.removed, [0, 1]);
    assert.equal(outcome(result).points, -75);
    assert.equal(tower.target().id, null);
    assert.equal(result.height, 0);
    assert.deepEqual(tower.frame(), []);
    assert.equal(outcome(drop(tower, 3, 1.065)).points, 100);
  });
});

test('A 64-cabin stack survives a full idle aiming window', () => {
  usingTower(tower => {
    for (let n = 1; n <= 64; n++) {
      const result = drop(tower, n, n % 2 === 1 ? 1.065 : 3.465);
      assert.equal(result.onTarget, true, 'Cabin ' + n);
      if (n === 32) assert.equal(matchEnd({
        settled: true, kind: outcome(result).kind, height: result.height,
        limit: 32, lastTurn: false,
      }), 'height');
    }
    const before = tower.frame();
    assert.equal(before.length, 64);
    for (let t = 0; t < TICK_HZ * SWING.aimSeconds; t++) assert.equal(tower.step(), null);
    assert.deepEqual(tower.frame(), before);
  });
});
