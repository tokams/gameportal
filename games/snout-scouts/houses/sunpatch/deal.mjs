// The server shuffles private lists independently of the stable pane order.

function makeShuffle(seed) {
  // Mulberry32 plus Fisher–Yates for repeatable playtests, including seed 0.
  function next() {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return values => {
    const a = [...values];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
}

// Always build the entire deck, including scenery for unused seats.
export function deal(house,seed){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid hunt seed');
  const { slots, items } = house;
  const catalog = new Set(items.map(item => item.id));
  const rooms = new Set(slots.map(s => s.room));
  if (slots.length !== 24 || rooms.size !== 6 ||
      new Set(slots.map(s => s.id)).size !== 24 ||
      new Set(slots.map(s => s.item)).size !== 24 ||
      slots.some(s => !catalog.has(s.item)) ||
      [...rooms].some(r => slots.filter(s => s.room === r).length !== 4))
    throw new Error('Expected six rooms, four unique slots per room and 24 distinct catalog items');

  const shuffle = makeShuffle(seed);
  const ring = shuffle(rooms);
  const offsets = shuffle(ring.keys());
  const queues = Array.from({ length: 8 }, () => []);

  for (const tier of [1, 2, 3]) {
    const pool = shuffle(slots.filter(s => s.tier === tier));
    const primary = new Map();
    const extra = [];
    for (const slot of pool) {
      if (primary.has(slot.room)) extra.push(slot);
      else primary.set(slot.room, slot);
    }
    if (pool.length !== 8 || primary.size !== 6 || extra[0].room === extra[1].room)
      throw new Error(`Tier ${tier} needs six rooms and one extra slot in each of two rooms`);

    // Distinct rotations give seats 1–6 a new room each tier. Each room
    // has exactly one extra slot across all tiers, so 7–8 never repeat either.
    const offset = offsets[tier - 1];
    const order = ring.map((_, i) => primary.get(ring[(i + offset) % 6])).concat(extra);
    const ids = order.map(s => s.item);
    const bindings = shuffle(ids);
    queues.forEach((q, i) => {
      const s = order[i];
      q.push({ tier, room: s.room, slotId: s.id, itemId: bindings[i] });
    });
  }
  return shuffle(queues);
}
