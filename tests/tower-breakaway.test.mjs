import test from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import { createTowerWorld, TICK_HZ } from '../games/tower-drop/rapier-world.mjs';
import { accuracy, outcome, SHAPES } from '../games/tower-drop/rules.mjs';

await R.init();
assert.equal(R.version(), '0.21.0', 'Revalidate these fixtures after a dependency upgrade');

function simulate(run, variant = 'breakaway') {
  const tower = createTowerWorld(R, variant);
  try { return run(tower); } finally { tower.dispose(); }
}
function close(a, b, epsilon = 0.00001) {
  assert.ok(Math.abs(a - b) < epsilon, a + ' differs from ' + b);
}
function drop(tower, id, seconds, shape = 'cabin') {
  const target = tower.target();
  tower.release(id, shape, seconds);
  const start = tower.frame().at(-1);
  assert.equal(tower.fracture(), null);
  const frames = [];
  let event;
  for (let i = 0; i < 6 * TICK_HZ; i++) {
    const result = tower.step();
    frames.push(tower.frame().find(p => p.id === id));
    if (tower.fracture()) {
      event ??= tower.fracture();
      assert.deepEqual(tower.fracture(), event);
    }
    if (result) {
      if (event) assert.deepEqual(result.fracture, event);
      assert.equal(tower.fracture(), null);
      assert.equal(tower.step(), null);
      return { ...result, frames, target, start, ...outcome(result) };
    }
  }
  assert.fail('No result by the deadline');
}

test('Breakaway · repeated centered loads resist solver noise and keep their height', () => {
  simulate(tower => {
    for (let i = 0; i < 12; i++) {
      const r = drop(tower, i, i % 2 ? 3.465 : 1.065);
      assert.equal(r.points, 100);
      assert.equal(r.fracture, null);
      close(tower.target().width, 3, 0.0001);
      close(tower.target().y, i + 1, 0.01);
    }
  });
});

test('Breakaway · both directions cut precisely once and score before trimming', () => {
  for (const t of [1.2, 3.6]) simulate(tower => {
    const r = drop(tower, 1, t);
    const f = r.fracture, core = r.frames[f.tick - 1], c = Math.cos(f.angle);
    const left = Math.max(-1.5, f.x - c * f.beforeWidth / 2);
    const right = Math.min(1.5, f.x + c * f.beforeWidth / 2);
    assert.equal(f.tick, r.contact.tick);
    assert.equal(f.beforeWidth, 3);
    close(core.x, f.x + c * f.shift);
    close(core.y, f.y + Math.sin(f.angle) * f.shift);
    close(core.x, (left + right) / 2);
    close(core.width * c, right - left);
    close(core.width, f.keptWidth);
    assert.equal(r.points, accuracy(3, r.contact.offset));
    assert.notEqual(r.points, accuracy(3, core.x));
    assert.equal(r.lost, 0);
    const next = drop(tower, 2, 1.065, 'girder');
    close(next.start.width, next.target.width);
    assert.ok(next.start.width < f.beforeWidth);
    assert.equal(next.onTarget, true);
  });
});

test('Breakaway · clean misses and sub-30 cm crumbles preserve a supported floor', () => {
  simulate(tower => {
    const seed = drop(tower, 'base', 1.065);
    const miss = drop(tower, 'miss', 0);
    assert.equal(miss.contact, null);
    assert.equal(miss.fracture, null);
    const crumble = drop(tower, 'dust', 1.55);
    assert.equal(crumble.fracture.keptWidth, 0);
    assert.equal(crumble.fracture.tick, crumble.contact.tick);
    assert.equal(crumble.points, -25);
    assert.equal(crumble.lost, 0);
    assert.equal(tower.target().id, 'base');
    assert.equal(tower.frame().length, 1);
    close(tower.target().y, seed.height, 0.01);
  });
});

test('Breakaway · mixed silhouettes and the 30 cm stepped roof minimum', () => {
  simulate(tower => {
    const crate = drop(tower, 1, 1.12, 'crate');
    assert.equal(crate.start.width, 2);
    assert.equal(crate.fracture, null); // Off-center but fully supported.
    assert.equal(drop(tower, 2, 1.065, 'girder').onTarget, true);
    close(tower.target().width, 2);
  });
  simulate(tower => {
    const r = drop(tower, 1, 1.52, 'house');
    assert.ok(r.fracture.keptWidth > 0.30 && r.fracture.keptWidth < 0.45);
    close(tower.target().width, 0.30);
    close(tower.target().y, 1.25, 0.01);
  });
  simulate(tower => {
    // Eight players, one cabin round followed by one stepped-house round.
    for (let i = 0; i < 16; i++) {
      const shape = i < 8 ? 'cabin' : 'house';
      const r = drop(tower, i, i % 2 ? 3.465 : 1.065, shape);
      const ratio = SHAPES[shape].roof / SHAPES[shape].width;
      const width = Math.max(0.30, r.start.width * ratio);
      assert.equal(r.points, 100);
      assert.equal(r.fracture, null);
      close(tower.target().width, width, 0.001);
    }
    close(tower.target().width, 0.30, 0.001);
    close(tower.target().y, 18, 0.01);
  });
});

test('Breakaway · a side impact can dislodge two previously supported floors', () => {
  simulate(tower => {
    drop(tower, 0, 1.53);
    drop(tower, 1, 1.065);
    const r = drop(tower, 2, 1.005);
    assert.equal(r.fracture, null);
    assert.deepEqual(r.removed, [0, 1]);
    assert.equal(r.points, -75);
    assert.equal(tower.target().id, null);
  });
});

test('Breakaway · compare actual post-contact slide and rocking on 35 matched drops', t => {
  function measure(variant) {
    let shift = 0, rock = 0;
    for (let n = 90; n <= 124; n++) {
      simulate(tower => {
        for (let i = 0; i < 3; i++) drop(tower, i, 1.065);
        const r = drop(tower, 3, n / 100);
        assert.equal(r.onTarget, true);
        const poses = r.frames.slice(r.contact.tick - 1);
        shift += Math.abs(poses.at(-1).x - poses[0].x);
        rock += Math.max(...poses.map(p => Math.abs(p.angle - poses[0].angle)));
      }, variant);
    }
    const mm = shift * 1000 / 35, degrees = rock * (180 / Math.PI) / 35;
    t.diagnostic(variant + ' mean net slide ' + mm.toFixed(1) + ' mm, mean peak rock ' + degrees.toFixed(3) + '°');
    return { mm, degrees };
  }
  const classic = measure('classic'), cut = measure('breakaway');
  assert.ok(cut.mm > 0 && cut.mm < classic.mm);
  assert.ok(cut.degrees > 0 && cut.degrees < classic.degrees);
});
