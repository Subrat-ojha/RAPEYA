// Doorsteps face the village lanes. Members of a household use separate places.
const homes = [
  [-21, 5.2], [-17, 33.3], [-19.5, 5.2], [-10, -10.2], [-18.3, 5.2],
  [-16, 33.3], [-17, -3.8], [-11.3, -10.2], [41.6, 15.4], [41.6, 14],
];
const school = { x: -18.7, z: 50.5 },
  fire = { x: -10.5, z: 5.2 },
  wicket = { x: -6.5, z: 13 },
  temple = { x: 47, z: 29 },
  counter = { x: 0, z: 2 };

export function makeRoutine(a, canWalk) {
  const { id, job, p } = a;
  const child = job === 'student',
    teaching = job === 'teacher',
    farmer = job === 'farmer';
  // A distant household uses its own stretch of lane, not a cross-map commute.
  function place(x, z, face, fraction, side) {
    if (!p.route) return { x, z, face };
    const [[ax, az], [bx, bz]] = p.route;
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    const u = fraction + (p.slot - 1) * Math.min(0.12, 1.1 / length);
    const center = { x: ax + dx * u, z: az + dz * u };
    for (let d = side; Math.abs(d) > 0.1; d *= 0.5) {
      const x = center.x - dz * d / length, z = center.z + dx * d / length;
      if (canWalk(x, z)) return { x, z, face: center };
    }
    return center;
  }
  const seat = (id % 5) - 2;
  a.home ??= place(...homes[id % homes.length], null, 0.16, 2.45);
  a.meal ??= place(-8 + seat, 7, fire, 0.56, -1.9);
  a.market ??= place(seat * 1.18, 5.2 + Math.floor(id / 5), counter, 0.7, 1.85);
  a.shelter ??= p.route ? a.home : a.market;
  const classroom = place(-18.7 + seat * 1.1, teaching ? 45 : 44.2,
    teaching ? { x: -18.7, z: 43 } : school, 0.85, -2.1);
  const stop = (goal, place, action, carry = null) => ({ goal, place, action, carry });
  const sleep = stop('Asleep', a.home, 'sleep'),
    dinner = stop('Dinner at home', a.home, 'eat'),
    lunch = stop('Lunch', child || teaching ? classroom : a.home, 'eat'),
    rest = stop('Afternoon shade', a.shelter, 'rest'),
    rain = stop('Rain shelter', a.shelter, 'rest'),
    warm = stop('Warming by the fire', place(-10.5 + seat, 6.6 + (id % 2), fire, 0.52, -1.5), 'watch'),
    shop = stop('Groceries', a.market, 'watch', 'groceries'),
    errands = stop('Taking groceries home', a.home, 'work', 'groceries'),
    tea = stop('Tea stall', a.meal, 'eat'),
    prayer = stop('Temple', place(42 + seat, 22, temple, 0.8, 1.9), 'pray'),
    cricket = stop('Cricket', place(-6.5 + seat, 14 + id % 3 * 2, wicket, 0.63, -1.2), 'play'),
    study = stop('School', classroom, child ? 'study' : 'work', 'book'),
    homework = stop('Homework', a.home, 'study', 'book'),
    fishing = stop('Fishing pond', p.bank, 'fish'),
    festival = stop('Festival', a.meal, 'dance');
  const walks = [
    stop('Village walk', place(-12 + seat, 9, null, 0.18, -0.8), 'watch'),
    stop('Village walk', place(6 + seat, 9, null, 0.83, 0.8), 'watch', child ? null : 'phone'),
  ];
  const work = [0, 1].map((row) => {
    if (farmer) return stop('Rice field', place(id % 2 ? 2 : seat * 0.7, 14 + row * 2,
      { x: 0, z: 15 }, 0.84, row ? 2.4 : 1.2), 'work', 'hoe');
    if (job === 'vendor') return stop('Selling produce', row ? a.market : a.meal, 'work', 'groceries');
    return stop('Tailoring', row ? a.home : a.market, 'work', row ? null : 'phone');
  });
  const offset = ((id * 7) % 11 - 5) * 0.056 + (0.5 - a.energy) * 0.2;
  return (sim) => {
    const h = sim.hour - offset;
    const turn = (Math.floor(h * 2) + id + sim.day) & 1;
    if (h < (farmer ? 4.9 : child ? 6 : 5.35) || h >= (child ? 21.8 : 22.8)) return sleep;
    if (h >= 20.7) return dinner;
    if (sim.rain > 0.5) return rain;
    if (sim.weather === 'mist' && h < 8.75) return warm;
    if (sim.weather === 'summer' && h >= 13 && h < 15.5) return rest;
    if (p.route && sim.festival && sim.festival !== 'off' && id % 3 !== 2) {
      festival.action = sim.festival === 'durga' ? 'watch' : 'dance';
      return festival;
    }
    if (h < 6.9) return farmer ? work[0] : walks[turn];
    if (p.bank && (h < 11.9 || (h >= 16 && h < 18.5))) return fishing;
    if (h < 7.7 && sim.shopOpen !== false) return shop;
    if (h < 8.7 && !farmer) return child ? homework : errands;
    if (h >= 12 && h < 13) return lunch;
    if ((child || teaching) && h < 15.35) return study;
    if (h < 16.8) {
      if (child) return homework;
      if (teaching || p.bank) return turn ? tea : walks[0];
      if (sim.shopOpen === false && !farmer) return work[1];
      return work[turn];
    }
    if (h < 18.5) return child || id % 4 === 0 ? cricket : walks[turn];
    if (child) return homework;
    return (id + sim.day) % 3 === 0 || a.personality === 'quiet' ? prayer : tea;
  };
}
