import { MathUtils } from 'three';
import { sit, stride } from './human.js';
import { beds } from './housePlan.js';

const { clamp, lerp } = MathUtils;
const pi = Math.PI;
const turn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const aisle = -3.25;
const place = (task, x, z, yaw, seat = 0, sx = x, sz = z) => ({ task, x, z, yaw, seat, sx, sz });
const sofa = (x, yaw, task = 'chat') => place(task, x, -7.74, yaw, .46, x, -8.63);
function sleepAt(bed, approachX, approachZ, offset = 0) {
  return place('sleep', approachX, approachZ, bed.yaw, .6, bed.x + offset, bed.z);
}
const desk = place('work', 3.54, -7.93, pi, .46, 4.52, -7.93);
const tea = place('tea', -.48, -1.88, -pi / 2, .18);
const stove = place('cook', -3.95, -8.18, pi);
const room = place('chat', 1.45, -.44, -pi / 2);
const basin = place('wash', 4.25, -.93, pi);
const windowSeat = place('chat', -3.95, .39, pi);
const visit = place('chat', -1.89, -7.74, pi / 2);
const play = place('play', 1.02, -.36, 0);
const draw = sofa(.53, 0, 'draw');
const childSeat = sofa(.53, 0);
const debaSeat = sofa(-.39, .39);
const suchiSeat = sofa(1.45, -.39);
const nearDesk = place('chat', 4.18, -6.7, pi);
const byMaa = place('follow', -3.95, -7.45, pi);
const bySatya = place('follow', .32, -1.81, -pi / 2);
const byFamily = place('follow', -.48, -7.74, pi);
const meals = [8, 13, 20];

function roomAt(x, z) {
  if (x > 3.05 && z < -2) return 'desk';
  if (z < -4.6) return x < -2.62 ? 'kitchen' : 'family';
  if (x < -2.62 && z > -2) return 'maa';
  if (x > 5.5 && z > -2 && z < .83) return 'bathroom';
  return 'hall';
}

// The sofa is parallel to the hall, but only its left end has a doorway.
function waypoint(m, s) {
  const doorway = -1.89;
  const fromFamily = roomAt(m.x, m.z) === 'family';
  const toFamily = roomAt(s.x, s.z) === 'family';
  if (fromFamily && toFamily && m.z === s.z) return s;
  if (fromFamily && m.x !== doorway) return { x: doorway, z: m.z };
  // Approach the basin from the hall, not through the bedroom partition.
  if (s !== basin && m.z === basin.z && m.x > 2.55) return { x: 2.55, z: basin.z };
  if (s === basin) {
    if (m.z === basin.z) return s;
    if (m.x === 2.55) return { x: 2.55, z: basin.z };
    return { x: m.z === aisle ? 2.55 : m.x, z: aisle };
  }
  const x = toFamily ? doorway : s.x;
  if (m.x !== x) return { x: m.z === aisle ? x : m.x, z: aisle };
  return { x, z: s.z };
}

export function createFamily(person, origin) {
  const members = [];
  function relative(name, role, outfit, night, meal, schedule, lines, scale = 1) {
    const p = person(origin + night.x, night.z, 0, { ...outfit, act: 'family' });
    p.g.name = name;
    p.g.scale.setScalar(scale);
    if (outfit.child) {
      p.head.scale.set(1.35, 1.26, 1.28);
      p.head.position.y += 0.026;
      p.torso.scale.x = 0.94;
    }
    const key = 'rapeya.family.' + members.length;
    let visits = 0, memories = 0;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      // Earlier visits were stored as a single number.
      const count = saved?.visits ?? saved;
      if (Number.isSafeInteger(count) && count > 0) visits = count;
      if (Number.isInteger(saved?.memories)) memories = saved.memories;
    } catch { /* Storage may be disabled. */ }
    const member = {
      name, role, p, scale, key, visits, memories, lines, schedule, night, meal,
      x: night.x, z: night.z, yaw: 0, pose: 0, spot: null, task: '',
      speaking: 0, look: 0, shared: false, responding: 0,
    };
    members.push(member);
    return member;
  }
  const satya = relative('Satyabrata Ojha', 'Brother',
    { sh: 0x277794, lg: 0x283445, sk: 0x965c38, mus: 0 },
    sleepAt(beds.satya, 4.9, -5.5), place('eat', -.48, -1.88, -pi / 2, .18),
    [[6.25, basin], [6.6, desk], [10.1, tea], [10.65, desk], [14.1, room], [14.7, desk],
      [16.7, tea], [17.25, desk], [19.4, room], [20.15, desk], [22.5, null]],
    ['Subrat! Give me a minute to finish this on my laptop.', 'How was the ride, bhai?',
      'Tell Baba I’ll stop by the shop when I finish here.']);
  const deba = relative('Debabrata Ojha', 'Brother',
    { sh: 0xc06629, lg: 0xf2e0b8, sk: 0x915732 },
    sleepAt(beds.family, .54, -7.74, -.83), sofa(-.39, .25, 'eat'),
    [[5.75, windowSeat], [6.5, debaSeat], [9, room], [10, debaSeat], [11.3, windowSeat],
      [12.5, debaSeat], [15.3, basin], [16.2, debaSeat], [18, windowSeat], [19, debaSeat], [22, null]],
    ['Come sit with us, Subrat. Debasmita has a story for you.', 'Did you hear the end of her story?',
      'Stay a little longer, bhai. How’s Baba doing?']);
  const niece = relative('Debasmita Ojha', 'Niece',
    { w: 1, child: true, sh: 0xffcb47, lg: 0xc5366d, sk: 0xac724d },
    sleepAt(beds.family, 1.37, -7.74), sofa(.53, 0, 'eat'),
    [[6.65, draw], [8.6, play], [9.25, draw], [10.12, bySatya], [10.65, childSeat],
      [11.48, byMaa], [12.4, draw], [13.7, childSeat], [14.3, play], [15.1, draw],
      [16.73, bySatya], [17.27, play], [17.9, byFamily], [18.85, byMaa], [19.7, draw], [21.5, null]],
    ['Dada! I drew the pond and the temple. Guess what I forgot?', 'The fish! Can you help me draw them?',
      'Next time, can we draw your bike together?'], 0.61);
  const suchi = relative('Suchismita Ojha', 'Sister-in-law',
    { w: 1, sh: 0xe0ac3c, lg: 0x92214b, sk: 0x9e6440 },
    sleepAt(beds.family, 2.2, -7.74, .83), sofa(1.45, -.25, 'eat'),
    [[5.35, basin], [6.2, suchiSeat], [8.8, nearDesk], [9.5, suchiSeat], [11.8, basin],
      [12.45, suchiSeat], [14.6, nearDesk], [15.05, suchiSeat], [17.8, basin], [18.5, suchiSeat], [22.85, null]],
    ['Subrat, come and sit with us.', 'Debasmita has been waiting to show you her drawing.',
      'Will you bring some more tea leaves from the shop?']);
  const maa = relative('Maa', 'Mother',
    { w: 1, sh: 0x9b3634, lg: 0xe4a73d, sk: 0x965c3a },
    sleepAt(beds.maa, -3.95, .45), place('eat', -.48, -1.15, -pi / 2, .18),
    [[5, stove], [6, visit], [6.65, stove], [8.55, basin], [9, visit], [10.65, room],
      [11.42, stove], [13.6, visit], [14.3, tea], [15.2, room], [16.45, stove],
      [17.15, visit], [18.8, stove], [21.35, room], [22.15, null]],
    ['Khaichhu, pua? Come eat with us.', 'You’re back, Subrat. Did you see Baba at the shop?',
      'Ride slowly and come home safely, pua.']);

  let mealTime = 0, breakLeft = 0, raining = false;
  function destination(m, hour) {
    if (mealTime && hour >= mealTime + (m === maa && mealTime !== 20 ? .11 : 0)) return m.meal;
    if (m === satya && breakLeft > 0) return tea;
    for (let i = m.schedule.length - 1; i >= 0; i--) {
      const [start, spot] = m.schedule[i];
      if (hour >= start) return spot || m.night;
    }
    return m.night;
  }
  function move(m, goal, dt) {
    const { p, scale } = m;
    if (m.spot !== goal) {
      m.shared = false;
      m.task = '';
      if (m.pose > 0) m.pose = Math.max(0, m.pose - dt * 1.65);
      else m.spot = goal;
    }
    const s = m.spot;
    let distance = 0;
    if (m.pose === 0 && (m.x !== s.x || m.z !== s.z)) {
      const { x, z } = waypoint(m, s);
      const dx = x - m.x, dz = z - m.z;
      const length = Math.abs(dx) + Math.abs(dz);
      const leader = s === byMaa ? maa : s === bySatya ? satya : s === byFamily ? deba : null;
      // Keep a gap behind a moving adult on the shared corridor.
      const following = leader && leader.task === '' && m.z === aisle && leader.z === aisle && dx * (leader.x - m.x) >= 0;
      distance = Math.min(length, dt * (m === niece ? 1.45 : 1.25), following ? Math.max(0, Math.abs(m.x - leader.x) - 0.64) : Infinity);
      m.x = distance === length ? x : m.x + Math.sign(dx) * distance;
      m.z = distance === length ? z : m.z + Math.sign(dz) * distance;
      m.yaw += turn(Math.atan2(dx, dz) - m.yaw) * Math.min(1, dt * 10);
    } else if (goal === s) {
      if (s.seat || s.task === 'sleep') m.pose = Math.min(1, m.pose + dt * 1.65);
      if (m.pose === 1 || (!s.seat && s.task !== 'sleep')) m.task = s.task;
    }
    const k = MathUtils.smoothstep(m.pose, 0, 1);
    const yaw = s === desk ? lerp(pi / 2, s.yaw, k) : s.yaw;
    if (!distance) m.yaw += turn(yaw - m.yaw) * Math.min(1, dt * 8);
    p.g.rotation.y = m.yaw;
    p.g.position.set(origin + lerp(m.x, s.sx, k), 0.61 + s.seat * (1 - scale) * k, lerp(m.z, s.sz, k));
    p.sitting = !!s.seat && k > 0;
    p.seat = s.seat;
    const swing = stride(p, distance / scale, distance ? 1 : 0);
    p.hips.rotation.x = s.task === 'sleep' ? -pi / 2 * k : 0;
    if (s.task === 'sleep') {
      p.hips.position.y = lerp(0.92, 0.15 + s.seat, k);
    } else if (k) sit(p, k, p.ph + m.time);
    return swing;
  }
  function animate(m, t, dt) {
    const { p, task, spot } = m;
    const phase = t + p.ph, blend = 1 - Math.exp(-dt * 7);
    const asleep = task === 'sleep', talking = m.speaking > 0;
    let look = Math.sin(phase * 0.75) * 0.31;
    let chatting = false;
    if (task === 'chat' || task === 'eat' || task === 'follow') {
      let closest = 2.4;
      for (const other of members) {
        if (other === m || !other.task || other.task === 'sleep') continue;
        const a = p.g.position, b = other.p.g.position;
        const d = a.distanceTo(b);
        if (d >= closest || roomAt(a.x - origin, a.z) !== roomAt(b.x - origin, b.z)) continue;
        closest = d;
        look = turn(Math.atan2(b.x - a.x, b.z - a.z) - m.yaw);
        chatting = (Math.floor(t / 3) % 3 === (a.x < b.x ? 1 : 2)) && other.speaking <= 0;
      }
    }
    const working = task === 'work', cooking = task === 'cook', drawing = task === 'draw';
    const focused = working || cooking || drawing || task === 'wash';
    const speaking = !asleep && (talking || chatting);
    p.faceState.sleeping = asleep;
    p.faceState.talking = speaking;
    const gaze = talking ? m.look : asleep ? 0.23 : focused ? -0.12 : look;
    p.head.rotation.y += (clamp(gaze, -1.04, 1.04) - p.head.rotation.y) * blend;
    const nod = speaking ? Math.sin(phase * 6) * 0.07 : focused ? 0.35 : asleep ? 0 : Math.sin(phase) * 0.045;
    p.head.rotation.x += (nod - p.head.rotation.x) * blend;
    p.torso.rotation.z = Math.sin(phase * 1.5) * (asleep ? 0.006 : 0.017);
    if (task) p.torso.rotation.y = clamp(gaze, -1, 1) * (speaking || chatting ? 0.24 : 0.07);
    if (focused) p.torso.rotation.x += 0.12;
    const tap = Math.sin(phase * 15) * 0.048;
    const stirring = Math.sin(phase * (m.shared ? 5 : 3));
    const bite = task === 'eat' ? Math.max(0, Math.sin(phase * 1.8)) : 0;
    const reach = working ? -0.64 : cooking ? -0.58 + stirring * 0.1 : drawing ? -0.54 + stirring * 0.1 : task === 'wash' ? -0.56 : -0.16;
    const rest = m.pose && spot.task !== 'sleep' ? -1.04 : -0.26;
    const elbow = working ? -1.07 : drawing ? -0.91 : cooking ? -0.74 : task === 'wash' ? -0.64 : rest;
    p.arm.rotation.x = reach + m.swing - bite * 0.48;
    p.other.rotation.x = (working || task === 'wash' ? reach : -0.16) - m.swing;
    p.arm.rotation.z = cooking ? 0.12 * Math.cos(phase * 3) : -0.065;
    p.other.rotation.z = 0.065;
    p.el.rotation.x = speaking ? -1.53 + 0.18 * Math.sin(phase * 4) : elbow + (working ? tap : 0) - bite * 1.15;
    p.otherElbow.rotation.x = working ? elbow - tap : task === 'wash' ? elbow : rest;
    p.el.rotation.z = drawing ? -0.44 : m.pose ? -0.24 : -0.09;
    p.otherElbow.rotation.z = -p.el.rotation.z;
    p.el.wrist.rotation.x = working ? 0.36 + tap : 0;
    p.otherElbow.wrist.rotation.x = working ? 0.36 - tap : 0;
    if (m === niece && p.sitting && !asleep) {
      const kick = 0.22 * Math.sin(phase * 3.1);
      p.legs[0].knee.rotation.x += kick;
      p.legs[1].knee.rotation.x -= kick;
    }
  }

  const help = {
    cook: [1, 'Help Maa season the dal', 'A little jeera, pua. Now stir it in. Perfect!'],
    work: [2, 'Invite Satyabrata for tea', 'Saved! Let’s take our tea at the glass table.'],
    draw: [4, 'Draw fish with Debasmita', 'Three fish! I’m keeping our picture, Dada.'],
    play: [8, 'Bounce the ball to Debasmita', 'Catch it, Dada! Your turn again!'],
    eat: [16, 'Share a family meal', 'Here’s your thali, Subrat. Try the dal while it’s warm.'],
  };
  function action(x, z) {
    const consume = this.consume;
    let nearest, distance = 1.9 ** 2;
    for (const m of members) {
      const a = m.p.g.position;
      if (roomAt(x, z) !== roomAt(a.x - origin, a.z)) continue;
      const d = (x - (a.x - origin)) ** 2 + (z - a.z) ** 2;
      if (d < distance) { nearest = m; distance = d; }
    }
    if (!nearest) return null;
    const m = nearest;
    if (m.task === 'sleep') return { label: `Let ${m.name} sleep`, run: () => 'You step quietly so the family can rest.' };
    const activity = !m.shared && help[m.task];
    const bond = m.memories && m.visits >= 4 ? ' · Trusted' : m.visits >= 2 ? ' · Close' : '';
    return {
      label: activity ? activity[1] : `Talk to ${m.name} · ${m.role}${bond}`,
      run() {
        m.speaking = 3.6;
        const a = m.p.g.position;
        m.look = turn(Math.atan2(origin + x - a.x, z - a.z) - m.yaw);
        let line = m.lines[m.visits % m.lines.length];
        if (activity) {
          m.shared = true;
          m.memories |= activity[0];
          line = activity[2];
          if (m.task === 'cook' || m.task === 'eat') {
            const crop = consume?.();
            if (crop) line += ` We used ${crop} from our garden.`;
          }
          if (m.task === 'work') breakLeft = 25;
          if (m.task === 'play') m.responding = 3;
          if (m.task === 'eat') for (const other of members) if (other.task === 'eat') other.shared = true;
        } else if (m.visits % 2) {
          if (m === maa && (m.memories & 1)) line = 'You remembered the jeera! Next time you can cook the dal, pua.';
          else if (m === satya && (m.memories & 2)) line = 'That tea break was just what I needed, bhai.';
          else if (m === niece && (m.memories & 4)) line = 'Our three fish are still in my book. Shall we name them?';
          else if ((m === deba || m === suchi) && (niece.memories & 4)) line = 'She showed us the fish you drew together. She’s so proud!';
          else if (m.memories & 16) line = 'I liked eating together. Come home for dinner again.';
          else if (raining) line = 'Listen to that rain! Stay inside with us until it eases.';
        }
        m.visits++;
        try { localStorage.setItem(m.key, JSON.stringify({ visits: m.visits, memories: m.memories })); }
        catch { /* Relationships still advance for this session. */ }
        return `${m.name}: ${line}`;
      },
    };
  }
  function update(t, dt, sim) {
    raining = sim.rain > 0;
    mealTime = 0;
    for (const start of meals) if (sim.hour >= start && sim.hour < start + (start === 20 ? 1.3 : .62)) mealTime = start;
    breakLeft = Math.max(0, breakLeft - dt);
    if (mealTime || sim.hour < 6.6 || sim.hour >= 22.5) breakLeft = 0;
    for (const m of members) {
      const goal = destination(m, sim.hour);
      if (!m.spot || sim.jumped) {
        m.shared = false;
        m.task = goal.task;
        m.spot = goal;
        m.x = goal.x;
        m.z = goal.z;
        m.yaw = goal.yaw;
        m.pose = goal.seat || goal.task === 'sleep' ? 1 : 0;
      }
      m.speaking = Math.max(0, m.speaking - dt);
      m.responding = Math.max(0, m.responding - dt);
      m.time = t;
      m.swing = move(m, goal, dt);
    }
    for (const m of members) animate(m, t, dt);
  }
  return { members, satya, maa, niece, desk, action, update };
}
