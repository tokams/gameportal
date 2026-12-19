// One server-side world per match. Inject the initialized @dimforge/rapier3d-compat module.
import { SHAPES, SWING, PAD_WIDTH, swing, roofAt, loadWidth, tierWidth, MIN_CORE, TICK_HZ } from './rules.mjs';

export {TICK_HZ};
const QUIET_TICKS = TICK_HZ / 2;
const MAX_TICKS = TICK_HZ * 6;
const HALF_DEPTH = 0.25;
const SLOP = 0.006; // metres
const PAD = Object.freeze({ id: null, x: 0, y: 0, width: PAD_WIDTH });
const TRIM_NOISE = 0.02;

function pose({ id, shape, body, width }) {
  const { x, y } = body.translation();
  const q = body.rotation();
  const row = { id, shape, x, y, angle: Math.atan2(2 * q.w * q.z, 1 - 2 * q.z * q.z) };
  return width === undefined ? row : { ...row, width };
}

function roof(block) {
  if (block.id === null) return PAD;
  const { id, shape, x, y, angle, width } = pose(block);
  const top = roofAt(shape, x, y, angle);
  if (width !== undefined) {
    const spec = SHAPES[shape];
    top.width = tierWidth(width, spec.width, spec.roof) * Math.abs(Math.cos(angle));
  }
  return { id, ...top };
}

function quiet({ body }) {
  const v = body.linvel();
  return Math.hypot(v.x, v.y) < 0.04 && Math.abs(body.angvel().z) < 0.04;
}

// Check the actual roof collider and the actual base collider. A stepped
// house's lower shoulder can deflect a load but cannot earn a placement.
function supports(lower, upper) {
  if (!lower || lower === upper) return false;
  const top = roof(lower);
  const base = pose(upper);
  if (base.y < top.y - 0.5 || base.y > top.y + 0.5) return false;
  const half = (base.width ?? SHAPES[base.shape].width) * Math.cos(base.angle) / 2;
  const overlap = Math.min(top.x + top.width / 2, base.x + half)
    - Math.max(top.x - top.width / 2, base.x - half);
  if (overlap < (base.width === undefined ? 0.01 : 0.0001)) return false;

  // Query current geometry, including on sleeping bodies. A broad-phase
  // pair by itself may be just a predicted collision with a positive gap.
  const hit = lower.top.contactCollider(upper.base, SLOP);
  if (!hit || hit.normal1.y < 0.8) return false;
  const bottomUp = Math.cos(base.angle);
  const roofAngle = lower.id === null ? 0 : pose(lower).angle;
  const aligned = a => -Math.sin(a) * hit.normal1.x + Math.cos(a) * hit.normal1.y;
  return bottomUp > 0.8 && Math.cos(roofAngle) > 0.8 &&
    aligned(base.angle) > 0.9 && aligned(roofAngle) > 0.9;
}

export function createTowerWorld(R, variant = 'classic') {
  if (variant !== 'classic' && variant !== 'breakaway') throw new RangeError('Invalid variant');
  const breakaway = variant === 'breakaway';
  const world = new R.World({ x: 0, y: SWING.gravity, z: 0 });
  world.timestep = 1 / TICK_HZ;
  // The stack can reach 64 bodies. Keep accumulated compression small
  // and predict fast impacts across approximately one 60 Hz tick.
  world.numSolverIterations = 16;
  world.numInternalPgsIterations = 3;
  world.integrationParameters.contact_natural_frequency = 240;
  world.integrationParameters.normalizedAllowedLinearError = 0.00003;
  world.integrationParameters.normalizedPredictionDistance = 0.12;
  const box = (w, h) => R.ColliderDesc.cuboid(w / 2, h / 2, HALF_DEPTH)
    .setFriction(breakaway ? 0.96 : 0.8).setRestitution(0.03);
  const foundation = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.125, 0));
  const pad = { id: null, top: world.createCollider(box(PAD_WIDTH, 0.25), foundation) };
  const blocks = new Map();
  const used = new Set();
  let target = pad;
  let turn = null;
  let disposed = false;

  function makeLoad(id, shape, width, x, y, vx, vy = 0, angle = 0, spin = 0) {
    const desc = R.RigidBodyDesc.dynamic().enabledRotations(false, false, true)
      .setTranslation(x, y, 0).setLinvel(vx, vy, 0).setCcdEnabled(true);
    if (angle) desc.setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) });
    if (spin) desc.setAngvel({ x: 0, y: 0, z: spin });
    const body = world.createRigidBody(desc);
    const spec = SHAPES[shape];
    const colliders = spec.parts.map(part => world.createCollider(
      box(tierWidth(width ?? spec.width, spec.width, part.width), part.height).setTranslation(0, part.centerY, 0), body));
    return { id, shape, width, body, base: colliders[0], top: colliders.at(-1), still: 0 };
  }

  function release(id, shape, elapsedSeconds) {
    if (disposed || turn) throw new Error('World unavailable or drop in progress');
    if (!(Number.isSafeInteger(id) || (typeof id === 'string' && id)) || used.has(id))
      throw new RangeError('Expected a fresh block ID');
    if (!Object.hasOwn(SHAPES, shape) || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0 || elapsedSeconds > SWING.aimSeconds)
      throw new RangeError('Invalid shape or aim time');
    const { offset, bottom, vx } = swing(elapsedSeconds);
    const mark = roof(target);
    const width = breakaway ? loadWidth(shape, mark.width, true) : undefined;
    const load = makeLoad(id, shape, width, mark.x + offset, mark.y + bottom, vx);
    turn = { load, mark, before: [...blocks.keys()], ticks: 0, contact: null };
    used.add(id);
    blocks.set(id, load);
  }

  function remove(block) {
    blocks.delete(block.id);
    world.removeRigidBody(block.body);
  }

  // Intersect the load's original bottom edge with the marked roof in world
  // X, then express the cut in local metres so art and colliders agree.
  function fractureCore(load, impact) {
    const { id, shape, x, y, angle, width: beforeWidth } = pose(load);
    const c = Math.cos(angle), s = Math.sin(angle);
    const left = Math.max(-beforeWidth / 2, (impact.x - impact.width / 2 - x) / c);
    const right = Math.min(beforeWidth / 2, (impact.x + impact.width / 2 - x) / c);
    const overlap = right - left;
    const { width, offset, tick } = turn.contact;
    const v = load.body.linvel();
    const trim = beforeWidth - overlap;
    if (trim <= 1e-6 || (trim <= TRIM_NOISE && Math.abs(offset) <= 0.03 * width) ||
        (beforeWidth <= MIN_CORE + 1e-6 && trim <= 0.01)) {
      // Reduce residual impact spin in proportion to a very narrow footprint.
      load.body.setLinvel({ x: v.x * Math.min(0.65, beforeWidth * 0.8), y: v.y, z: 0 }, true);
      load.body.setAngvel({ x: 0, y: 0, z: load.body.angvel().z * Math.min(1, beforeWidth) }, true);
    } else {
      const keptWidth = overlap >= MIN_CORE ? overlap : 0;
      const shift = keptWidth ? (left + right) / 2 : 0;
      turn.fracture = Object.freeze({ id, shape, tick, x, y, angle, beforeWidth, keptWidth, shift });
      if (!keptWidth) { remove(load); return; }
      const spin = Math.max(-1.2, Math.min(1.2, load.body.angvel().z * Math.min(0.75, keptWidth)));
      world.removeRigidBody(load.body);
      Object.assign(load, makeLoad(id, shape, keptWidth, x + shift * c, y + shift * s,
        v.x * Math.min(0.65, keptWidth * 0.8), v.y, angle, spin));
    }
    load.body.setLinearDamping(1.8);
    load.body.setAngularDamping(3.4);
  }

  function resolve() {
    const { before, load, contact, ticks, mark } = turn;
    // Reconstruct old paths starting at the pad. The incoming block is
    // deliberately absent, so it cannot prop up an otherwise fallen storey.
    const candidates = [...blocks.values()].filter(b => b !== load && b.still >= QUIET_TICKS);
    candidates.sort((a, b) => roof(a).y - roof(b).y);
    const standing = new Set([pad]);
    for (const b of candidates) {
      for (const support of standing) {
        if (supports(support, b)) { standing.add(b); break; }
      }
    }
    const removed = before.filter(id => !standing.has(blocks.get(id)));
    const onTarget = removed.length === 0 && blocks.has(load.id) && contact !== null &&
      load.still >= QUIET_TICKS && standing.has(target) && supports(target, load);
    if (onTarget) standing.add(load);
    for (const b of blocks.values()) if (!standing.has(b)) remove(b);

    // Iteration is in placement order. Later placements win exact height ties.
    target = pad;
    for (const b of blocks.values()) {
      if (roof(b).y >= roof(target).y) target = b;
      b.still = 0;
    }
    const result = { lost: removed.length, removed, onTarget, contact, ticks,
      targetId: mark.id, height: roof(target).y };
    if (breakaway) result.fracture = turn.fracture ?? null;
    turn = null;
    return result;
  }

  function step() {
    if (!turn) return null; // World stays still during aiming and result cards.
    const { load, mark } = turn;
    const liveTarget = mark.id === null ? pad : blocks.get(mark.id);
    const priorRoof = !turn.contact && liveTarget && roof(liveTarget);
    world.step();
    // Rapier 0.21.0 loses tangential friction when both Z translation and
    // X/Y rotation are hard-locked. Project Z after solving instead. With
    // symmetric geometry and planar initial velocity this is usually a no-op.
    for (const { body } of blocks.values()) {
      const p = body.translation(), v = body.linvel();
      if (p.z !== 0) body.setTranslation({ x: p.x, y: p.y, z: 0 }, false);
      if (v.z !== 0) body.setLinvel({ x: v.x, y: v.y, z: 0 }, false);
    }
    turn.ticks++;
    if (priorRoof && blocks.has(load.id) && supports(liveTarget, load)) {
      const impact = roof(liveTarget);
      // Damping starts on contact. The swing and free fall remain ballistic.
      turn.contact = {
        width: priorRoof.width, offset: load.body.worldCom().x - impact.x,
        x: impact.x, y: impact.y, tick: turn.ticks,
      };
      if (breakaway) fractureCore(load, impact);
      else {
        load.body.setLinearDamping(1);
        load.body.setAngularDamping(2);
      }
    }
    let settled = true;
    for (const b of blocks.values()) {
      if (b.body.worldCom().y < -4 && b.body.linvel().y < 0) {
        remove(b);
        continue;
      }
      b.still = quiet(b) ? b.still + 1 : 0;
      settled &&= b.still >= QUIET_TICKS;
    }
    return settled || turn.ticks >= MAX_TICKS ? resolve() : null;
  }

  return {
    release, step,
    contact: () => turn?.contact ?? null,
    fracture: () => turn?.fracture ?? null,
    frame: () => Array.from(blocks.values(), pose),
    target: () => turn ? { ...turn.mark } : { ...roof(target) },
    dispose() {
      if (disposed) return;
      disposed = true;
      turn = null;
      blocks.clear();
      used.clear();
      target = pad;
      world.free();
    },
  };
}
