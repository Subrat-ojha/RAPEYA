import * as T from 'three';
import wood from './assets/wood_table_001.jpg';
import plaster from './assets/plastered_wall_02.jpg';

export function createHome({ HG, person, bx, cy, M, mesh, ctex }) {
  HG.name = 'Susama Niwas · Home';
  const origin = HG.position.x;
  const signs = [-1, 1],
    moving = [],
    blocks = [],
    family = [];
  const unit = new T.BoxGeometry();
  function box(w, h, d, mat, x, y, z, parent = HG) {
    const part = mesh(unit, mat, x, y, z, parent);
    part.scale.set(w, h, d);
    return part;
  }
  function group(name, x, y, z, parent = HG) {
    const g = new T.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  const cream = M(0xe9dfbf),
    teak = M(0x603119),
    oak = M(0xa06137),
    teal = M(0x137f78),
    brass = M(0xe3a442, { roughness: 0.38, metalness: 0.24 }),
    ivory = M(0xffedca),
    blue = M(0x266479),
    red = M(0xb63833),
    ink = M(0x1a2331),
    copper = M(0xc47838),
    bulb = new T.MeshBasicMaterial({ color: 0xffe5af });
  const loader = new T.TextureLoader();
  const grain = loader.load(wood);
  grain.encoding = T.sRGBEncoding;
  const panel = M(0xffce96, { map: grain, roughness: 0.65 });
  const stucco = loader.load(plaster);
  stucco.encoding = T.sRGBEncoding;
  cream.map = stucco;
  // All collision rectangles are in house space and include the walker's radius.
  function block(x, z, w, d) {
    blocks.push([x, z, w / 2 + 0.28, d / 2 + 0.28]);
  }
  function wall(x, z, w, d, mat = cream) {
    block(x, z, w, d);
    box(w, 2.8, d, mat, x, 2, z);
    box(w + 0.025, 0.16, d + 0.025, teak, x, 0.69, z);
  }
  wall(0, -3.31, 10.8, 0.18);
  box(10.44, 0.08, 5.1, ivory, 0, 3.4, -0.67);
  for (const s of signs) {
    wall(5.31 * s, -0.41, 0.18, 5.62, s > 0 ? teal : cream);
    wall(3.55 * s, 2.31, 3.34, 0.18);
    wall(1.8 * s, -2.11, 0.16, 2.22);
    wall(1.8 * s, 1.7, 0.16, 1.4);
    wall(1.2 * s, 1.91, 1.04, 0.18);
    box(0.16, 0.52, 2, cream, 1.8 * s, 3.14, 0);
    for (const t of signs) box(0.21, 2.29, 0.08, teak, 1.8 * s, 1.75, t);
    box(0.22, 0.1, 2.16, teak, 1.8 * s, 2.87, 0);
    box(0.12, 2.31, 0.28, teak, 0.73 * s, 1.755, 1.96);
    block(1.75 * s, 3.5, 0.69, 0.69);
  }
  block(0.9, 3, 0.45, 0.45);
  box(1.36, 0.5, 0.18, cream, 0, 3.15, 1.91);
  box(1.76, 0.14, 0.32, teak, 0, 2.96, 1.96);
  box(1.52, 0.025, 0.02, brass, 0, 2.96, 2.13);

  const half = 0.67,
    doorZ = 1.96;
  const door = group('Susama Niwas · Front door', -half, 0.61, doorZ);
  box(half * 2, 2.29, 0.08, panel, half, 1.145, 0, door);
  for (const s of signs) {
    for (const x of [0.36, 0.98]) {
      for (const y of [0.56, 1.72]) {
        box(0.54, 0.94, 0.03, oak, x, y, s * 0.05, door);
        box(0.45, 0.85, 0.02, panel, x, y, s * 0.075, door);
      }
    }
    box(0.07, 0.24, 0.06, brass, 1.19, 1.08, s * 0.08, door);
    box(0.21, 0.04, 0.045, brass, 1.11, 1.13, s * 0.13, door);
  }
  let target = 0;
  function inSwing(x, z) {
    const dx = x + half,
      dz = z - doorZ;
    return (
      dx >= -0.32 &&
      dz * Math.sign(target || door.rotation.y) <= 0.32 &&
      dx * dx + dz * dz <= (half * 2 + 0.32) ** 2
    );
  }
  function canEnter(x, z) {
    x -= origin;
    if (Math.abs(x) > 5.7 || z < -3.7 || z > 4.3) return true;
    for (const b of blocks) {
      if (Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[3]) return false;
    }
    // Reserve the arc in motion so the closing door cannot strand a walker in the panel.
    if (door.rotation.y !== target) return !inSwing(x, z);
    return target === 0
      ? Math.abs(x) > half + 0.28 || Math.abs(z - doorZ) > 0.32
      : Math.abs(x + half) > 0.36 || Math.abs(z - doorZ + Math.sign(target) * half) > half + 0.28;
  }
  function floor(x, z) {
    const u = Math.abs(x - origin);
    if (u <= 5.6 && z >= -3.4 && z <= 4.3) return 0.6;
    if (u <= 1.4 && z > 4.3 && z < 5.9) return 0.12 * Math.ceil((5.9 - z) / 0.4);
    return 0;
  }
  function inside(x, z) {
    const u = Math.abs(x - origin);
    return u < 5.4 && z > -3.4 && z < (u < 1.8 ? 2 : 2.4);
  }

  // The ceiling light serves all three rooms; the other fixtures are emissive only.
  const light = new T.PointLight(0xffdfb5, 3, 7.5, 1.5);
  light.position.set(0, 2.98, -0.35);
  HG.add(light);
  for (const x of [-3.6, 0, 3.6]) {
    box(0.9, 0.065, 0.08, bulb, x, 3.04, -3.13);
    const rug = x < 0 ? red : blue;
    box(2.6, 0.018, 2.24, rug, x, 0.612, 0.18);
    for (const s of signs) {
      box(2.46, 0.005, 0.04, brass, x, 0.624, 0.18 + s);
      box(0.04, 0.005, 2, brass, x + s * 1.21, 0.624, 0.18);
    }
    for (let i = -3; i <= 3; i++)
      box(0.18, 0.005, 0.18, ivory, x + 0.3 * i, 0.625, 0.18).rotation.y = Math.PI / 4;
  }
  cy(0.05, 0.05, 0.29, teak, 0, 3.21, -0.3, HG);
  cy(0.15, 0.13, 0.1, brass, 0, 3.05, -0.3, HG);
  for (let i = 0; i < 2; i++) moving.push(bx(1.59, 0.022, 0.13, teak, 0, 3.05, -0.3, HG));
  for (const s of signs) {
    const x = s * 3.6;
    box(1.48, 1.2, 0.05, teak, x, 1.95, 2.19);
    box(1.32, 1.07, 0.03, ink, x, 1.95, 2.15);
    box(1.9, 0.04, 0.04, brass, x, 2.63, 2.02);
    for (const t of signs) {
      box(0.04, 1.08, 0.04, teal, x + t * 0.22, 1.95, 2.11);
      for (let i = 0; i < 4; i++)
        box(0.11, 1.51, 0.08, s < 0 ? blue : red, x + t * (0.5 + i * 0.1), 1.85, 2 + (i % 2) * 0.06);
    }
    const plaque = ctex(512, 96, (g) => {
      g.fillStyle = '#65341c';
      g.fillRect(0, 0, 512, 96);
      g.font = 'bold 47px Georgia';
      g.fillStyle = '#ffe5ad';
      g.textAlign = 'center';
      g.fillText(s < 0 ? 'Deba & Suchismita' : 'Subrat’s room', 256, 64);
    });
    mesh(
      new T.PlaneGeometry(1.49, 0.28),
      new T.MeshBasicMaterial({ map: plaque }),
      1.71 * s,
      3.11,
      0,
      HG,
    ).rotation.y = (-s * Math.PI) / 2;
  }

  function relative(name, role, x, z, yaw, outfit, lines, scale = 1) {
    const p = person(origin + x, z, yaw, { ...outfit, act: 'family' });
    p.g.name = name;
    p.g.position.y = 0.6 + (1 - scale) * 0.46;
    p.g.scale.setScalar(scale);
    if (outfit.w) {
      const cloth = M(outfit.lg);
      if (outfit.sit) {
        box(0.38, 0.18, 0.55, cloth, 0, 0.56, 0.21, p.g);
        box(0.4, 0.43, 0.18, cloth, 0, 0.33, 0.45, p.g);
        box(0.41, 0.035, 0.19, brass, 0, 0.16, 0.45, p.g);
      }
      for (const a of [p.el, p.otherElbow]) cy(0.034, 0.034, 0.035, brass, 0, -0.23, 0, a);
    }
    const key = 'rapeya.family.' + family.length;
    let visits = 0;
    try {
      const count = Number(localStorage.getItem(key));
      if (Number.isSafeInteger(count) && count > 0) visits = count;
    } catch {
      /* Private browsing can disable storage. Keep this visit in memory. */
    }
    const member = {
      p,
      x,
      z,
      speaking: 0,
      look: 0,
      label: `Talk to ${name} · ${role}`,
      talk(px, pz) {
        member.speaking = 3.6;
        member.look = T.MathUtils.clamp(Math.atan2(px - x, pz - z) - yaw, -1.15, 1.15);
        const line = lines[visits ? 1 + ((visits - 1) % (lines.length - 1)) : 0];
        visits++;
        try {
          localStorage.setItem(key, String(visits));
        } catch {
          /* Session memory still works. */
        }
        return `${name}: ${line}`;
      },
    };
    family.push(member);
    return p;
  }

  // A three-quarter view from the doorway keeps both Satya and his screen in sight.
  const desk = group('Satyabrata’s desk', 0.26, 0.6, -1.86);
  desk.rotation.y = -1.56;
  const satya = relative(
    'Satyabrata Ojha',
    'Brother',
    0.26,
    -1.86,
    desk.rotation.y,
    { sit: 1, sh: 0x277794, lg: 0x283445, sk: 0x965c38, mus: 0 },
    [
      'Subrat! Give me a minute to finish this on my laptop.',
      'Back already? I saved my work. How was the ride?',
      'Tell Baba I’ll stop by the shop when I finish here.',
    ],
  );
  block(-0.02, -1.86, 1.38, 1.36);
  box(1.29, 0.07, 0.57, oak, 0, 0.665, 0.56, desk);
  box(0.51, 0.09, 0.51, teak, 0, 0.415, 0, desk);
  box(0.51, 0.52, 0.07, teak, 0, 0.7, -0.22, desk);
  for (const s of signs) {
    box(0.08, 0.64, 0.5, teak, s * 0.56, 0.32, 0.56, desk);
    for (const t of signs) box(0.05, 0.38, 0.05, teak, s * 0.2, 0.19, t * 0.2, desk);
  }
  const laptop = group('Laptop', 0, 0.717, 0.51, desk);
  laptop.rotation.y = -0.48;
  box(0.56, 0.034, 0.36, ink, 0, 0, 0, laptop);
  for (let i = 0; i < 5; i++) box(0.46, 0.008, 0.023, blue, 0, 0.02, i * 0.035 - 0.05, laptop);
  const lid = group('Display', 0, 0.018, 0.17, laptop);
  lid.rotation.x = 0.2;
  box(0.56, 0.35, 0.024, ink, 0, 0.17, 0, lid);
  const screen = ctex(256, 144, (g) => {
    g.fillStyle = '#215c87';
    g.fillRect(0, 0, 256, 144);
    g.fillStyle = '#9fe3ff';
    g.fillRect(0, 0, 256, 12);
    g.fillRect(10, 20, 38, 116);
    for (let i = 0; i < 11; i++) {
      g.fillStyle = i % 3 ? '#fff' : '#75f4df';
      g.fillRect(60 + 8 * (i % 3), 22 + i * 10, 45 + ((i * 47) % 117), 5);
    }
  });
  mesh(
    new T.PlaneGeometry(0.52, 0.31),
    new T.MeshBasicMaterial({ map: screen, toneMapped: false }),
    0,
    0.17,
    -0.014,
    lid,
  ).rotation.y = Math.PI;
  box(0.12, 0.07, 0.01, bulb, 0, 0.17, 0.014, lid);
  satya.arm.rotation.z = -0.12;
  satya.other.rotation.z = 0.12;
  satya.el.rotation.z = -0.22;
  satya.otherElbow.rotation.z = 0.22;

  const lounge = group('Debabarata & Suchismita’s room', -3.58, 0.6, -2.27);
  block(-3.58, -2.27, 3.05, 1.23);
  box(3.05, 0.29, 0.87, teak, 0, 0.2, 0, lounge);
  box(3.05, 0.73, 0.17, teal, 0, 0.65, -0.36, lounge);
  for (const s of signs) box(0.14, 0.47, 0.86, teak, s * 1.46, 0.46, 0, lounge);
  for (const x of [-0.92, 0, 0.92]) box(0.89, 0.13, 0.7, teal, x, 0.4, 0.07, lounge);
  relative(
    'Debabarata Ojha',
    'Brother',
    -4.5,
    -2.27,
    0.28,
    { sit: 1, sh: 0xc06629, lg: 0xf2e0b8, sk: 0x915732 },
    [
      'Come sit with us, Subrat. Debasmita has a story for you.',
      'Did you hear the end of her story, or did she start another one?',
      'Suchismita made tea. Stay a little longer, bhai.',
    ],
  );
  relative(
    'Debasmita Ojha',
    'Niece',
    -3.58,
    -2.2,
    0,
    { sit: 1, w: 1, sh: 0xffcb47, lg: 0xc5366d, sk: 0xac724d },
    [
      'Dada! I drew the pond and the temple. Guess what I forgot?',
      'The fish! I drew three of them after you left.',
      'Next time, can we draw your bike together?',
    ],
    0.73,
  );
  relative(
    'Suchismita Ojha',
    'Sister-in-law',
    -2.66,
    -2.27,
    -0.28,
    { sit: 1, w: 1, sh: 0xe0ac3c, lg: 0x92214b, sk: 0x9e6440 },
    [
      'Subrat, tea is on the table. Deba and I saved you a cup.',
      'Your tea will be cold by now. Shall I warm it up?',
      'Debasmita has been waiting to show you her drawing.',
    ],
  );
  block(-3.58, 1.41, 1.37, 0.63);
  box(1.37, 0.07, 0.63, oak, -3.58, 1.05, 1.41);
  for (const s of signs) box(0.08, 0.42, 0.5, teak, -3.58 + s * 0.55, 0.81, 1.41);
  for (const x of [-3.97, -3.58, -3.19]) {
    cy(0.12, 0.1, 0.018, ivory, x, 1.1, 1.41, HG);
    cy(0.069, 0.048, 0.108, copper, x, 1.16, 1.41, HG);
    cy(0.06, 0.06, 0.006, teak, x, 1.214, 1.41, HG);
  }

  const bed = group('Subrat’s room', 4.49, 0.6, -1.9);
  block(4.49, -1.9, 1.34, 2.37);
  box(1.34, 0.32, 2.37, teak, 0, 0.21, 0, bed);
  box(1.34, 0.89, 0.12, oak, 0, 0.52, -1.13, bed);
  box(1.3, 0.19, 2.21, ivory, 0, 0.455, 0, bed);
  box(0.87, 0.13, 0.41, cream, 0, 0.61, -0.76, bed);
  box(1.32, 0.08, 1.44, blue, 0, 0.57, 0.4, bed);
  for (const z of [-0.24, -0.18, 0.92, 0.98]) box(1.33, 0.012, 0.031, ivory, 0, 0.613, z, bed);
  block(4.54, 1.5, 1.17, 0.65);
  box(1.17, 0.89, 0.65, teak, 4.54, 1.045, 1.5);
  for (let i = 0; i < 3; i++) {
    box(1.09, 0.25, 0.035, oak, 4.54, 0.77 + i * 0.27, 1.16);
    box(0.2, 0.035, 0.055, brass, 4.54, 0.77 + i * 0.27, 1.12);
    box(0.36, 0.05, 0.26, [red, ivory, blue][i], 4.32, 1.52 + 0.05 * i, 1.44);
  }
  cy(0.04, 0.13, 0.27, brass, 4.85, 1.63, 1.48, HG);
  cy(0.12, 0.2, 0.23, bulb, 4.85, 1.87, 1.48, HG, 14);
  block(3, -1.67, 0.52, 0.39);
  const maa = relative(
    'Susama Niwas',
    'Mother',
    3,
    -1.67,
    -0.45,
    { w: 1, sh: 0x9b3634, lg: 0xe4a73d, sk: 0x965c3a },
    [
      'Khaichhu, pua? I kept dinner for you here in your room.',
      'You’re back, Subrat. Did you see Baba at the shop?',
      'It’s late, pua. Ride slowly and come home safely.',
    ],
  );
  maa.otherElbow.rotation.x = -1.52;
  maa.otherElbow.rotation.z = 0.7;

  function action(x, z) {
    if (!inside(x, z) && (z < doorZ || z > 4)) return null;
    x -= origin;
    if (Math.abs(x) < 1.36 && Math.abs(z - doorZ) < 2.02) {
      if (target !== door.rotation.y) return null;
      return {
        label: target ? 'Close front door' : 'Open front door',
        run() {
          if (target && inSwing(x, z)) return 'Step clear of the door first.';
          target = target ? 0 : ((z > doorZ ? 1 : -1) * Math.PI) / 2;
          return target ? 'Welcome home, Subrat.' : 'Front door closed.';
        },
      };
    }
    let nearest,
      distance = 2 ** 2;
    for (const member of family) {
      if (Math.round(x / 3.6) !== Math.round(member.x / 3.6)) continue;
      const d = (x - member.x) ** 2 + (z - member.z) ** 2;
      if (d < distance) {
        nearest = member;
        distance = d;
      }
    }
    return nearest ? { label: nearest.label, run: () => nearest.talk(x, z) } : null;
  }

  function update(t, dt) {
    door.rotation.y += T.MathUtils.clamp(target - door.rotation.y, -dt * 3.6, dt * 3.6);
    moving[0].rotation.y = t * 2.8;
    moving[1].rotation.y = t * 2.8 + Math.PI / 2;
    const blend = 1 - Math.exp(-dt * 6);
    for (const member of family) {
      const { p } = member;
      member.speaking = Math.max(0, member.speaking - dt);
      const talking = member.speaking > 0,
        phase = t + p.ph;
      const look = talking ? member.look : p === satya ? -0.16 : 0.33 * Math.sin(phase * 0.77);
      const nod = talking
        ? Math.sin(phase * 6) * 0.068
        : p === satya
          ? 0.5
          : Math.sin(phase * 1.2) * 0.04;
      p.head.rotation.y += (look - p.head.rotation.y) * blend;
      p.head.rotation.x += (nod - p.head.rotation.x) * blend;
      p.g.rotation.z = Math.sin(phase * 1.5) * 0.009;
      if (p === satya) {
        const tap = talking ? 0 : Math.sin(phase * 15) * 0.046;
        p.arm.rotation.x = p.other.rotation.x = -0.49;
        p.el.rotation.x = -1.06 + tap;
        p.otherElbow.rotation.x = -1.06 - tap;
      } else {
        const gesture = talking ? -1.53 + 0.22 * Math.sin(phase * 4) : p === maa ? -0.29 : -0.99;
        p.arm.rotation.x = -0.2 + 0.035 * Math.sin(phase * 1.5);
        p.el.rotation.x += (gesture - p.el.rotation.x) * blend;
      }
    }
  }
  return { canEnter, floor, action, update, inside, moving };
}
