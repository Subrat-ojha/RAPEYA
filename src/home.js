import * as T from 'three';
import { createFamily } from './family.js';
import wood from './assets/wood_table_001.jpg';
import plaster from './assets/plastered_wall_02.jpg';

export function createHome({ HG, person, bx, cy, M, mesh, ctex }) {
  HG.name = 'Susama Niwas · Home';
  const origin = HG.position.x;
  const signs = [-1, 1],
    moving = [],
    blocks = [];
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
  const photos = import.meta.glob('./assets/home/*.jpg', { eager: true, import: 'default' });
  function finish(name, repeatX = 1, repeatY = 1) {
    const map = loader.load(photos[`./assets/home/${name}.jpg`]);
    map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.anisotropy = 4;
    return M(0xffffff, { map, roughness: 0.68, flatShading: false });
  }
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
    if (s < 0) wall(-1.8, 1.7, 0.16, 1.4);
    wall(1.2 * s, 1.91, 1.04, 0.18);
    box(0.16, 0.52, 2, cream, 1.8 * s, 3.14, 0);
    for (const t of signs) if (s < 0 || t < 0) box(0.21, 2.29, 0.08, teak, 1.8 * s, 1.75, t);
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
  box(1.28, 2.21, 0.018, finish('door'), half, 1.145, -0.05, door);
  for (const x of [0.36, 0.98]) {
    for (const y of [0.56, 1.72]) {
      box(0.54, 0.94, 0.03, oak, x, y, 0.05, door);
      box(0.45, 0.85, 0.02, panel, x, y, 0.075, door);
    }
  }
  for (const s of signs) {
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

  const light = new T.PointLight(0xfff2df, 1.65, 6.5, 1.5);
  light.position.set(-0.35, 2.99, -1.25);
  const stairLight = new T.PointLight(0x426bff, 2.9, 4, 1.5);
  stairLight.position.set(2.56, 2.63, 0.75);
  HG.add(light, stairLight);
  // Three r128 takes linear material colors; the paint samples are sRGB.
  const paint = (hex) => M(new T.Color(hex).convertSRGBToLinear().multiplyScalar(0.6));
  const mint = paint(0x99d46c), sky = paint(0x0089de),
    steel = M(0xc9d2de, { roughness: 0.23, metalness: 0.27 });
  const stone = finish('floor');
  stone.roughness = 0.42;
  stone.bumpMap = stone.map;
  stone.bumpScale = 0.004;
  mesh(new T.PlaneGeometry(10.45, 5.1), stone, 0, 0.608, -0.67, HG).rotation.x = -Math.PI / 2;
  for (const wallPaint of [mint, sky]) {
    wallPaint.bumpMap = stucco;
    wallPaint.bumpScale = 0.012;
  }
  const mural = ctex(512, 512, (g) => {
    g.fillStyle = '#81bded';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#523927';
    for (let i = 0; i < 9; i++) {
      const x = 220 + 22 * Math.sin(i), y = 510 - i * 47, s = i % 2 ? 1 : -1;
      g.lineWidth = 6 - i * 0.5;
      g.beginPath();
      g.moveTo(220 + 22 * Math.sin(i - 1), y + 47);
      g.lineTo(x, y);
      g.quadraticCurveTo(x + s * 72, y, x + s * 110, y - 66);
      g.stroke();
      for (let j = 1; j <= 4; j++) {
        g.fillStyle = j === 4 ? '#ce4347' : '#278149';
        g.beginPath();
        g.ellipse(x + s * 27 * j, y - 4 * j * j, 16, 6, j % 2 ? 0.5 : -0.5, 0, 2 * Math.PI);
        g.fill();
      }
    }
    g.fillStyle = '#132238';
    g.beginPath();
    g.moveTo(370, 110);
    g.lineTo(412, 119);
    g.lineTo(455, 91);
    g.lineTo(416, 131);
    g.fill();
  });
  box(3.5, 0.01, 2.1, M(0xffffff, { map: mural }), 1.7, 3.35, 0.82);
  for (const x of [0.58, 2.9]) cy(0.11, 0.11, 0.025, bulb, x, 3.33, 1.06, HG, 20);
  cy(0.05, 0.05, 0.29, teak, 0, 3.21, -0.3, HG);
  cy(0.15, 0.13, 0.1, brass, 0, 3.05, -0.3, HG);
  for (let i = 0; i < 2; i++) moving.push(bx(1.59, 0.022, 0.13, teak, 0, 3.05, -0.3, HG));
  const damask = finish('pattern', 6, 4);
  const satin = finish('curtain');
  satin.side = T.DoubleSide;
  function curtain(x, y, z, w, h, side) {
    const cloth = new T.PlaneGeometry(w, h, 36, 4);
    const pos = cloth.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = cloth.attributes.uv.getX(i), v = cloth.attributes.uv.getY(i);
      const fold = Math.sin(u * Math.PI * 8 + v * 0.65);
      pos.setXYZ(i, pos.getX(i) + side * (1 - v) * 0.035,
        pos.getY(i) + 0.018 * fold * (1 - v), fold * w * 0.063);
    }
    cloth.computeVertexNormals();
    mesh(cloth, satin, x, y, z, HG).rotation.y = Math.PI;
  }
  for (const s of signs) {
    const x = s * 3.6;
    box(3.34, 2.63, 0.015, s > 0 ? sky : damask, x, 2.09, 2.21);
    box(1.04, 2.63, 0.015, sky, 1.2 * s, 2.09, 1.81);
    box(0.02, 2.63, 2.2, mint, s * 1.71, 2.09, -2.11);
    curtain(s * 0.88, 1.79, 1.72, 0.26, 2.22, s);
    box(1.48, 1.2, 0.05, teak, x, 1.95, 2.19);
    box(1.32, 1.07, 0.03, ink, x, 1.95, 2.15);
    box(1.9, 0.04, 0.04, brass, x, 2.63, 2.02);
    for (const t of signs) {
      box(0.04, 1.08, 0.04, teal, x + t * 0.22, 1.95, 2.11);
      curtain(x + t * 0.55, 1.85, 1.98, 0.76, 1.51, t);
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

  // Facing the front door from indoors, the stairs are on the left (+X).
  box(1.36, 0.37, 0.02, sky, 0, 3.215, 1.81);
  box(0.19, 2.74, 0.42, sky, 1.8, 1.99, 2.01);
  const mahogany = paint(0xa34822), rubber = paint(0x15171f);
  box(0.02, 2.6, 1.23, mint, -1.71, 2.08, 1.62);
  block(1.38, 1.51, 0.83, 0.44);
  box(0.83, 0.78, 0.44, mahogany, 1.38, 1, 1.51);
  mesh(new T.PlaneGeometry(0.81, 0.75), finish('cabinet'), 1.38, 1, 1.285, HG).rotation.y = Math.PI;
  block(2.63, 1.56, 1.55, 0.64);
  box(1.55, 0.13, 0.64, rubber, 2.63, 0.69, 1.56);
  for (const z of [1.28, 1.84]) {
    box(0.06, 1.02, 0.06, rubber, 2.08, 1.25, z).rotation.z = 0.18;
    box(0.45, 0.05, 0.05, rubber, 2.19, 1.72, z);
  }
  box(0.08, 0.25, 0.49, rubber, 1.96, 1.83, 1.56).rotation.z = 0.36;
  block(4.24, 1.04, 1.92, 1.5);
  for (let i = 0; i < 8; i++) {
    const x = 3.4 + i * 0.24, rise = 0.17 * (i + 1);
    box(0.24, rise, 0.76, cream, x, 0.61 + rise / 2, 0.69);
    box(0.25, 0.035, 0.78, ink, x, 0.61 + rise, 0.69);
    box(0.25, 0.18, 0.69, copper, 5.08 - i * 0.24, 1.9 + i * 0.17, 1.49);
    if (i % 3 === 0) cy(0.028, 0.028, 0.84, steel, x, 1.03 + rise, 0.32, HG);
  }
  box(2.32, 0.2, 0.7, cream, 4.24, 2.35, 1.49).rotation.z = -Math.atan2(0.17, 0.24);
  for (const y of [1.57, 1.79, 2.01, 2.23])
    box(2.1, 0.035, 0.035, steel, 4.24, y, 0.32).rotation.z = Math.atan2(0.17, 0.24);
  mesh(new T.SphereGeometry(0.067, 12, 8), steel, 3.4, 1.67, 0.32, HG);
  const flower = new T.IcosahedronGeometry(0.046, 1);
  function pot(x, y, z, finish, blooms) {
    cy(0.071, 0.05, 0.12, finish, x, y + 0.06, z, HG, 12);
    for (const i of [-1, 0, 1]) {
      mesh(flower, teal, x + i * 0.047, y + 0.155, z, HG);
      mesh(flower, blooms, x + i * 0.055, y + (i ? 0.2 : 0.25), z, HG);
    }
  }
  box(0.47, 0.03, 0.25, ivory, 2.94, 2.8, 2.06);
  pot(2.94, 2.82, 2.06, copper, red);
  box(3.3, 0.08, 0.27, mint, -3.56, 2.73, 2.06);
  for (const i of [-2, -1, 0, 1, 2])
    pot(-3.56 + i * 0.65, 2.77, 2.06, [teal, ivory, red, copper, mint][i + 2], mint);

  // Living room: ochre TV wall, shrine and flower racks.
  const ochre = finish('wall');
  ochre.color.setRGB(0.86, 0.4, 0.11);
  ochre.bumpMap = stucco;
  ochre.bumpScale = 0.012;
  box(3.42, 2.61, 0.02, ochre, 0, 2.085, -3.2);
  const tv = -0.28;
  box(1.45, 0.83, 0.07, rubber, tv, 1.93, -3.13);
  const display = finish('screen');
  display.roughness = 0.25;
  mesh(new T.PlaneGeometry(1.41, 0.79), display, tv, 1.93, -3.09, HG);
  box(1.24, 0.045, 0.26, ivory, tv, 1.29, -3.05);
  box(1.17, 0.14, 0.21, teak, tv, 1.2, -3.07);
  const flowers = finish('shelf');
  for (const s of signs) {
    const x = tv + s * 1.04;
    mesh(new T.PlaneGeometry(0.44, 0.84), flowers, x, 1.98, -3.15, HG);
    for (const y of [1.56, 1.82, 2.1]) box(0.45, 0.018, 0.15, ivory, x, y, -3.1);
  }
  box(0.52, 0.39, 0.04, finish('portrait'), tv, 3.1, -3.16);
  box(0.55, 0.37, 0.04, finish('clock'), tv, 2.63, -3.16);
  box(0.18, 0.23, 0.04, ivory, tv - 0.42, 2.63, -3.16);
  box(0.24, 0.1, 0.06, rubber, -1.18, 1.61, -3.04);
  for (const end of [-0.8, -0.54]) {
    const wire = new T.CatmullRomCurve3([
      new T.Vector3(-1.18, 1.6, -3.01), new T.Vector3(-1.08, 1.31, -3.06),
      new T.Vector3(end, 1.35, -3.09), new T.Vector3(end, 1.55, -3.14),
    ]);
    mesh(new T.TubeGeometry(wire, 18, 0.005, 5), rubber, 0, 0, 0, HG);
  }

  // Recessed washstand on the right, looking toward the TV.
  block(1.43, -1.89, 0.58, 1.38);
  for (const s of signs)
    box(0.58, 0.78, 0.11, mint, 1.43, 1, -1.89 + s * 0.64);
  box(0.58, 0.46, 1.24, mint, 1.43, 3.1, -1.89);
  const tiles = finish('tile', 1, 5);
  tiles.bumpMap = tiles.map;
  tiles.bumpScale = 0.008;
  box(0.025, 1.45, 1.18, tiles, 1.68, 2.14, -1.89);
  const mirror = ctex(128, 128, (g) => {
    const reflection = g.createLinearGradient(0, 0, 124, 26);
    reflection.addColorStop(0, '#405039');
    reflection.addColorStop(0.39, '#92ad6e');
    reflection.addColorStop(0.41, '#363736');
    reflection.addColorStop(0.5, '#8a8786');
    reflection.addColorStop(1, '#ddd4bd');
    g.fillStyle = reflection;
    g.fillRect(0, 0, 128, 128);
  });
  box(0.045, 0.85, 0.73, M(0xbec7cf, { map: mirror, roughness: 0.13 }), 1.64, 2.15, -1.89);
  box(0.6, 0.06, 1.2, rubber, 1.41, 1.39, -1.89);
  const porcelain = M(0xffffff, { side: T.DoubleSide, roughness: 0.22 });
  const bowl = mesh(new T.SphereGeometry(0.24, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), porcelain, 1.38, 1.58, -1.89, HG);
  bowl.scale.set(0.93, 0.72, 1.24);
  cy(0.025, 0.025, 0.28, steel, 1.62, 1.56, -1.89, HG);
  box(0.17, 0.035, 0.035, steel, 1.55, 1.7, -1.89);
  cy(0.033, 0.033, 0.52, ivory, 1.38, 1.12, -1.89, HG);

  const table = group('Glass and pebble tea table', -0.58, 0.61, -1.47);
  block(-0.58, -1.47, 0.65, 1.13);
  box(0.55, 0.06, 1, teak, 0, 0.4, 0, table);
  for (const s of signs) {
    box(0.05, 0.08, 1, oak, s * 0.26, 0.45, 0, table);
    box(0.5, 0.08, 0.05, oak, 0, 0.45, s * 0.48, table);
    for (const t of signs) box(0.07, 0.49, 0.07, oak, s * 0.22, 0.245, t * 0.42, table);
  }
  const stones = finish('stones');
  stones.bumpMap = stones.map;
  stones.bumpScale = 0.015;
  mesh(new T.PlaneGeometry(0.48, 0.92), stones, 0, 0.472, 0, table).rotation.x = -Math.PI / 2;
  box(0.65, 0.015, 1.13, M(0xb9f7fa, { transparent: true, opacity: 0.12, roughness: 0.12 }), 0, 0.51, 0, table);
  cy(0.065, 0.047, 0.1, copper, -0.58, 1.182, -1.86, HG);
  const chair = group('Black armchair', -1.39, 0.61, -1.47);
  chair.rotation.y = Math.PI / 2;
  block(-1.39, -1.47, 0.5, 0.55);
  const plastic = paint(0x251e24);
  plastic.roughness = 0.36;
  box(0.53, 0.055, 0.49, plastic, 0, 0.43, 0, chair);
  for (const s of signs) {
    for (const t of signs) {
      const leg = cy(0.028, 0.017, 0.44, plastic, s * 0.232, 0.22, t * 0.206, chair, 10);
      leg.rotation.set(-t * 0.12, 0, s * 0.07);
    }
    const arm = new T.CatmullRomCurve3([
      new T.Vector3(s * 0.24, 0.44, 0.18), new T.Vector3(s * 0.24, 0.64, 0.16),
      new T.Vector3(s * 0.24, 0.66, -0.16), new T.Vector3(s * 0.24, 0.74, -0.25),
    ]);
    mesh(new T.TubeGeometry(arm, 16, 0.026, 8), plastic, 0, 0, 0, chair);
  }
  for (let i = -3; i <= 3; i++)
    box(0.055, 0.52, 0.026, plastic, i * 0.07, 0.7, -0.24, chair).rotation.x = -0.16;
  box(0.53, 0.06, 0.04, plastic, 0, 0.96, -0.28, chair);
  const desk = group('Satyabrata’s desk', -3.58, 0.6, 0.89);
  block(-3.58, 1.16, 1.38, 1.36);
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

  const lounge = group('Debabarata & Suchismita’s room', -3.58, 0.6, -2.27);
  block(-3.58, -2.27, 3.05, 1.23);
  box(3.05, 0.29, 0.87, teak, 0, 0.2, 0, lounge);
  box(3.05, 0.73, 0.17, teal, 0, 0.65, -0.36, lounge);
  for (const s of signs) box(0.14, 0.47, 0.86, teak, s * 1.46, 0.46, 0, lounge);
  for (const x of [-0.92, 0, 0.92]) box(0.89, 0.13, 0.7, teal, x, 0.4, 0.07, lounge);
  const bed = group('Subrat’s room', 4.49, 0.6, -1.9);
  block(4.49, -1.9, 1.34, 2.37);
  box(1.34, 0.32, 2.37, teak, 0, 0.21, 0, bed);
  box(1.34, 0.89, 0.12, oak, 0, 0.52, -1.13, bed);
  box(1.3, 0.19, 2.21, ivory, 0, 0.455, 0, bed);
  box(0.87, 0.13, 0.41, cream, 0, 0.61, -0.76, bed);
  box(1.32, 0.08, 1.44, blue, 0, 0.57, 0.4, bed);
  for (const z of [-0.24, -0.18, 0.92, 0.98]) box(1.33, 0.012, 0.031, ivory, 0, 0.613, z, bed);
  const family = createFamily(person, origin);
  const stove = group('Cooking corner', 2.9, 0.6, -2.84);
  block(2.9, -2.84, 1.32, 0.55);
  box(1.32, 0.8, 0.55, oak, 0, 0.4, 0, stove);
  box(1.38, 0.06, 0.59, ink, 0, 0.83, 0, stove);
  cy(0.19, 0.15, 0.18, brass, 0, 0.95, 0, stove, 24);
  cy(0.17, 0.17, 0.02, M(0xe6a334), 0, 1.03, 0, stove, 24);
  const drawing = group('Sketchbook', 0, 0, 0, family.niece.p.torso);
  box(0.43, 0.026, 0.31, ivory, 0, 0.09, 0.36, drawing);
  for (let i = -1; i <= 1; i++) box(0.11, 0.006, 0.035, blue, i * 0.1, 0.107, 0.36 + i * 0.07, drawing);
  const ball = mesh(new T.SphereGeometry(0.105, 12, 8), M(0xb62d20), -4.63, 0.8, 0.48, HG);
  moving.push(ball);
  let automatic = false, crossing = false;
  function admit() {
    crossing = true;
    if (!target) {
      automatic = true;
      target = Math.PI / 2;
    }
    return door.rotation.y === target;
  }
  function release() {
    crossing = false;
    if (automatic) target = 0;
    automatic = false;
  }

  function action(x, z) {
    if (!inside(x, z) && (z < doorZ || z > 4)) return null;
    x -= origin;
    if (Math.abs(x) < 1.36 && Math.abs(z - doorZ) < 2.02) {
      if (crossing || target !== door.rotation.y) return null;
      return {
        label: target ? 'Close front door' : 'Open front door',
        run() {
          if (target && inSwing(x, z)) return 'Step clear of the door first.';
          target = target ? 0 : ((z > doorZ ? 1 : -1) * Math.PI) / 2;
          return target ? 'Welcome home, Subrat.' : 'Front door closed.';
        },
      };
    }
    return family.action(x, z);
  }

  function update(t, dt, sim) {
    door.rotation.y += T.MathUtils.clamp(target - door.rotation.y, -dt * 3.6, dt * 3.6);
    moving[0].rotation.y = t * 2.8;
    moving[1].rotation.y = t * 2.8 + Math.PI / 2;
    family.update(t, dt, sim);
    drawing.visible = family.niece.task === 'draw';
    ball.visible = family.niece.task === 'play';
    ball.position.y = 0.72 + Math.abs(Math.sin(t * 3.7)) * 0.56;
    ball.position.z = 0.46 + (family.niece.responding ? Math.abs(Math.sin(t * 2)) : 0);
    light.intensity = sim.power * (1.65 - sim.daylight);
    stairLight.intensity = sim.power * (2.9 - sim.daylight * 2);
  }
  return { canEnter, floor, action, update, inside, moving, admit, release, family };
}
