const clamp = (v) => Math.max(0, Math.min(1, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const destinations = [
  [-19, 7],
  [-10, 7.8],
  [0, 6.8],
  [4, 8],
  [12, 7],
  [16, 11],
  [28, 9],
];

// Search only when a step is blocked. A small local grid is enough to round a
// building; long trips on clear lanes don't create or scan any grid at all.
const width = 21,
  center = 220,
  step = 0.65;
const queue = new Int16Array(width * width),
  from = new Int16Array(width * width);
const offsets = [1, -1, width, -width];
function detour(a, canWalk) {
  const { pos, path } = a;
  const X = (i) => pos.x + ((i % width) - 10) * step;
  const Z = (i) => pos.z + (Math.floor(i / width) - 10) * step;
  path.length = 0;
  from.fill(-1);
  from[center] = center;
  queue[0] = center;
  let best = center,
    score = distance(pos, a),
    end = 1;
  for (let n = 0; n < end && score > step; n++) {
    const i = queue[n];
    for (const offset of offsets) {
      const j = i + offset;
      if (from[j] !== -1 || Math.abs((j % width) - (i % width)) > 1) continue;
      from[j] = i;
      const x = X(j),
        z = Z(j);
      if (!canWalk(x, z)) continue;
      queue[end++] = j;
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < score) {
        score = d;
        best = j;
      }
    }
  }
  for (let i = best; i !== center; i = from[i]) path.push(X(i), Z(i));
}

export function createCommunity(people, canWalk, random = Math.random) {
  let now = 0,
    nextSearch = 0;
  const locals = people.map((p, id) => ({
    p,
    id,
    pos: p.g.position,
    action: p.bank ? 'fish' : 'idle',
    partner: null,
    until: p.bank ? 4 + (id % 2) * 5 + random() * 3 : random() * 1.6,
    nextCast: 0,
    catch: 0,
    sales: 0,
    intent: null,
    energy: 0.55 + random() * 0.45,
    hunger: random() * 0.55,
    temper: random(),
    sociable: random(),
    stress: random() * 0.65,
    happiness: 0.55,
    affinity: new Map(),
    cooldown: 0,
    greeting: 0,
    x: p.g.position.x,
    z: p.g.position.z,
    speed: 0,
    pace: 0.93 + random() * 0.32,
    heading: p.g.rotation.y,
    path: [],
    plan: null,
    rerouteAt: 0,
  }));
  const community = { locals, update, react, suggest, revision: 0, rain: 0 };
  function suggest(a, choice, player) {
    const place = choice === 'tea' ? a.meal : choice === 'shelter' ? a.shelter : null;
    if (place) {
      a.intent = { ...place, action: choice === 'tea' ? 'eat' : 'rest', until: now + 45 };
      react(a, 'wave', 1, player);
    } else if (['dance', 'wave', 'chat', 'rest'].includes(choice)) {
      a.intent = null;
      react(a, choice, 5, player);
    }
  }
  function begin(a, action, seconds, partner = null, face = null) {
    a.action = action;
    a.partner = partner;
    a.face = face;
    a.path.length = 0;
    a.until = now + seconds;
    if (action === 'dance') a.stress *= 0.6;
  }
  function react(a, action, seconds, face) {
    if (a.partner?.partner === a) begin(a.partner, 'idle', 0.5);
    a.greeting = now + 16;
    begin(a, action, seconds, null, face);
  }
  function pair(a, b, action) {
    const duration = (action === 'fight' ? 2.4 : 4) + random() * 2;
    begin(a, action, duration, b);
    begin(b, action, duration, a);
    const bond = a.affinity.get(b) || 0;
    const result = Math.max(-1, Math.min(1, bond + (action === 'fight' ? -0.55 : 0.28)));
    a.affinity.set(b, result);
    b.affinity.set(a, result);
    community.revision++;
    if (action === 'fight') {
      a.cooldown = b.cooldown = now + 22;
      a.stress = b.stress = 0;
      for (const witness of locals) {
        if (
          witness === a ||
          witness === b ||
          witness.action === 'fight' ||
          witness.action === 'chat' ||
          witness.plan
        )
          continue;
        if (distance(witness.pos, a.pos) < 5) {
          witness.stress = clamp(witness.stress + 0.18);
          begin(witness, witness.temper > 0.35 ? 'watch' : 'retreat', duration, a);
        }
      }
    } else {
      a.stress *= 0.5;
      b.stress *= 0.5;
    }
  }
  function walk(a, x, z, seconds) {
    a.x = x;
    a.z = z;
    begin(a, 'walk', seconds);
  }
  function pursue(a, place, action, seconds) {
    if (place && distance(a.pos, place) > 0.55) return walk(a, place.x, place.z, 9);
    begin(a, action, seconds, null, place?.face);
  }
  function decide(a, player) {
    if (a.action === 'fish') {
      a.nextCast = now + 25 + random() * 20;
      if (community.rain < 0.5 && random() < 0.68) a.catch++;
      else a.stress = clamp(a.stress + 0.18);
    } else if (a.action === 'sell') {
      a.sales += a.catch;
      a.catch = 0;
      a.happiness = clamp(a.happiness + 0.25);
    }
    if (a.intent && now >= a.intent.until) a.intent = null;
    if (player.y < 2 && distance(a.pos, player) < 2.6 && now > a.greeting) {
      a.greeting = now + 18;
      return begin(a, 'wave', 2, null, player);
    }
    if (a.energy < 0.18) return begin(a, 'rest', 5 + random() * 3);
    if (community.rain > 0.5 && a.shelter)
      return pursue(a, a.shelter, a.hunger > 0.65 ? 'eat' : 'rest', 4);
    if (a.hunger > 0.76) return pursue(a, a.meal, 'eat', 5);
    if (a.intent) {
      const goal = a.intent;
      if (distance(a.pos, goal) <= 0.55) a.intent = null;
      return pursue(a, goal, goal.action, 5);
    }
    if (a.catch) return pursue(a, a.market, 'sell', 3);
    if (a.plan && random() < 0.72) return pursue(a, a.plan, a.plan.action, 5);
    if (a.p.bank && community.rain < 0.5) {
      if (a.action === 'fish') {
        // An empty net sends them looking for company instead of casting forever.
        const other = locals.find((b) => b !== a && b.p.bank);
        return walk(a, other ? other.pos.x : 4, 8 + random() * 2, 6);
      }
      if (now >= a.nextCast && a.stress < 0.8) {
        if (distance(a.pos, a.p.bank) > 0.23) return walk(a, a.p.bank.x, a.p.bank.z, 10);
        return begin(a, 'fish', 6 + random() * 10, null, a.p.bank.face);
      }
    }
    let neighbor,
      dancer,
      friend,
      closest = 1.65;
    for (const b of locals) {
      if (a === b) continue;
      const d = distance(a.pos, b.pos);
      if (b.action === 'dance' && d < 4) dancer = b;
      if (d > 2 && d < 9 && (a.affinity.get(b) || 0) > 0.45) friend = b;
      if (!b.plan && d < closest && (b.action === 'walk' || b.action === 'idle')) {
        closest = d;
        neighbor = b;
      }
    }
    const bond = a.affinity.get(neighbor) || 0;
    const quarrel =
      neighbor && now > a.cooldown && now > neighbor.cooldown
        ? Math.max(0, (a.stress + neighbor.stress + a.temper - bond - 0.9) * 0.7)
        : 0;
    const chat = neighbor ? Math.max(0.1, 0.3 + a.sociable + bond) : 0;
    const dance = a.energy * (0.2 + a.happiness * 0.3 + (dancer ? 1.6 : 0));
    let choice = random() * (quarrel + chat + dance + 1.1);
    if ((choice -= quarrel) < 0) return pair(a, neighbor, 'fight');
    if ((choice -= chat) < 0) return pair(a, neighbor, 'chat');
    if ((choice -= dance) < 0) return begin(a, 'dance', 4 + random() * 5, dancer);
    if (choice < 0.18) return begin(a, 'idle', 1 + random() * 2);
    if (friend && choice < 0.65) {
      const d = distance(a.pos, friend.pos);
      return walk(
        a,
        friend.pos.x + (a.pos.x - friend.pos.x) / d,
        friend.pos.z + (a.pos.z - friend.pos.z) / d,
        7,
      );
    }
    const places = a.p.route || destinations;
    const [x, z] = places[Math.floor(random() * places.length)];
    walk(a, x + random() * 3 - 1.5, z + random() * 1.6 - 0.8, 3 + random() * 5);
  }
  function move(a, dt, player) {
    const { pos, action, partner, path } = a;
    if (action === 'fish') {
      a.speed = a.heading = 0;
      return;
    }
    const walking = action === 'walk',
      fighting = action === 'fight';
    const target = a.face || partner?.pos || a;
    let dx = (path.length ? path.at(-2) : target.x) - pos.x,
      dz = (path.length ? path.at(-1) : target.z) - pos.z;
    const d = Math.hypot(dx, dz);
    const speed = walking
      ? Math.min(a.pace * (community.rain > 0.5 ? 1.6 : 1), d / dt)
      : fighting
        ? Math.max(-0.8, Math.min(1.6, (d - 0.85) * 4))
        : action === 'retreat' && d < 4
          ? -0.9
          : 0;
    if (walking && d < 0.14) {
      if (path.length) path.length -= 2;
      else a.until = now;
    }
    if ((speed || partner || a.face) && d > 0.01) a.heading = Math.atan2(dx, dz);
    dx = Math.sin(a.heading) * speed;
    dz = Math.cos(a.heading) * speed;
    let crowded = false;
    for (let i = 0; i <= locals.length; i++) {
      const b = locals[i];
      if (b === a || (!b && player.y >= 2)) continue;
      const other = b ? b.pos : player;
      let x = pos.x - other.x;
      const z = pos.z - other.z;
      if (x === 0 && z === 0) x = i > a.id ? -0.01 : 0.01;
      const r2 = x * x + z * z;
      if (r2 > 1.45) continue;
      if (b !== partner && r2 < 1) crowded = true;
      const r = Math.sqrt(r2),
        push = (Math.max(0, 0.78 - r) * 4) / r;
      const sidestep = walking && x * dx + z * dz < 0 ? ((1.21 - r) * 1.6) / r : 0;
      dx += x * push - z * sidestep;
      dz += z * push + x * sidestep;
    }
    a.stress = clamp(a.stress + dt * (crowded ? 0.22 : -0.018));
    if (!dx && !dz) {
      a.speed = 0;
      return;
    }
    const scale = dt / Math.max(1, Math.hypot(dx, dz) / 2);
    const x = pos.x + dx * scale,
      z = pos.z + dz * scale;
    // Even avoidance, retreat and crowd pressure must respect the NPC footprint mask.
    if (canWalk(x, z)) {
      a.speed = Math.min(1, Math.hypot(x - pos.x, z - pos.z) / dt);
      pos.x = x;
      pos.z = z;
    } else {
      a.speed = 0;
      if (walking && now >= nextSearch && now >= a.rerouteAt) {
        // Stagger grid searches when several people crowd the same doorway.
        nextSearch = now + 0.06;
        a.rerouteAt = now + 0.8;
        detour(a, canWalk);
        if (!path.length) begin(a, 'idle', 1);
      }
    }
  }
  function update(dt, day, player) {
    // Bounded steps keep pedestrians from tunnelling through walls on slow frames.
    while (dt > 0) {
      const delta = Math.min(0.08, dt);
      now += delta;
      dt -= delta;
      for (const a of locals) {
        if (
          a.action === 'fish' &&
          (community.rain > 0.5 || (player.y < 2 && distance(a.pos, player) < 1.8 && now > a.greeting))
        ) {
          a.nextCast = now + 12;
          if (community.rain > 0.5) pursue(a, a.shelter, 'rest', 4);
          else react(a, 'wave', 2, player);
        }
        if (now >= a.until) decide(a, player);
        const action = a.action;
        const exertion = action === 'dance' || action === 'fight';
        a.energy = clamp(
          a.energy +
            delta * (action === 'rest' ? 0.13 : exertion ? -0.049 : action === 'walk' ? -0.012 : 0.018),
        );
        a.hunger = clamp(a.hunger + delta * (action === 'eat' ? -0.21 : exertion ? 0.016 : 0.008));
        a.happiness = clamp(
          a.happiness +
            delta *
              (action === 'fight'
                ? -0.13
                : action === 'chat' || action === 'dance'
                  ? 0.05
                  : -a.hunger * 0.006),
        );
        move(a, delta, player);
      }
    }
  }
  return community;
}
