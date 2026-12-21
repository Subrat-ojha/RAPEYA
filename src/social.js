import { makeRoutine } from './routines.js';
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
const width = 81,
  center = 3280,
  step = 0.55;
const queue = new Int16Array(width * width),
  from = new Int16Array(width * width);
const offsets = [1, -1, width, -width];
function detour(a, canWalk) {
  const { pos, path } = a;
  const X = (i) => pos.x + ((i % width) - 40) * step;
  const Z = (i) => pos.z + (Math.floor(i / width) - 40) * step;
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
    job: p.job,
    name: p.g.name,
    personality: ['quiet', 'outgoing', 'curious'][id % 3],
    routine: p.routine,
    stalls: 0,
    action: p.bank ? 'fish' : 'idle',
    seated: p.bank ? 1 : 0,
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
    a.progressAt = now;
    a.remaining = distance(a.pos, a);
    a.stalls = 0;
  }
  function pursue(a, place, action, seconds) {
    if (place && distance(a.pos, place) > 0.55) return walk(a, place.x, place.z, 9);
    begin(a, action, seconds, null, place?.face);
  }
  function decide(a, player, sim) {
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
    if (sim) {
      const stop = a.stop;
      const urgent = stop.action === 'sleep' || sim.rain > 0 || a.p.routine || sim.hour >= 20;
      let place = stop.place, action = stop.action;
      a.goal = stop.goal;
      a.carry = stop.carry;
      if (!urgent && a.catch && sim.shopOpen) {
        place = a.market;
        action = 'sell';
        a.goal = 'Selling fish';
      } else if (!urgent && (a.intent || a.plan)) {
        place = a.intent || a.plan;
        action = place.action;
        a.carry = null;
        a.goal = place.goal || (action === 'eat' ? 'Tea stall' : action);
        if (distance(a.pos, place) < 0.45) a.intent = null;
      }
      if (distance(a.pos, place) > (action === 'fish' || a.p.routine ? 0.15 : 0.44))
        return walk(a, place.x, place.z, 180);
      if (!urgent && player.y < 2 && now > a.greeting && distance(a.pos, player) < 2)
        return react(a, 'wave', 2, player);
      if (!urgent && (action === 'eat' || action === 'watch') && a.sociable > random()) {
        const other = locals.find(b => b !== a && b.action === action && distance(a.pos, b.pos) < 1.7);
        if (other) return pair(a, other, 'chat');
      }
      return begin(a, action, action === 'sell' ? 3 : 6 + random() * 5, null, place.face);
    }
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
    if (a.p.bank) a.seated = clamp(a.seated + (action === 'fish' ? dt : -dt) * 1.8);
    if (action === 'fish' || action === 'sleep' || a.seated > 0) {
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
      if (b === a || b?.action === 'sleep' || (!b && player.y >= 2)) continue;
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
    if (walking) {
      const remaining = distance(pos, a);
      if (remaining < a.remaining - 0.25) {
        a.remaining = remaining;
        a.progressAt = now;
        a.stalls = 0;
      } else if (now - a.progressAt > 3 && now >= nextSearch) {
        a.progressAt = now;
        nextSearch = now + 0.06;
        if (++a.stalls >= 3) {
          a.intent = null;
          a.goal = 'Taking a break';
          const fallback = a.home && distance(pos, a.home) > 1 ? a.home : a.shelter;
          if (fallback && distance(a, fallback) > 1 && canWalk(fallback.x, fallback.z))
            return walk(a, fallback.x, fallback.z, 12);
          return begin(a, 'rest', 5);
        }
        detour(a, (x,z) => canWalk(x,z) && !locals.some(b => b !== a && b.action !== 'sleep' &&
          (b.pos.x-x)**2 + (b.pos.z-z)**2 < 0.34));
      }
    }
    if (!dx && !dz) {
      a.speed = 0;
      return;
    }
    const scale = dt / Math.max(1, Math.hypot(dx, dz) / 2);
    const x = pos.x + dx * scale,
      z = pos.z + dz * scale;
    // Even avoidance, retreat and crowd pressure must respect the NPC footprint mask.
    if (canWalk(x, z)) {
      const travelled = Math.hypot(x - pos.x, z - pos.z);
      a.travel += travelled;
      a.speed = travelled / dt;
      pos.x = x;
      pos.z = z;
    } else {
      a.speed = 0;
      if (walking && now >= nextSearch && now >= a.rerouteAt) {
        // Stagger grid searches when several people crowd the same doorway.
        nextSearch = now + 0.06;
        a.rerouteAt = now + 0.8;
        detour(a, canWalk);
        if (!path.length) a.rerouteAt = now + 2;
      }
    }
  }
  function update(dt, day, player) {
    const sim = typeof day === 'object' ? day : null;
    if (sim) community.rain = sim.rain;
    for (const a of locals) {
      a.travel = 0;
      if (!sim) continue;
      a.routine ??= makeRoutine(a, canWalk);
      const stop = a.routine(sim);
      if (stop !== a.stop || a.plan !== a.lastPlan || sim.jumped) {
        a.lastPlan = a.plan;
        if (sim.jumped && stop.action === 'sleep') {
          a.pos.x = stop.place.x;
          a.pos.z = stop.place.z;
          a.seated = 0;
        }
        if (a.partner?.partner === a) begin(a.partner, 'idle', 0);
        a.stop = stop;
        a.intent = null;
        begin(a, 'idle', 0);
      }
    }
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
        if (now >= a.until) decide(a, player, sim);
        a.umbrella = community.rain > 0 && a.action === 'walk';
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
