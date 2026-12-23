import * as T from 'three';
import { createFire } from 'fireyjs/fire';
import { R, sc, cam, batch, models } from './rendering.js';
import { createCelebrations } from './celebrations.js';
import createWater from './pond.js';
import { createPlanting } from './planting.js';
import { addDetails } from './buildings.js';
import { createNight } from './night.js';
import { createRide, makeVehicle } from './ride.js';
import { createScorpio } from './scorpio.js';
import { createHome } from './home.js';
import { addRadhakrishna } from './radhakrishna.js';
import { homeX, drivewayX } from './housePlan.js';
import { createActivities } from './activities.js';
import soil from './assets/brown_mud_leaves_01.jpg';
import lampUrl from './assets/lantern.glb?url&inline';
import { addSettlements, basudeb, gramadebati, padmabati, radha, shiv, north, south } from './geography.js';
import { addLandscape } from './landscape.js';
import { addCountryside } from './countryside.js';
import { roads, addRoads } from './roads.js';
import { createCommunity } from './social.js';
import { gesture } from './gestures.js';
import { human, updateFaces } from './human.js';
import { sim, tick, displayDay } from './clock.js';
import { createShop } from './shop.js';
import { shifts } from './shifts.js';
import { createAtmosphere } from './atmosphere.js';
import { createCrowd } from './crowd.js';
import { bank as PP, inPond, waterLevel } from './swim.js';
import { createReef } from './reef.js';
import { createFish } from './fish.js';
import fishUrl from 'animajs/assets/animals-freshwater-far.glb?url&inline';
import { beforeMeshes, loading } from './loading.js';
await beforeMeshes(3, 'Building homes and roads…');
const BL = [
  [30.9, 42.3, 11, 8, 3.6, 12167562, 9274740, 0],
  [-8.8, 52.2, 6, 11, 3.4, 9078416, 3880256, 1],
  [-18.7, 50.5, 10, 10, 4, 13220000, 8010544, 0],
  [-17.3, 37.0, 5, 6, 3.4, 15261896, 14208948, 0],
  [-23.0, 26.2, 9, 6, 4.4, 13214330, 9062965, 3],
  [...padmabati, 8, 6.5, 3.5, 0xe2dbbf, 0x677e85, 0],
  [...gramadebati, 4.4, 4.2, 2.9, 0xf2cb88, 0xab3922, 2],
  [-10.2, -14.5, 7, 7, 2.8, 9206632, 4866112, 0],
  [-17.2, -8.5, 4, 8, 3, 11052186, 9407622, 0],
  [-31.1, -14.0, 9, 9, 3.2, 12162938, 11043690, 0],
  [-54.5, 2.6, 8, 6, 3, 11569776, 9058858, 1],
  [-70.0, 1.8, 7, 6, 3, 13617338, 14210768, 0],
  [54.5, -30.6, 6, 6, 2.6, 9073240, 5914672, 1],
  [1.2, -26.8, 8, 5, 2.6, 8021072, 4864554, 1],
  [...basudeb, 9, 8, 4.1, 0xe6c991, 0xa24923, 2],
  [...north, 8, 6, 3.4, 0xdfc09d, 0x805246, 1],
  [...south, 8, 7, 3.6, 0xe6d4b0, 0x8b6d54, 0],
];
const windows = [],
  lil = [],
  clear = (x, z, m) =>
    !(x > 3.8 - m && x < homeX + 9.8 + m && z > -9.4 - m && z < 6.5 + m) &&
    !(x > -25 && x < -15 && z > -1 && z < 7) &&
    !(x > 3 && x < 22 && z > -24 && z < -3) &&
    BL.every((b) => Math.abs(x - b[0]) > b[2] / 2 + m || Math.abs(z - b[1]) > b[3] / 2 + m);
const RP = [
  [40, 9.5],
  [20, 9.5],
  [-12, 9.3],
  [-25, 6.6],
  [-38, 2.4],
];
const segments = [RP, ...roads].flatMap((route) =>
  route.slice(1).map(([x, z], i) => {
    const [ax, az] = route[i],
      dx = x - ax,
      dz = z - az;
    return { ax, az, dx, dz, lengthSq: dx * dx + dz * dz };
  }),
);
function nearRoad(x, z, m) {
  for (const { ax, az, dx, dz, lengthSq } of segments) {
    const u = T.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1);
    if ((x - ax - dx * u) ** 2 + (z - az - dz * u) ** 2 < m * m) return true;
  }
  return false;
}
let seed = 11;
const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const M = (c, o = {}) =>
  new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9, flatShading: true }, o));
function mesh(g, m, x, y, z, p) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  (p || sc).add(o);
  return o;
}
const bx = (w, h, d, m, x, y, z, p) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z, p);
const cy = (a, b, h, m, x, y, z, p, s) => mesh(new T.CylinderGeometry(a, b, h, s || 8), m, x, y, z, p);
function ctex(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const glowT = ctex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
const glow = (col, s, x, y, z) => {
  const p = new T.Sprite(
    new T.SpriteMaterial({
      map: glowT,
      color: col,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  p.scale.set(s, s, 1);
  p.position.set(x, y, z);
  sc.add(p);
  return p;
};

// The lab sun follows Rapeya’s village clock.
const fill = new T.HemisphereLight(0x3a4f8a, 0x1a120a, 0.5);
sc.add(fill);
const softFill = new T.DirectionalLight(0xaec4ff, 0.28);
softFill.position.set(-8, 18, 22);
sc.add(softFill);
const moonL = new T.DirectionalLight(0x8fa8ff, 0.8);
moonL.position.set(14, 42, -90);
moonL.castShadow = true;
moonL.shadow.mapSize.set(1024, 1024);
moonL.shadow.camera.layers.enable(1); // Trees outside the view still cast into it.
Object.assign(moonL.shadow.camera, { left: -38, right: 38, top: 35, bottom: -35, near: 1, far: 180 });
moonL.shadow.bias = -0.0004;
sc.add(moonL);
const moon = mesh(
  new T.SphereGeometry(3, 24, 16),
  null,
  14,
  42,
  -90,
);
moon.castShadow = moon.receiveShadow = false;
const halo = glow(0x9db4ff, 30, 14, 42, -89);
const bulbL = new T.PointLight(0xffb44a, 2, 32, 2);
bulbL.position.set(0, 3.1, 1.3);
sc.add(bulbL);
const bulb = mesh(
  new T.SphereGeometry(0.13, 12, 8),
  new T.MeshBasicMaterial({ color: 0xfff1b0 }),
  0,
  3.1,
  1.3,
);
bulb.castShadow = false;

// stars
{
  const p = [];
  for (let i = 0; i < 900; i++) {
    const a = sr() * 6.283,
      e = 0.05 + sr() * 1.3;
    p.push(Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180, Math.sin(a) * Math.cos(e) * 180);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  var stars = new T.Points(g, null);
  sc.add(stars);
}

// sky dome with faint Milky Way, drifting moonlit clouds
const skyT = ctex(1024, 512, (g, w, h) => {
  const r = g.createLinearGradient(0, 0, 0, h);
  r.addColorStop(0, '#03050d');
  r.addColorStop(0.55, '#0a1530');
  r.addColorStop(0.82, '#1b2c52');
  r.addColorStop(1, '#2a3a5c');
  g.fillStyle = r;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) {
    const x = sr() * w,
      y = sr() * h * 0.65,
      b = Math.abs((((y + x * 0.25) % h) / h) * 3.2 - 1);
    g.fillStyle = `rgba(180,200,255,${Math.max(0, 0.08 - b * 0.05)})`;
    g.fillRect(x, y, 2 + sr() * 3, 2);
  }
});
// Preserve the village's seed sequence after replacing the 40 cloud puffs and nine sprites.
for (let i = 0; i < 40 * 3 + 9 * 2; i++) sr();
// ground, road
{
  const pth = mesh(new T.PlaneGeometry(3, 6), M(0x3a2c1e, { flatShading: false }), 0, 0.025, 6);
  pth.rotation.x = -Math.PI / 2;
  pth.castShadow = false;
}
const gt = new T.TextureLoader().load(soil);
gt.colorSpace = T.SRGBColorSpace;
gt.wrapS = gt.wrapT = T.RepeatWrapping;
gt.repeat.set(300, 300);
const gr = mesh(new T.PlaneGeometry(2400, 2400), M(0xffffff, { map: gt, flatShading: false }), 0, 0, 0);
gr.rotation.x = -Math.PI / 2;
gr.castShadow = false;
// Let opaque buildings, roads and vegetation reject covered ground before shading it.
gr.renderOrder = 900;
for (let i = 0; i < 120; i++) {
  const s = 0.014 + sr() * 0.04;
  const stone = mesh(new T.IcosahedronGeometry(s), M(i % 2 ? 0x826951 : 0x645343),
    -40 + sr() * 80, .025, 9.5 + (i % 2 ? 1 : -1) * (1.48 + sr() * .62));
  stone.scale.y = .46;
  stone.castShadow = false;
}

// Pond and reeds
const pg = new T.ShapeGeometry(new T.Shape(PP.map((p) => new T.Vector2(p[0], -p[1]))));
const water = createWater(pg);
sc.add(water.pond);
PP.forEach((a, i) => {
  const b = PP[(i + 1) % PP.length],
    dx = b[0] - a[0],
    dz = b[1] - a[1];
  bx(
    Math.hypot(dx, dz) + 0.3,
    0.12,
    0.45,
    M(0x3a2c1e),
    (a[0] + b[0]) / 2,
    0.06,
    (a[1] + b[1]) / 2,
  ).rotation.y = -Math.atan2(dz, dx);
});
for (let n = 0; n < 45; ) {
  const x = 6 + sr() * 33,
    z = 13 + sr() * 24;
  if (!inPond(x, z) || !inPond(x + 0.8, z) || !inPond(x - 0.8, z)) continue;
  lil.push([x, z]);
  n++;
}
// pond ripples and low mist
const rip = [0, 1, 2].map((i) => {
  const m = new T.Mesh(
    new T.RingGeometry(0.9, 1, 40),
    new T.MeshBasicMaterial({
      color: 0xbcd0ff,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(15 + i * 7, 0.105, 19 + i * 3);
  sc.add(m);
  return m;
});
const mistT = ctex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(150,175,220,.5)');
  r.addColorStop(1, 'rgba(150,175,220,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});
const mist = [...Array(14)].map(() => {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: mistT,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      fog: false,
    }),
  );
  s.scale.set(7, 2.2, 1);
  s.position.set(10 + sr() * 25, 0.7, 15 + sr() * 14);
  s.userData = { x: s.position.x, p: sr() * 6 };
  sc.add(s);
  return s;
});
// shop
const wood = M(0x5a3d20),
  mud = M(0x4a3626),
  tile = M(0x3a2a1c);
bx(7.6, 0.3, 4.8, M(0x3a3028), 0, 0.15, 0);
bx(7, 3.2, 0.25, mud, 0, 1.9, -2.1);
bx(0.25, 3.2, 3, mud, -3.5, 1.9, -0.6);
bx(0.25, 0.95, 1.2, mud, -3.5, 3.025, 1.5);
bx(0.25, 3.2, 4.2, mud, 3.5, 1.9, 0);
bx(7.2, 0.6, 0.25, wood, 0, 3.2, 2.1);
[-3.45, 3.45].forEach((x) => bx(0.25, 3.2, 0.25, wood, x, 1.9, 2.1));
bx(5.6, 1, 0.8, wood, 0, 0.8, 1.5);
bx(5.8, 0.08, 1, M(0x7a5530), 0, 1.34, 1.5);
const a = 0.38;
bx(4.3, 0.16, 5.8, tile, -1.95, 3.95, 0.2).rotation.z = a;
bx(4.3, 0.16, 5.8, tile, 1.95, 3.95, 0.2).rotation.z = -a;
{
  const s = new T.Shape();
  s.moveTo(-3.8, 3.5);
  s.lineTo(3.8, 3.5);
  s.lineTo(0, 4.75);
  const m = mesh(new T.ShapeGeometry(s), M(0x4a3626, { side: T.DoubleSide }), 0, 0, 2.1);
  m.castShadow = false;
}
const txt = (t, bg, fg, w, h, f) =>
  ctex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold ' + f + 'px Georgia';
    t.split('|').forEach((l, i, a) => g.fillText(l, w / 2, (h * (i + 0.5)) / a.length, w - 12));
  });
const lit = (t, w, h, x, y, z) => {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t }));
  m.position.set(x, y, z);
  sc.add(m);
};
lit(
  txt('SANKARSAN|GROCERY & STATIONERY STORE', '#f6e7b0', '#8a1f16', 1024, 200, 70),
  4.6,
  0.9,
  0,
  3.85,
  2.32,
);
lit(
  txt('Rice  Dal  Oil|Spices  Snacks', '#1f5a34', '#fff2c8', 384, 128, 42),
  1.7,
  0.55,
  -2.4,
  3.15,
  2.26,
);
lit(txt('Books  Pens|School items', '#1d3f7a', '#fff2c8', 384, 128, 42), 1.7, 0.55, 2.4, 3.15, 2.26);
const C = [0xd9483b, 0x2f7fd9, 0xf0c22c, 0x3fae5a, 0xb04ac0, 0xf07a1c],
  cols = C.map((c) =>
    M(c, { roughness: 0.5, flatShading: false, emissive: c, emissiveIntensity: 0.12 }),
  ),
  white = M(0xf2efe2),
  steel = M(0xb8bcc0, { metalness: 0.7, roughness: 0.35 });
const glass = new T.MeshStandardMaterial({
  color: 0xdff4ff,
  transparent: true,
  opacity: 0.3,
  roughness: 0.05,
  metalness: 0.2,
  depthWrite: false,
});
const jars = new T.InstancedMesh(new T.CylinderGeometry(.13, .13, .3, 14), glass, 12);
jars.count = 0;
jars.receiveShadow = true;
jars.userData.pickable = true;
sc.add(jars);
const jarMatrix = new T.Matrix4();
const jar = (x, y, z, c) => {
  cy(0.11, 0.11, 0.2, M(c, { flatShading: false }), x, y + 0.11, z, sc, 12);
  jars.setMatrixAt(jars.count++, jarMatrix.makeTranslation(x, y + .15, z));
  cy(0.09, 0.09, 0.05, cols[0], x, y + 0.32, z, sc, 12);
};
const packs = ['CHIPS', 'ATTA', 'TEA', 'SOAP', 'SALT', 'BISCUIT'].map(
  (t, i) =>
    new T.MeshStandardMaterial({
      map: txt(t, '#' + C[i].toString(16).padStart(6, '0'), '#fff', 128, 160, 30),
      emissive: 0x221a10,
    }),
);
[0.62, 1.28, 1.94, 2.55].forEach((y) => {
  bx(6.7, 0.05, 0.55, wood, 0, y, -1.7);
});
[-3.35, 0.05, 3.35].forEach((x) => bx(0.07, 2.6, 0.55, wood, x, 1.6, -1.7));
// grocery side
for (let k = 0; k < 9; k++) {
  const x = -3.1 + k * 0.36;
  jar(x, 1.97, -1.65, [0xf2ead0, 0xd99a1c, 0xa8321c, 0x7a5a2a, 0x5a7a2a][k % 5]);
  bx(0.28, 0.4, 0.16, packs[(k + 2) % 6], x, 1.51, -1.6);
  const c = cols[k % 6];
  cy(0.07, 0.09, 0.34, c, x, 0.82, -1.6, sc, 10);
  cy(0.03, 0.03, 0.1, white, x, 1.04, -1.6, sc, 8);
  cy(0.13, 0.13, 0.24, steel, x, 2.7, -1.65, sc, 12);
  cy(0.135, 0.135, 0.12, c, x, 2.7, -1.65, sc, 12);
}
// stationery side: notebooks, pen cups, chart rolls, boxes
for (let k = 0; k < 7; k++) {
  const x = 0.42 + k * 0.43;
  for (let j = 0; j < 6; j++) {
    const y = 0.67 + j * 0.075;
    bx(0.34, 0.03, 0.3, cols[(j + k) % 6], x, y + 0.045, -1.62);
    bx(0.32, 0.035, 0.28, white, x, y + 0.012, -1.61);
  }
  cy(0.1, 0.08, 0.2, cols[(k + 3) % 6], x, 1.41, -1.6, sc, 10);
  for (let j = 0; j < 7; j++) {
    const q = cy(
      0.011,
      0.011,
      0.3,
      cols[(j + k) % 6],
      x + (j - 3) * 0.022,
      1.58,
      -1.6 + sr() * 0.05,
      sc,
      5,
    );
    q.rotation.z = (j - 3) * -0.07;
  }
  bx(0.3, 0.44, 0.05, cols[(k + 1) % 6], x, 2.2, -1.72);
  bx(0.2, 0.12, 0.02, white, x, 2.25, -1.69);
  const r = cy(0.065, 0.065, 0.55, cols[(k + 2) % 6], x, 2.66, -1.6, sc, 10);
  r.rotation.z = 1.57;
  r.scale.y = 0.65;
}
// counter: toffee jars, weighing scale, books, pens
[-2.55, -2.2, -1.85].forEach((x, i) => jar(x, 1.38, 1.55, C[i * 2]));
bx(0.5, 0.16, 0.36, cols[0], -1.05, 1.46, 1.5);
cy(0.23, 0.2, 0.05, steel, -1.05, 1.58, 1.5, sc, 20);
lit(txt('0.500 kg', '#0a1a0a', '#6dff7a', 128, 48, 26), 0.28, 0.09, -1.05, 1.46, 1.69);
for (let k = 0; k < 3; k++)
  for (let j = 0; j < 4 + k; j++) {
    bx(0.34, 0.035, 0.42, cols[(k * 2 + j) % 6], 1.35 + k * 0.42, 1.4 + j * 0.04, 1.5);
  }
cy(0.09, 0.07, 0.18, steel, 2.72, 1.47, 1.55, sc, 10);
for (let j = 0; j < 8; j++)
  cy(0.01, 0.01, 0.26, cols[j % 6], 2.72 + (j - 4) * 0.018, 1.62, 1.55, sc, 5).rotation.z =
    (j - 4) * -0.08;
// hanging sachet strips
[-3.15, -2.85, -2.55, 2.55, 2.85, 3.15].forEach((x, i) => {
  for (let j = 0; j < 8; j++) {
    const q = bx(0.2, 0.14, 0.025, cols[(i + (j >> 2)) % 6], x, 2.82 - j * 0.155, 2.25);
    q.rotation.z = (sr() - 0.5) * 0.15;
    bx(0.1, 0.05, 0.03, white, x, 2.82 - j * 0.155, 2.25);
  }
});
// open sacks and vegetable basket out front
const sack = (x, z, c, n) => {
  const m = M(0xb89a62, { flatShading: false });
  cy(0.3, 0.26, 0.55, m, x, 0.28, z, sc, 14);
  mesh(new T.TorusGeometry(0.3, 0.045, 8, 18), m, x, 0.56, z).rotation.x = 1.57;
  const h = mesh(new T.SphereGeometry(0.28, 14, 8, 0, 6.283, 0, 1.57), M(c), x, 0.53, z);
  h.scale.y = 0.5;
  if (n) lit(txt(n, '#f2e6c0', '#3a1f10', 128, 56, 30), 0.34, 0.15, x, 0.3, z + 0.31);
};
sack(2.35, 2.65, 0xf4efdc, 'RICE');
sack(3.02, 2.65, 0xe0a81c, 'DAL');
sack(2.7, 3.25, 0xb02a18, 'CHILLI');
sack(3.4, 3.2, 0xe8b800, 'HALDI');
[
  [-3, 0x8a3a6a],
  [-2.35, 0xa87a42],
].forEach((v) => {
  cy(0.32, 0.25, 0.2, M(0x8a6a2a), v[0], 0.4, 2.6, sc, 14);
  for (let i = 0; i < 22; i++)
    mesh(
      new T.SphereGeometry(0.075, 8, 6),
      M(v[1], { flatShading: false }),
      v[0] + (sr() - 0.5) * 0.4,
      0.52 + sr() * 0.1,
      2.6 + (sr() - 0.5) * 0.4,
    );
});
bx(2.6, 0.06, 0.08, new T.MeshBasicMaterial({ color: 0xf4faff }), 0, 2.95, 1.9);
{
  const l = new T.PointLight(0xfff0d8, 0.9, 6, 2);
  l.position.set(0, 2.75, 0.2);
  sc.add(l);
}
{
  const garland = new T.InstancedMesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial(), 34);
  const matrix = new T.Matrix4(), tint = new T.Color();
  for (let k = 0; k < garland.count; k++) {
    const t = k / 33;
    garland.setMatrixAt(k, matrix.makeTranslation(-3.5 + t * 7, 3.45 - Math.sin(t * Math.PI * 4) ** 2 * 0.12, 2.34));
    garland.setColorAt(k, tint.setHex(k % 3 ? 0xf08a1c : 0xf5c431));
  }
  garland.userData.pickable = true;
  garland.castShadow = garland.receiveShadow = true;
  sc.add(garland);
}
// bench & stool
bx(3.8, 0.1, 0.5, wood, -1.6, 0.48, 3.4);
[-3.3, 0.1].forEach((x) => bx(0.1, 0.48, 0.4, wood, x, 0.24, 3.4));
cy(0.25, 0.25, 0.4, wood, 1.7, 0.2, 3.55, sc, 10);

// dog, kerosene lantern
const dog = new T.Group();
dog.position.set(-4.7, 0.18, 3.9);
dog.rotation.y = 0.8;
sc.add(dog);
{
  const m = M(0x6a5236, { flatShading: false });
  var dogB = mesh(new T.SphereGeometry(0.3, 10, 8), m, 0, 0, 0, dog);
  dogB.scale.set(1.6, 0.7, 0.9);
  mesh(new T.SphereGeometry(0.15, 8, 6), m, 0.42, -0.02, 0.05, dog);
  bx(0.05, 0.12, 0.08, M(0x3a2c1c), 0.46, 0.12, 0.12, dog);
  mesh(new T.CylinderGeometry(0.03, 0.02, 0.3, 5), m, -0.5, 0.05, 0, dog).rotation.z = 1.2;
}
// Side-by-side parking between the shop plinth and the guest entrance.
const driveway = new T.Group();
driveway.name = 'Susama Niwas · driveway';
driveway.position.x = drivewayX;
sc.add(driveway);
bx(5.6, .06, 12, M(0x999589), 0, 0, .6, driveway);
for (const [z, depth] of [[-6.56, 5.32], [-.1, 5]])
  bx(.035, 2.8, depth, M(0x16bfb9), 2.78, 2, z, driveway);
bx(.5, .3, 1.3, M(0x999589), 2.55, .15, -3.25, driveway);
const gatePaint = M(0xe1ad32);
for (const x of [-2.7, 2.7]) {
  for (const y of [0.12, 1.72]) bx(0.06, 0.06, 1.05, gatePaint, x, y, 5.85, driveway);
  for (let i = 0; i <= 8; i++)
    bx(0.035, 1.6, 0.035, gatePaint, x, 0.92, 5.34 + i * 0.128, driveway);
}
export const homeVehicles = [
  { ...makeVehicle('bike'), kind: 'bike', label: 'Ride bike', width: .43, length: 1.07 },
  { ...createScorpio(), kind: 'scorpio', label: 'Drive Scorpio', width: .97, length: 2.3 },
];
const [{root: bike}, {root: scorpio}] = homeVehicles;
bike.name = 'Royal Enfield · Susama Niwas parking';
bike.position.set(drivewayX + 1.28, .03, 1.7);
scorpio.position.set(drivewayX - 1.28, .03, .6);
bike.rotation.y = scorpio.rotation.y = Math.PI;
sc.add(bike, scorpio);
for (const car of homeVehicles) {
  car.distance = (x, z) => {
    const { position, rotation } = car.root;
    const dx = x - position.x, dz = z - position.z;
    if (Math.abs(dx) > 5 || Math.abs(dz) > 5) return Infinity;
    const c = Math.cos(rotation.y), s = Math.sin(rotation.y);
    return Math.hypot(Math.max(0, Math.abs(dx*c - dz*s) - car.width),
      Math.max(0, Math.abs(dx*s + dz*c) - car.length));
  };
}
const contact = new T.MeshBasicMaterial({
  map: ctex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#000');
    r.addColorStop(.59, '#000d');
    r.addColorStop(1, '#0000');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }),
  transparent: true, depthWrite: false,
});
for (const vehicle of [bike, scorpio]) {
  const shadow = new T.Mesh(new T.PlaneGeometry(vehicle === bike ? 1.45 : 3, vehicle === bike ? 3.3 : 6), contact);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  vehicle.add(shadow);
}
cy(
  0.07,
  0.07,
  0.22,
  M(0xffcf70, { emissive: 0xff9a30, emissiveIntensity: 1.2 }),
  -3.7,
  0.14,
  4.5,
  sc,
  8,
);
{
  const l = new T.PointLight(0xff9a3a, 0.7, 7, 2);
  l.position.set(-3.7, 0.5, 4.5);
  sc.add(l);
}
// people
const P = [];
function person(x, z, ry, o) {
  const rig = human({ ...o, variant: P.length });
  rig.g.position.set(x, 0, z);
  rig.g.rotation.y = ry;
  sc.add(rig.g);
  const cup = !o.cook && !o.act ? cy(.035,.03,.085,M(0xe6aa46,{emissive:0x8a5a10}),0,-.32,.04,rig.el,8) : null;
  const stm = cup ? [0, 1, 2].map(() => {
    const q = new T.Sprite(
      new T.SpriteMaterial({
        map: glowT,
        color: 0xdde6f0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    q.scale.set(0.1, 0.1, 1);
    cup.add(q);
    return q;
  }) : null;
  const o2 = {
    ...rig,
    stm,
    ph: sr() * 6,
    cook: o.cook,
    act: o.act,
    sit: !!o.sit,
    path: o.path,
    d: 0,
    cup,
  };
  P.push(o2);
  return o2;
}
const px = [
  [-2.7, 3.49, 0.5, 1, 0x7a4a2a, 0xc9b78a, 0x8a5a3a],
  [-1.6, 3.49, 0.15, 1, 0x3f5a7a, 0x8a2f2a, 0x7b4e32],
  [-0.5, 3.49, -0.3, 1, 0x5a3f6a, 0xd9d2bd, 0x936040],
  [1.7, 3.55, -0.5, 1, 0x2f6a55, 0xb8863a, 0x85563a],
  [3.2, 4.4, -0.8, 0, 0x7a2f2f, 0xa9b8c9, 0x8d5c3c],
];
px.forEach((p, i) =>
  person(p[0], p[1], p[2], { sit: p[3], seat: i < 3 ? 0.53 : 0.4, lg: p[4], sh: p[5], sk: p[6] }),
);
const keeper = person(0.6, 0.8, 0.1, { act: 'keeper', lg: 0x4a3a2a, sh: 0x8a2f2a, sk: 0x7b4e32 });
keeper.g.name = 'Sankarsan Ojha';

// Pedestrians can leave their routines to interact; the pot carrier keeps her hands busy.
const pedestrians = [
  [-18, 8, 0x3f5a7a],
  [16, 9, 0x2f6a55],
  [-2, 6, 0xd65232],
  [-0.8, 6.3, 0x487b68],
  [1.7, 7, 0xe2ab43],
  [3, 7.2, 0x713e68],
  [-9, 7, 0x466a91],
  [-10, 7.6, 0xb87130],
].map(([x, z, sh], i) =>
  person(x, z, 0, {
    act: 'social',
    child: i === 2 || i === 5,
    sh,
    lg: i % 2 ? 0x38475b : 0xe1c9a2,
    sk: i % 3 ? 0x8d5c3c : 0x754225,
    w: i % 3 === 1,
  }),
);
pedestrians[2].g.scale.setScalar(0.81);
pedestrians[5].g.scale.setScalar(0.77);
const pot = person(19, 11.9, 0, {
  act: 'pot',
  lg: 0xd07a1a,
  sh: 0x8a2f4a,
  sk: 0x85563a,
  w: 1,
});
{
  const b = mesh(
    new T.SphereGeometry(0.16, 14, 10),
    M(0xb8862f, { metalness: 0.6, roughness: 0.35, flatShading: false }),
    0,
    0.276,
    0,
    pot.head,
  );
  cy(0.07, 0.09, 0.09, b.material, 0, 0.446, 0, pot.head, 12);
}
person(40.3, 29, Math.PI / 2, { act: 'pray', lg: 0xe8d27a, sh: 0x85563a, sk: 0x85563a, towel: 1 });
const sw = person(gramadebati[0] - 2.7, gramadebati[1] - 3.6, -.6, { act: 'sweep', lg: 0x2f6a8a, sh: 0x8a3a6a, sk: 0x7b4e32, w: 1 });
cy(0.015, 0.015, 1.1, M(0x8a6a3a), 0.1, 0.6, 0.45, sw.g, 6).rotation.x = -0.6;
mesh(new T.ConeGeometry(0.14, 0.35, 8), M(0x9a8a3a), 0.1, 0.17, 0.76, sw.g);
// The watering shift starts on the street side of the garden wall, clear of the gate.
person(homeX + 4.45, 7.15, Math.PI, { act: 'water', lg: 0x6a2f7a, sh: 0xc05a3a, sk: 0x936040, w: 1 });
// chicken grill: charcoal barbecue, cooks, prep table
const GX = -10.5,
  GZ = 5.2,
  iron = M(0x1c1a18, { metalness: 0.6, roughness: 0.5 });
bx(1.5, 0.45, 0.62, iron, GX, 0.6, GZ);
[
  [-0.65, -0.26],
  [0.65, -0.26],
  [-0.65, 0.26],
  [0.65, 0.26],
].forEach((l) => cy(0.03, 0.03, 0.4, iron, GX + l[0], 0.2, GZ + l[1], sc, 5));
const coals = new T.InstancedMesh(new T.IcosahedronGeometry(1),
  M(0x26201e, { emissive: 0xef3608 }), 40);
{
  const lump = new T.Object3D();
  for (let i = 0; i < coals.count; i++) {
    lump.position.set((i % 10 - 4.5) * .13, 0, (Math.floor(i / 10) - 1.5) * .125);
    lump.rotation.set(i, i * 2.4, 0);
    lump.scale.set(.085, .045 + .018 * Math.sin(i * 3.7), .083);
    lump.updateMatrix();
    coals.setMatrixAt(i, lump.matrix);
  }
}
coals.position.set(GX, .84, GZ);
sc.add(coals);
const spit = new T.Group();
spit.name = 'Roast chicken';
spit.position.set(GX, 1.31, GZ);
sc.add(spit);
for (const side of [-1, 1]) cy(.021, .027, .55, iron, GX + side * .7, 1.09, GZ);
cy(.016, .016, 1.72, iron, 0, 0, 0, spit).rotation.z = Math.PI / 2;
const skin = M(0xd87924, { flatShading: false, roughness: .42 }),
  browned = M(0x9e4315, { flatShading: false, roughness: .42 }),
  bone = M(0xffdfa0, { flatShading: false, roughness: .42 }),
  round = new T.SphereGeometry(1, 16, 10);
function roastPart(mat, x, y, z, w, h, d, angle = 0) {
  const part = mesh(round, mat, x, y, z, spit);
  part.scale.set(w, h, d);
  part.rotation.z = angle;
  part.castShadow = false;
}
roastPart(skin, -.04, 0, 0, .33, .2, .205);
for (const side of [-1, 1]) {
  roastPart(browned, -.15, -.02, side * .17, .15, .072, .061, -.36);
  roastPart(skin, -.19, .01, side * .18, .092, .069, .063, -.52);
  roastPart(browned, .145, .02, side * .15, .146, .114, .104, .3);
  roastPart(skin, .27, .09, side * .14, .14, .078, .074, .46);
  roastPart(bone, .402, .155, side * .14, .058, .021, .021, .46);
  for (const offset of [-.017, .017]) roastPart(bone, .45, .18, side * .14 + offset, .026, .029, .021);
}
const coalL = new T.PointLight(0xff6a20, 1.8, 10, 2);
coalL.position.set(GX, 1.1, GZ);
sc.add(coalL);
const smT = ctex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(190,190,200,.6)');
  r.addColorStop(1, 'rgba(190,190,200,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
{
  const tb = M(0x5a3d20),
    tx = GX - 2.4,
    tz = GZ - 0.9;
  bx(1.7, 0.07, 0.75, tb, tx, 0.78, tz);
  [
    [-0.75, -0.3],
    [0.75, -0.3],
    [-0.75, 0.3],
    [0.75, 0.3],
  ].forEach((l) => cy(0.04, 0.04, 0.78, tb, tx + l[0], 0.39, tz + l[1], sc, 5));
  [
    [-0.5, 0],
    [0, 0.12],
    [0.5, -0.05],
  ].forEach((p) =>
    cy(0.2, 0.2, 0.03, M(0xeeeeee, { roughness: 0.4 }), tx + p[0], 0.83, tz + p[1], sc, 14),
  );
  cy(0.2, 0.15, 0.18, M(0xc8691f), tx - 0.1, 0.9, tz - 0.2, sc, 12);
  [
    [0.3, -0.2],
    [0.5, -0.15],
  ].forEach((o) => mesh(new T.SphereGeometry(0.07, 8, 6), M(0x8a3a6a), tx + o[0], 0.87, tz + o[1]));
}
[
  [GX, GZ + 1.4, Math.PI, 2, 0x2a2a4a, 0xd9d2bd, 0x85563a],
  [GX + 1.48, GZ, -Math.PI / 2, 1, 0x7a2f2f, 0x4a6a3a, 0x7b4e32],
  [GX - 1.48, GZ, Math.PI / 2, 1, 0x3f5a7a, 0xc9b78a, 0x936040],
  [GX - 0.3, GZ - 1.5, 0, 1, 0x5a3f6a, 0xa9b8c9, 0x8d5c3c],
].forEach((p) => person(p[0], p[1], p[2], { sit: 0, cook: p[3], lg: p[4], sh: p[5], sk: p[6] }));
// the family home: cream walls, lime-green stepped slabs, striped orange pillars, teal side block
const HG = new T.Group();
HG.position.x = homeX;
HG.updateMatrix();
HG.matrixAutoUpdate = false;
sc.add(HG);
const wallT = ctex(128, 128, (g, w, h) => {
  g.fillStyle = '#d4d0bd';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(${sr() < 0.5 ? '90,85,70' : '255,255,245'},${sr() * 0.07})`;
    g.fillRect(sr() * w, sr() * h, 1 + sr() * 3, 4 + sr() * 20);
  }
});
const wm = M(0xffffff, { map: wallT, flatShading: false, roughness: 0.95 }),
  tealM = M(0x13a99d, { flatShading: false, roughness: 0.85 }),
  gDark = M(0x3f8f2f, { flatShading: false }),
  gLight = M(0xa6d24a, { flatShading: false }),
  brn = M(0x5a3416);
const pilT = ctex(64, 128, (g, w, h) => {
  g.fillStyle = '#cf6a16';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e9c995';
  for (let y = 0; y < h; y += 28) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y + 10);
    g.lineTo(w, y + 24);
    g.lineTo(0, y + 14);
    g.fill();
  }
});
pilT.wrapS = pilT.wrapT = T.RepeatWrapping;
pilT.repeat.set(1, 3);
const H = (w, h, d, m, x, y, z) => bx(w, h, d, m, x, y, z, HG),
  slab = (w, d, x, y, z) => {
    H(w, 0.14, d, gDark, x, y, z);
    H(w - 0.3, 0.14, d - 0.3, gLight, x, y + 0.13, z);
  };
const win = (x, y, z, w, h) => {
  const pane = new T.MeshBasicMaterial();
  windows.push(pane);
  const p = new T.Mesh(new T.PlaneGeometry(w, h), pane);
  p.position.set(x, y, z);
  HG.add(p);
};
const WH = 2.8,
  WY = 0.6 + WH / 2;
H(14.8, .6, 13.7, M(0x8a8a82, { flatShading: false }), 0, .3, -2.55);
export const home = createHome({ HG, person, bx, cy, M, mesh, ctex });
slab(5.6, 12.6, -4.9, 3.47, -3.5);
// Right wing: keep the stairwell open through both layers of the slab.
slab(5.6, 10.12, 4.9, 3.47, -4.74);
slab(1.14, 2.48, 2.67, 3.47, 1.56);
slab(2.28, 2.48, 6.56, 3.47, 1.56);
slab(2.18, .6, 4.33, 3.47, 2.5);
slab(4.6, 14.3, 0, 3.55, -2.65);
// Stair headroom: hollow down to the landing, with the exit at the top tread.
for (const z of [.25, 2.27]) H(2.46, 2.4, .14, wm, 4.33, 4.87, z);
H(.14, 2.4, 1.88, tealM, 5.49, 4.87, 1.26);
H(.14, 2.4, .94, wm, 3.17, 4.87, .79);
H(.14, .26, .94, wm, 3.17, 5.94, 1.73);
slab(2.92, 2.62, 4.33, 6.14, 1.26);
for (let k = 0; k < 4; k++) H(.06, .07, 1.4, gLight, 5.59, 5.65 - k * .14, 1.26);
cy(0.5, 0.5, 0.9, M(0xeeeeee, { flatShading: false }), 4.6, 4.1, -2, HG, 14);
win(4.33, 4.92, 2.36, 1, .9);
[-3.6, 3.6].forEach((x) => {
  win(x, 1.95, 2.42, 1.3, 1.1);
  for (let k = 0; k < 4; k++) H(0.04, 1.1, 0.04, brn, x + (k - 1.5) * 0.3, 1.95, 2.45);
  H(1.5, 0.08, 0.06, gDark, x, 2.55, 2.43);
  H(1.5, 0.08, 0.06, gDark, x, 1.35, 2.43);
  H(3.2, 0.1, 0.5, gLight, x, 2.9, 2.65);
  for (let k = 0; k < 3; k++) {
    const qx = x - 1 + k;
    cy(0.1, 0.08, 0.18, M(0xb5532a), qx, 3.04, 2.65, HG, 8);
    mesh(new T.IcosahedronGeometry(0.17, 1), M(0x1f6a30), qx, 3.25, 2.65, HG);
    [0xe63a3a, 0xf08a1c, 0xf06aa0].forEach((c, i) =>
      mesh(
        new T.SphereGeometry(0.05, 6, 5),
        M(c, { emissive: c, emissiveIntensity: 0.3 }),
        qx + (i - 1) * 0.08,
        3.35 + (i % 2) * 0.04,
        2.7,
        HG,
      ),
    );
  }
});
[-1.75, 1.75].forEach((x) =>
  H(0.55, WH, 0.55, M(0xffffff, { map: pilT, flatShading: false }), x, WY, 3.5),
);
H(4.4, 0.04, 2, M(0x8a3a2a), 0, 0.62, 3.1);
{
  const cm = M(0x15151a);
  H(0.45, 0.05, 0.45, cm, 0.9, 1.1, 3);
  H(0.45, 0.5, 0.05, cm, 0.9, 1.35, 2.8);
  [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ].forEach((l) => H(0.04, 0.45, 0.04, cm, 0.9 + l[0], 0.87, 3 + l[1]));
}
const pbm = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), new T.MeshBasicMaterial({ color: 0xfff0c8 }));
pbm.position.set(0, 3.2, 3);
HG.add(pbm);
const porchLight = new T.PointLight(0xffd9a0, 1, 4.5, 2);
porchLight.position.set(0, 3.05, 3);
HG.add(porchLight);
H(2.2, 2.4, 2.8, tealM, 8.5, 1.8, .8);
slab(2.7, 3.3, 8.5, 3.07, .8);
for (let i = 0; i < 4; i++)
  H(2.8, 0.48 - 0.12 * i, 0.4, M(0x3a3a38), 0, (0.48 - 0.12 * i) / 2, 4.5 + i * 0.4);
{
  const fb = new T.InstancedMesh(new T.BoxGeometry(.035, 1.1, .035), M(0xa8832f), 100),
    o = new T.Object3D(),
    fm = M(0xa8832f);
  let c = 0;
  [
    [-7.4, -1.5],
    [1.5, 7.4],
  ].forEach((s) => {
    for (let x = s[0]; x <= s[1]; x += .12) {
      o.position.set(x, 0.55, 5);
      o.updateMatrix();
      fb.setMatrixAt(c++, o.matrix);
    }
    H(s[1] - s[0], 0.04, 0.04, fm, (s[0] + s[1]) / 2, 1, 5);
    H(s[1] - s[0], 0.04, 0.04, fm, (s[0] + s[1]) / 2, 0.35, 5);
  });
  fb.count = c;
  HG.add(fb);
}
[-4.45, 4.45].forEach((x) => {
  H(5.9, .8, .25, M(0x7c7c76), x, .4, 6.4);
  H(6, .06, .32, M(0x9a9a94), x, .83, 6.4);
});
const tag = (txt, w, h) =>
  ctex(512, 96, (g) => {
    g.fillStyle = '#f3e6bd';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#3a1f10';
    g.font = 'bold 46px Georgia';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, 256, 50);
  });
{
  const p = new T.Mesh(
    new T.PlaneGeometry(2.7, 0.5),
    new T.MeshBasicMaterial({ map: tag('Susama Niwas') }),
  );
  p.position.set(0, 3.2, 4.52);
  HG.add(p);
}
// Rapeya Shiv Mandir, north-west of the pond as on the map
const TG = new T.Group();
TG.name = 'Rapeya Shiv Mandir';
TG.position.set(shiv[0], 0, shiv[1]);
TG.rotation.y = -Math.PI / 2;
sc.add(TG);
const TH = (w, h, d, m, x, y, z, cs) => {
  const o = bx(w, h, d, m, x, y, z, TG);
  o.castShadow = !!cs;
  return o;
};
const cream = M(0xf1ead8, { flatShading: false, roughness: 0.9 }),
  blueM = M(0x2a63b8, { flatShading: false }),
  yel = M(0xe9c01f, { flatShading: false }),
  teal = M(0x16a89a, { flatShading: false }),
  pink = M(0xe0679a, { flatShading: false }),
  gold = M(0xe2b13c, { flatShading: false, roughness: 0.35, emissive: 0x4a3405 }),
  pal = [0xe0679a, 0xf2c230, 0x3fae5b, 0x8a5ac0].map((c) => M(c, { flatShading: false }));
TH(7.4, 0.25, 9.2, M(0x7a7a74), 0, 0.125, 1.1, 1);
TH(6.6, 0.25, 8.4, M(0xcfc9b8, { flatShading: false }), 0, 0.375, 1.1, 1);
TH(3.6, 3.2, 3.6, cream, 0, 2.1, 0, 1);
const N = 18,
  Hh = 0.36;
let ty = 3.7;
for (let i = 0; i < N; i++) {
  const t = i / N,
    w = 3.5 * (1 - 0.8 * Math.pow(t, 1.45)),
    y = ty + Hh / 2;
  TH(w, Hh, w, cream, 0, y, 0, 1);
  TH(w + 0.07, 0.13, w + 0.07, i < 5 ? cream : pal[i % 4], 0, ty + Hh - 0.07, 0);
  [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ].forEach((f) =>
    TH(
      f[0] ? 0.08 : 0.26,
      Hh,
      f[0] ? 0.26 : 0.08,
      cream,
      f[0] * (w / 2 + 0.02),
      y,
      f[1] * (w / 2 + 0.02),
    ),
  );
  ty += Hh;
}
[
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
].forEach((c) => {
  const m = mesh(new T.ConeGeometry(0.32, 0.8, 4), cream, c[0] * 1.5, 6.5, c[1] * 1.5, TG);
  m.rotation.y = Math.PI / 4;
  mesh(new T.SphereGeometry(0.07, 6, 5), gold, c[0] * 1.5, 6.95, c[1] * 1.5, TG);
});
TH(0.7, 0.6, 0.2, cream, 0, 5.4, 1.62);
TH(0.5, 0.4, 0.12, M(0x2a1810), 0, 5.4, 1.7);
mesh(new T.ConeGeometry(0.45, 0.4, 4), yel, 0, 5.85, 1.62, TG);
mesh(new T.CylinderGeometry(0.62, 0.62, 0.3, 16), M(0xd2423c), 0, ty + 0.15, 0, TG);
mesh(new T.SphereGeometry(0.52, 16, 8, 0, 6.283, 0, 1.57), gold, 0, ty + 0.3, 0, TG);
mesh(new T.SphereGeometry(0.2, 10, 8), gold, 0, ty + 0.95, 0, TG);
cy(0.03, 0.03, 1.5, gold, 0, ty + 1.5, 0, TG, 6);
mesh(new T.ConeGeometry(0.06, 0.4, 6), gold, 0, ty + 2.4, 0, TG);
mesh(new T.BoxGeometry(0.4, 0.04, 0.04), gold, 0, ty + 2, 0, TG);
[-1, 1].forEach((s) => {
  const b = mesh(new T.BoxGeometry(0.04, 0.5, 0.04), gold, s * 0.18, ty + 2.25, 0, TG);
  b.rotation.z = -s * 0.25;
});
const fs = new T.Shape();
fs.moveTo(0, 0);
fs.lineTo(0, -0.5);
fs.lineTo(0.8, -0.25);
const flag = new T.Mesh(
  new T.ShapeGeometry(fs),
  new T.MeshBasicMaterial({ color: 0xd0281c, side: T.DoubleSide }),
);
flag.position.set(0.03, ty + 1.9, 0);
TG.add(flag);
TH(4.4, 2.2, 0.2, cream, 0, 1.6, 4.4, 1);
TH(0.2, 2.2, 2.7, cream, -2.2, 1.6, 3.15, 1);
TH(0.2, 2.2, 2.7, cream, 2.2, 1.6, 3.15, 1);
TH(1.35, 2, 0.06, blueM, -1.45, 1.6, 4.53);
TH(1.35, 2, 0.06, blueM, 1.45, 1.6, 4.53);
const arch = (w, h, m, z) => {
  const s = new T.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h * 0.65);
  s.lineTo(0, h);
  s.lineTo(-w / 2, h * 0.65);
  const a = new T.Mesh(new T.ShapeGeometry(s), m);
  a.position.set(0, 0.5, z);
  TG.add(a);
};
arch(1.3, 2.1, new T.MeshStandardMaterial({ color: 0xe9c13a }), 4.52);
arch(1, 1.9, new T.MeshStandardMaterial({ color: 0x2a1810, emissive: 0x2a1004 }), 4.54);
cy(0.16, 0.18, 0.45, M(0x555058, { flatShading: false }), 0, 0.95, 4.62, TG, 12);
TH(0.6, 0.12, 0.5, M(0x8a8680), 0, 0.62, 4.62);
[
  [-0.15, 0xe63a3a],
  [0, 0xf5f0e0],
  [0.15, 0xf08a1c],
].forEach((f) =>
  mesh(
    new T.SphereGeometry(0.06, 6, 5),
    M(f[1], { emissive: f[1], emissiveIntensity: 0.3 }),
    f[0],
    0.72,
    4.8,
    TG,
  ),
);
[-2.3, 2.3].forEach((x) => {
  cy(0.16, 0.16, 2.2, teal, x, 1.6, 4.7, TG, 12);
  TH(0.5, 0.7, 0.5, yel, x, 0.85, 4.7, 1);
});
TH(5.2, 0.1, 3.5, teal, 0, 2.75, 3.1);
TH(5.2, 0.2, 3.5, pink, 0, 2.9, 3.1);
TH(4.8, 0.1, 3.1, cream, 0, 3.07, 3.1);
{
  const l = new T.PointLight(0xffb060, 1.1, 11, 2);
  l.position.set(0, 1.8, 4.9);
  TG.add(l);
  const sl = new T.SpotLight(0xfff0d0, 1.6, 30, 0.4, 0.7, 1.5);
  sl.position.set(0, 0.8, 8.5);
  sl.target.position.set(0, 7, 0);
  TG.add(sl, sl.target);
}
const obstacles = [
  ...BL,
  [0, 0, 7.6, 4.8],
  [drivewayX - 2.7, 5.85, .06, 1.05],
  [drivewayX + 2.7, 5.85, .06, 1.05],
  [0, 3.8, 7, 1.3],
  [homeX + 8.5, .8, 2.2, 2.8],
  [homeX - 4.45, 5.7, 5.9, 1.6],
  [homeX + 4.45, 5.7, 5.9, 1.6],
  [46, 29, 9.2, 7.4],
  [39.69, 27.08, 0.78, 2.16],
  [39.69, 30.92, 0.78, 2.16],
  [-20, 2, 6.6, 5],
  [GX, GZ, 2.1, 1.2],
];
const trunks = [];
addRadhakrishna(sc, obstacles, bx, cy, mesh, M);
palm(radha[0] + 4, radha[1] - 2, 9.3);
tree(52, 37, 1.3);
tree(53, 21, 1.4);
tree(1, 19, 1.2);
tree(2, 28, 1.4);
tree(radha[0] - 7.8, radha[1] + 1, 1.2);
tree(38, 37, 1.3);
tree(39, 18, .92);
// buildings placed from the satellite view; heights and fronts are estimates
BL.forEach((b, i) => {
  const [x, z, w, d, h, wc, rc, ty] = b,
    g = new T.Group();
  g.position.set(x, 0, z);
  sc.add(g);
  if (x === gramadebati[0] && z === gramadebati[1]) g.name = 'Rapeya Gramadebati Temple';
  if (x === padmabati[0] && z === padmabati[1]) g.name = 'Padmabati Niwas';
  if (x === basudeb[0] && z === basudeb[1]) g.name = 'Basudeb Gadi Mandira';
  const f = z > 9.5 ? -1 : 1,
    W = M(wc, { flatShading: false }),
    Rf = M(rc),
    B = (a, c, e, m, X, Y, Z) => bx(a, c, e, m, X, Y, Z, g);
  if (ty === 2) {
    for (let k = 0; k < 5; k++)
      B(
        w * 0.7 * (1 - k * 0.14),
        0.5,
        d * 0.7 * (1 - k * 0.14),
        k % 2 ? Rf : W,
        0,
        h + 0.25 + k * 0.5,
        0,
      );
    mesh(new T.SphereGeometry(0.4, 10, 8), M(0xe2b13c, { emissive: 0x4a3405 }), 0, h + 2.9, 0, g);
  } else if (ty !== 1) {
    B(w + 0.4, 0.2, d + 0.4, Rf, 0, h + 0.1, 0);
    [-1, 1].forEach((s) => {
      B(w, 0.5, 0.15, W, 0, h + 0.45, (s * d) / 2);
      B(0.15, 0.5, d, W, (s * w) / 2, h + 0.45, 0);
    });
    B(w * 0.3, 1, d * 0.3, W, -w * 0.3, h + 0.7, -f * d * 0.25);
  }
  if (i === 2) {
    const sign = new T.Mesh(new T.PlaneGeometry(5.4, 0.64),
      new T.MeshBasicMaterial({ map: txt('RAPEYA PRIMARY SCHOOL', '#174c44', '#f5f1cd', 768, 90, 49) }));
    sign.position.set(0, 3.2, -d / 2 - 0.09);
    sign.rotation.y = Math.PI;
    g.add(sign);
  }
  for (const q of [-0.3, 0.3]) {
    const pane = new T.MeshBasicMaterial({ color: 0x22180f });
    windows.push(pane);
    B(0.9, 0.9, 0.05, pane, q * w, h * 0.55, f * (d / 2 + 0.03));
  }
  B(1, 1.8, 0.06, M(0x2a1a10), 0, 0.9, f * (d / 2 + 0.03));
  if (ty === 3) {
    for (let k = 0; k < 6; k++)
      cy(
        0.18,
        0.22,
        h * 0.75,
        M(0xe8dcc0),
        -w / 2 + 0.3 + (k * (w - 0.6)) / 5,
        h * 0.375,
        f * (d / 2 + 0.9),
        g,
        8,
      );
    B(w + 0.4, 0.3, 1.4, Rf, 0, h * 0.78, f * (d / 2 + 0.6));
  }
});
// Gramadebati faces the lane south of Shiv Mandir. Keep the central approach open.
{
  const [x,z] = gramadebati;
  const terracotta = M(0xa84628), stone = M(0xc49e78);
  bx(7.6,.1,5.2,stone,x,.05,z-3);
  bx(4.95,.24,2.4,terracotta,x,2.55,z-3.2);
  bx(4.65,.12,2.2,cream,x,2.73,z-3.2);
  for (const side of [-1,1]) {
    const u = x + side*1.82;
    cy(.15,.19,2.4,cream,u,1.3,z-4,sc,12);
    for (const y of [.23,2.34]) bx(.52,.26,.52,terracotta,u,y,z-4);
    obstacles.push([u,z-4,.52,.52]);
    cy(.48,.56,.34,stone,u,.27,z-5,sc,16);
    cy(.32,.12,.18,gold,u,.53,z-5,sc,12);
    obstacles.push([u,z-5,1,1]);
  }
  cy(.04,.04,.34,gold,x,2.27,z-4.14,sc);
  cy(.075,.19,.22,gold,x,2.02,z-4.14,sc,14);
  for (let i=0;i<3;i++) bx(2,.1, .42,cream,x,.15+i*.1,z-3.46+i*.42);
}
export function canWalk(x, z) {
  if (!home.canEnter(x, z)) return false;
  if (x < -240 || x > 230 || z < -120 || z > 285 || inPond(x, z) || landscape.containsWater(x, z))
    return false;
  for (const car of homeVehicles) {
    if (!car.driving && car.distance(x, z) < .28) return false;
  }
  const nearby = blocks.get(cell(x, z));
  if (!nearby) return true;
  for (const b of nearby) {
    if (Math.abs(x - b[0]) < b[2] / 2 + 0.28 && Math.abs(z - b[1]) < b[3] / 2 + 0.28) return false;
  }
  return true;
}
function palm(x, z, h) {
  if (!clear(x, z, 1)) return;
  obstacles.push([x, z, 0.45, 0.45]);
  trunks.push([x,z,h,'palm']);
}
[
  [-12, -6, 9, 1.5],
  [-8, -9, 10, -1.2],
  [14, -9, 9.5, 1.2],
  [24, -4, 10, -1.5],
  [-16, 3, 8.5, 1.8],
  [22.5, 6, 8.5, -1],
].forEach((a) => palm(...a));
function tree(x, z, s) {
  if (!clear(x, z, 1.2)) return;
  obstacles.push([x, z, 0.6 * s, 0.6 * s]);
  trunks.push([x,z,s,'tree']);
}
tree(-9, -1, 1.2);
tree(7, -6, 1);
tree(-19, -8, 1.3);
tree(28, 2, 1.2);
tree(-24, 2, 1.1);
const cow = new T.Group(),
  hooves = [];
cow.name = 'Grazing cow';
const muzzle = new T.Group();
{
  const g = cow;
  g.position.set(46, 0, -6);
  g.add(muzzle);
  sc.add(g);
  const c = M(0x3d362e);
  bx(1.7, 0.8, 0.7, c, 0, 1, 0, g);
  muzzle.position.set(-0.76, 1.18, 0);
  bx(0.52, 0.55, 0.4, c, -0.29, -0.14, 0, muzzle);
  bx(0.27, 0.22, 0.37, M(0xa7886b), -0.55, -0.31, 0, muzzle);
  for (const z of [-0.24, 0.24]) {
    bx(0.14, 0.11, 0.23, c, -0.17, 0.08, z, muzzle);
    for (const x of [-0.6, 0.6]) hooves.push(bx(0.12, 0.7, 0.12, c, x, 0.35, z, g));
  }
  var tail = bx(0.06, 0.6, 0.06, c, 0.9, 0.8, 0, g);
}
let grazeUntil = 0,
  pastureX = 44,
  pastureZ = -7;
function graze(t, dt, player) {
  const pos = cow.position;
  const startled = player && player.speed > 2 && Math.hypot(player.x - pos.x, player.z - pos.z) < 3;
  if (startled) {
    pastureX = T.MathUtils.clamp(2 * pos.x - player.x, 43, 49);
    pastureZ = T.MathUtils.clamp(2 * pos.z - player.z, -9, -3);
    grazeUntil = 0;
  }
  const dx = pastureX - pos.x,
    dz = pastureZ - pos.z,
    d = Math.hypot(dx, dz);
  if (d < 0.12 && !grazeUntil) {
    grazeUntil = t + 2 + Math.random() * 6;
    pastureX = 43.5 + Math.random() * 5;
    pastureZ = -8.5 + Math.random() * 5;
  }
  const walking = t >= grazeUntil && d > 0.01;
  if (walking) {
    grazeUntil = 0;
    const step = Math.min(1, (dt * (startled ? 1.8 : 0.53)) / d);
    pos.x += dx * step;
    pos.z += dz * step;
    const turn = Math.atan2(dz, -dx) - cow.rotation.y;
    cow.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 4);
  }
  muzzle.rotation.z += ((walking ? 0.1 : 1.03 + 0.09 * Math.sin(t * 4)) - muzzle.rotation.z) * dt * 4;
  hooves.forEach(
    (leg, i) => (leg.rotation.z = walking ? Math.sin(t * 5) * 0.36 * (i === 0 || i === 3 ? 1 : -1) : 0),
  );
}

[
  [30, -9],
  [2, -18],
  [-14, 24],
  [-24, 28],
  [-6, 36],
  [20, 44],
  [40, -6],
  [55, 6],
  [-30, -4],
  [-4, 22],
  [34, 45],
  [58, 44],
].forEach((a, i) => tree(a[0], a[1], 1 + (i % 3) * 0.2));
[
  [-44, 14],
  [-60, 12],
  [-48, -16],
  [-30, -30],
  [16, -36],
  [34, -32],
  [62, 20],
  [60, -22],
  [-16, 45],
  [8, 50],
].forEach((a, i) => tree(a[0], a[1], 1.1 + (i % 3) * 0.2));
// village life and small memories
const F = (c) => M(c, { flatShading: false }),
  brass = M(0xc9a23a, { metalness: 0.6, roughness: 0.35 });
const slippers = (x, z, f) =>
  [-0.12, 0.12].forEach((q) => {
    bx(0.13, 0.04, 0.3, F(0x2a62b0), x + q, 0.05, z);
    bx(0.11, 0.03, 0.04, F(0xf0f0e8), x + q, 0.08, z + f * 0.05);
  });
BL.forEach((b) => {
  if (b[7] !== 2) {
    const f = b[1] > 9.5 ? -1 : 1;
    slippers(b[0] + 0.8, b[1] + f * (b[3] / 2 + 0.3), f);
  }
});
slippers(12.9, 4.4, 1);
slippers(2.6, 2.35, 1);
// traditional mud house with a smoking kitchen
const HX = -20,
  HZ = 1.5,
  mudw = F(0x8a5a38),
  thatch = M(0x8a7234),
  post = F(0x4a2e18);
bx(6.6, 0.35, 5, F(0x6a4430), HX, 0.17, HZ + 0.5);
bx(5.6, 2.4, 3, mudw, HX, 1.55, HZ - 0.4);
[-1, 1].forEach((q) => (bx(6.8, 0.22, 2.9, thatch, HX, 3.25, HZ - 0.1 + q * 1.2).rotation.x = q * 0.48));
bx(6.9, 0.22, 0.3, thatch, HX, 3.95, HZ - 0.1);
[-3, -1, 1, 3].forEach((x) => cy(0.08, 0.1, 2.3, post, HX + x, 1.45, HZ + 2.6));
bx(1, 1.8, 0.06, new T.MeshBasicMaterial({ color: 0x7a4a18 }), HX - 0.3, 1.25, HZ + 1.13);
for (let k = 0; k < 22; k++)
  mesh(
    new T.SphereGeometry(0.05, 6, 5),
    F(0xf4f0e0),
    HX - 2.7 + k * 0.26,
    0.75 + (k % 2) * 0.12,
    HZ + 1.13,
  );
const flat = (w, h, tex, x, y, z) => {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, color: 0xd8c8a8 }),
  );
  m.position.set(x, y, z);
  sc.add(m);
  return m;
};
flat(
  0.6,
  0.85,
  ctex(128, 180, (g) => {
    g.fillStyle = '#f4ead0';
    g.fillRect(0, 0, 128, 180);
    g.fillStyle = '#b02a20';
    g.fillRect(0, 0, 128, 60);
    g.fillStyle = '#fff';
    g.font = 'bold 26px Georgia';
    g.fillText('1998', 34, 40);
    g.fillStyle = '#222';
    g.font = '13px Georgia';
    for (let i = 1; i <= 31; i++) g.fillText(i, 8 + ((i - 1) % 7) * 17, 80 + (((i - 1) / 7) | 0) * 22);
  }),
  HX - 1.6,
  1.9,
  HZ + 1.14,
);
const face = flat(
  0.55,
  0.55,
  ctex(64, 64, (g) => {
    g.fillStyle = '#5a3416';
    g.beginPath();
    g.arc(32, 32, 32, 0, 7);
    g.fill();
    g.fillStyle = '#f4ead0';
    g.beginPath();
    g.arc(32, 32, 26, 0, 7);
    g.fill();
    g.fillStyle = '#222';
    for (let i = 0; i < 12; i++)
      g.fillRect(31 + Math.sin(i * 0.5236) * 22, 31 - Math.cos(i * 0.5236) * 22, 3, 3);
  }),
  HX + 1,
  2.1,
  HZ + 1.14,
);
const hand = (l, w) => {
    const h = new T.Group();
    h.position.set(HX + 1, 2.1, HZ + 1.16);
    sc.add(h);
    bx(w, l, 0.01, F(0x111111), 0, l / 2, 0, h);
    return h;
  },
  secH = hand(0.21, 0.012),
  minH = hand(0.17, 0.025);
// kitchen chimney, firewood, water pot, bench with newspaper and radio
bx(0.5, 1.3, 0.5, mudw, HX + 2.1, 3.7, HZ - 1);
const ks = [...Array(9)].map(() => {
  const q = new T.Sprite(new T.SpriteMaterial({ map: smT, transparent: true, depthWrite: false }));
  sc.add(q);
  return q;
});
for (let r = 0; r < 3; r++)
  for (let k = 0; k < 6 - r; k++)
    cy(
      0.1,
      0.11,
      1,
      F(0x6a4a2a),
      HX + 3.5 + k * 0.22 + r * 0.11,
      0.12 + r * 0.18,
      HZ + 0.5,
      sc,
      8,
    ).rotation.x = 1.57;
{
  const x = HX + 2.5,
    z = HZ + 3.4,
    cl = F(0xa8522a);
  mesh(new T.SphereGeometry(0.38, 18, 12, 0, 6.283, 1, 2.14), cl, x, 0.38, z).material.side =
    T.DoubleSide;
  mesh(
    new T.CircleGeometry(0.33, 20),
    M(0x2a4a7a, { roughness: 0.1, metalness: 0.5 }),
    x,
    0.52,
    z,
  ).rotation.x = -1.57;
  mesh(new T.TorusGeometry(0.32, 0.04, 8, 20), cl, x, 0.6, z).rotation.x = 1.57;
}
bx(2, 0.1, 0.55, post, HX - 2, 0.75, HZ + 2.1);
[-0.9, 0.9].forEach((x) => bx(0.1, 0.4, 0.45, post, HX - 2 + x, 0.53, HZ + 2.1));
const paper = ctex(128, 96, (g) => {
  g.fillStyle = '#d8d2c0';
  g.fillRect(0, 0, 128, 96);
  g.fillStyle = '#222';
  g.font = 'bold 18px Georgia';
  g.fillText('SAMAJA', 26, 20);
  for (let y = 30; y < 92; y += 6) {
    g.fillRect(6, y, 54, 2);
    g.fillRect(68, y, 54, 2);
  }
});
[
  [HX - 2.5, 0.81, HZ + 2.1],
  [-3.2, 0.54, 3.4],
].forEach((a) => {
  const n = flat(0.55, 0.42, paper, a[0], a[1], a[2]);
  n.rotation.set(-1.57, 0, 0.25);
});
const radio = (x, y, z) => {
  bx(0.55, 0.32, 0.18, F(0x6a3a1a), x, y + 0.16, z);
  cy(0.11, 0.11, 0.02, F(0x222222), x - 0.12, y + 0.16, z + 0.1, sc, 16).rotation.x = 1.57;
  bx(0.18, 0.07, 0.02, F(0xe8d890), x + 0.14, y + 0.22, z + 0.1);
  cy(0.008, 0.008, 0.5, brass, x + 0.22, y + 0.52, z).rotation.z = -0.4;
};
radio(HX - 1.4, 0.8, HZ + 2.1);
radio(-0.2, 1.38, 1.55);
const lan = new T.Group();
lan.position.set(HX + 2, 2.55, HZ + 2.7);
sc.add(lan);
cy(0.008, 0.008, 0.5, post, 0, -0.25, 0, lan);
cy(0.11, 0.14, 0.05, brass, 0, -0.5, 0, lan);
cy(0.09, 0.09, 0.22, new T.MeshBasicMaterial({ color: 0xffc860 }), 0, -0.63, 0, lan);
cy(0.13, 0.13, 0.06, brass, 0, -0.77, 0, lan);
{
  const l = new T.PointLight(0xffa840, 1.3, 9, 2);
  l.position.set(0, -0.63, 0);
  lan.add(l);
}
// clothesline
[-3, 0.6].forEach((x) => cy(0.05, 0.07, 2, post, HX + x, 1, HZ + 4.6));
bx(3.6, 0.02, 0.02, F(0xcccccc), HX - 1.2, 1.95, HZ + 4.6);
const clothes = [0xd9483b, 0xf2efe2, 0x2f7fd9, 0xf0c22c].map((c, i) => {
  const g = new T.PlaneGeometry(0.6, i % 2 ? 1.1 : 0.75, 4, 4);
  g.translate(0, i % 2 ? -0.55 : -0.375, 0);
  const m = mesh(
    g,
    M(c, { side: T.DoubleSide, flatShading: false }),
    HX - 2.55 + i * 0.85,
    1.94,
    HZ + 4.6,
  );
  return m;
});
person(-20,5.1,0,{act:'laundry', w:1, lg:0x862c37,sh:0xde9828,sk:0x936040});
// fishing friends, and an old man resting under a tree
const bobs = [
  [14, 0x3f5a7a],
  [15.7, 0x2f6a55],
].map((a, i) => {
  const x = a[0];
  bx(0.6, 0.4, 0.6, F(0x66665e), x, 0.2, 12.6);
  const angler = person(x, 12.6, 0, {
    act: 'social',
    seat: 0.4,
    lg: 0xd9d2bd,
    sh: a[1],
    sk: 0x8d5c3c,
    towel: !i,
  });
  angler.bank = { x, z: 12.6, face: { x, z: 16 } };
  angler.gear = new T.Group();
  angler.grip = new T.Vector3(0,-.07,0);
  sc.add(angler.gear);
  pedestrians.push(angler);
  const tip = new T.Vector3(x + 0.2, 1.8, 15),
    hd = new T.Vector3(x + 0.2, 0.95, 13.15),
    b = mesh(new T.SphereGeometry(0.09, 10, 8), F(0xe63a2a), x + 0.2, 0.1, 15.8);
  const rod = cy(
    0.012,
    0.03,
    hd.distanceTo(tip),
    F(0x8a6a2a),
    (hd.x + tip.x) / 2,
    (hd.y + tip.y) / 2,
    (hd.z + tip.z) / 2,
    sc,
    6,
  );
  rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tip.clone().sub(hd).normalize());
  angler.gear.add(
    rod,
    b,
    new T.Line(
      new T.BufferGeometry().setFromPoints([tip, b.position.clone()]),
      new T.LineBasicMaterial({ color: 0xaab4c8 }),
    ),
  );
  return b;
});
bx(0.8, 0.4, 0.8, F(0x66665e), -9, 0.2, -0.2);
person(-9, -0.2, 0, {
  sit: 1,
  seat: 0.4,
  act: 'rest',
  lg: 0xd9d2bd,
  sh: 0xc9b78a,
  sk: 0x7b4e32,
  towel: 1,
});
// lily ripples and a jumping fish
const ring = () => {
  const m = new T.Mesh(
    new T.RingGeometry(0.92, 1, 32),
    new T.MeshBasicMaterial({
      color: 0xbcd0ff,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  m.rotation.x = -1.57;
  sc.add(m);
  return m;
};
const lr = lil.slice(0, 12).map((a) => {
    const m = ring();
    m.position.set(a[0], 0.105, a[1]);
    return m;
  }),
  splash = ring();
// Tube light outside the shop
const tubeM = new T.MeshBasicMaterial({ color: 0xf4faff });
bx(1.8, 0.07, 0.07, tubeM, 0, 3.22, 2.36);
const tubeL = new T.PointLight(0xdfefff, 0.9, 7, 2);
tubeL.position.set(0, 3, 2.8);
sc.add(tubeL);
const windowGlass = new T.Color(0x26333b), warmGlass = new T.Color(0xc78b52);
function life(t, power) {
  for (let i = 0; i < windows.length; i++) {
    const wake = 4.7 + i % 3 * .45, sleep = 21 + i % 4 * .55;
    const lit = T.MathUtils.smoothstep(sim.hour, wake, wake + .2) *
      (1 - T.MathUtils.smoothstep(sim.hour, sleep, sleep + .2));
    windows[i].color.copy(windowGlass).lerp(warmGlass, lit * power);
  }
  porchLight.intensity = 1.25 * power;
  pbm.material.color.setHex(0xfff0c8).multiplyScalar(.25 + .75 * power);
  tubeM.color.setHex(0xf4faff).multiplyScalar(.32 + .68 * power);
  tubeL.intensity = .9 * power;
  lan.rotation.z = Math.sin(t * 1.8) * 0.22;
  lan.rotation.x = Math.sin(t * 1.1) * 0.08;
  ks.forEach((q, i) => {
    const u = (t * 0.14 + i / 9) % 1;
    q.position.set(HX + 2.1 + u * 1.6, 4.4 + u * 3, HZ - 1);
    q.scale.setScalar(0.4 + u * 2);
    q.material.opacity = Math.sin(u * 3.14) * 0.35;
  });
  clothes.forEach((m, i) => {
    m.rotation.x = 0.18 + Math.sin(t * 1.9 + i) * 0.32 * sim.wind;
  });
  secH.rotation.z = -Math.floor(t) * 0.1047;
  minH.rotation.z = -t * 0.00175;
  bobs.forEach(
    (b, i) =>
      (b.position.y =
        0.1 + Math.sin(t * 2 + i * 2) * 0.03 - (Math.sin(t * 0.5 + i * 3) > 0.96 ? 0.08 : 0)),
  );
  lr.forEach((m, i) => {
    const u = (t * 0.3 + i * 0.37) % 1;
    m.scale.setScalar(0.5 + u * 0.8);
    m.material.opacity = (1 - u) * 0.4;
  });
}
// bats and a shooting star
const batT = ctex(64, 32, (g) => {
  g.fillStyle = '#04060c';
  g.beginPath();
  g.moveTo(32, 18);
  g.quadraticCurveTo(22, 2, 2, 8);
  g.quadraticCurveTo(14, 12, 16, 20);
  g.quadraticCurveTo(24, 14, 32, 26);
  g.quadraticCurveTo(40, 14, 48, 20);
  g.quadraticCurveTo(50, 12, 62, 8);
  g.quadraticCurveTo(42, 2, 32, 18);
  g.fill();
});
const bats = [0, 1, 2].map(() => {
  const s = new T.Sprite(
    new T.SpriteMaterial({ map: batT, transparent: true, fog: false, depthWrite: false }),
  );
  s.scale.set(3, 1.5, 1);
  sc.add(s);
  return s;
});
const shoot = new T.Sprite(
  new T.SpriteMaterial({
    map: glowT,
    color: 0xffffff,
    blending: T.AdditiveBlending,
    fog: false,
    transparent: true,
    opacity: 0,
    rotation: -0.4,
  }),
);
shoot.scale.set(6, 0.5, 1);
sc.add(shoot);
// fireflies and moths
function pts(n, col, size) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const p = new T.Points(
    g,
    new T.PointsMaterial({
      map: glowT,
      color: col,
      size,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sc.add(p);
  return p;
}
const ff = pts(45, 0xd2ff78, 0.55),
  mo = pts(7, 0xffeec0, 0.22);
const fb = [...Array(45)].map(() => ({
  x: -20 + sr() * 65,
  y: 0.5 + sr() * 3,
  z: -8 + sr() * 44,
  p: sr() * 6,
}));

export const lanes = [RP, ...roads];
const roadMaterial = addRoads({ sc, roads: lanes });
const landscape = addLandscape({ sc, ctex, createWater, nearRoad, BL });
addSettlements(sc, obstacles, nearRoad, landscape.containsWater);
loading(4, 'Loading the countryside…');
await addCountryside(sc, PP, obstacles);
const blocks = new Map();
const cell = (x, z) => Math.floor(x / 8) + Math.floor(z / 8) * 128;
for (const b of obstacles) {
  const w = b[2] / 2 + 0.28,
    d = b[3] / 2 + 0.28;
  for (let x = Math.floor((b[0] - w) / 8); x <= Math.floor((b[0] + w) / 8); x++)
    for (let z = Math.floor((b[1] - d) / 8); z <= Math.floor((b[1] + d) / 8); z++) {
      const id = x + z * 128;
      if (!blocks.has(id)) blocks.set(id, []);
      blocks.get(id).push(b);
    }
}
const waters = [water, ...landscape.waters];
const street = (x, z) => !home.floor(x, z) && canWalk(x, z);
const community = createCommunity(pedestrians, street);
const updateCrowd = createCrowd(sc, roads, street);
const staff = shifts(P, street, clothes);
const shop = createShop({sc,keeper,home,bx,M,ctex});
const atmosphere = createAtmosphere({sc,gr,roadMaterial,bx,M,ctex,cam,people:P.concat(updateCrowd.locals.map(a=>a.p))});
const facades = addDetails({ sc, BL, HG, TG, HX, HZ, bx, cy, M, mesh, ctex });
const night = createNight({
  BL, RP, glowT,
  fill,
  moonL,
  moon,
  halo,
  skyT,
  stars,
  gr,
  waters,
  nearRoad,
  home,
  community,
});
// Keep the lighting shader fixed as the camera moves between neighbourhoods.
const bulbs = [];
sc.traverse(o => {
  if (!o.isPointLight) return;
  o.visible = false;
  bulbs.push({ source: o, position: o.getWorldPosition(new T.Vector3()), distance: 0 });
});
const localLights = Array.from({ length: 3 }, () => new T.PointLight());
sc.add(...localLights);
function lightNearby() {
  for (const bulb of bulbs)
    bulb.distance = bulb.source.intensity > 0 ? cam.position.distanceToSquared(bulb.position) : Infinity;
  bulbs.sort((a,b) => a.distance - b.distance);
  for (let i = 0; i < localLights.length; i++) {
    const light = localLights[i], {source, position} = bulbs[i];
    light.position.copy(position);
    light.color.copy(source.color);
    light.intensity = source.intensity;
    light.distance = source.distance;
    light.decay = source.decay;
  }
}
export const pickable = [];
{
  const moving = new Set([dogB, tail, ...hooves, flag, ...clothes, ...bobs, ...home.moving, ...shop.moving]);
  for (const p of P) p.g.traverse((o) => (o.castShadow = false));
  batch(sc, moving);
  sc.traverseVisible((o) => {
    if (
      o.isMesh &&
      (!o.isInstancedMesh || o.userData.pickable) &&
      o !== moon &&
      (waters.some((w) => w.pond === o) || o.material.fog !== false)
    )
      pickable.push(o);
  });
}
// Keep the flame volume out of static batches and reuse the village's pooled point light.
loading(5, 'Lighting the food stall…');
const fishModels = models.loadAsync(fishUrl);
const grill = await createFire({
  renderer: R, preset: 'brazier', quality: 'preview', light: false,
  smoke: .32, sparks: .55, wind: [.16, 0],
  ports: [
    { position: [-.42, 0, .02], width: .49, depth: .4, height: .43 },
    { position: [0, 0, -.03], width: .54, depth: .42, height: .56 },
    { position: [.42, 0, 0], width: .48, depth: .4, height: .39 },
  ],
});
grill.object.position.copy(coals.position);
sc.add(grill.object);
const flameBounds = new T.Sphere(coals.position.clone().add(new T.Vector3(0, 1, 0)), 2.5);
let nextFlame = 0;
function updateGrill(t) {
  spit.visible = sim.grilling;
  if (spit.visible) spit.rotation.x = t * .72;
  if (sim.grilling !== grill.state.lit) {
    if (sim.grilling) grill.ignite(t);
    else grill.extinguish(t);
  }
  const distanceSq = cam.position.distanceToSquared(coals.position);
  grill.object.visible = grill.needsFrame && distanceSq < 42 ** 2 && view.intersectsSphere(flameBounds);
  if (grill.object.visible && t >= nextFlame) {
    grill.update(t);
    nextFlame = t + (distanceSq > 12 ** 2 ? 1/15 : 0);
  }
  const heat = grill.object.visible ? grill.state.radiance * grill.state.power : Number(sim.grilling);
  coalL.intensity = 1.8 * heat;
  coals.material.emissiveIntensity = .6 * heat;
}
const updateFish = createFish(sc, await fishModels, splash);
const celebrations = createCelebrations(sc,batch,community.locals);
export const activities = createActivities({ sc, bx, cy, M, mesh, keeper, community, cow, sim, shop });
await beforeMeshes(6, 'Planting fields and gardens…');
const planting = createPlanting({
  scene: sc, camera: cam, ground: gr, nearRoad, canWalk: street, BL, trunks,
  trees: landscape.trees, fields: landscape.fields, parcels: landscape.parcels, obstacles,
  ponds: [PP, ...landscape.ponds], lanes, people: P.concat(updateCrowd.locals.map(a=>a.p)),
  bike, scorpio, bag: activities.bag, record: activities.record,
});
home.family.consume = planting.consume;
activities.planting = planting;
const cyclist = createRide(sc);
cyclist.select('cycle');
cyclist.dress('green');
const rider = { riding: true, vehicle: 'cycle', speed: 3, x: -12, z: 8.5, yaw: 0 };
const route = new T.CatmullRomCurve3(
  [
    ...RP.map(([x, z]) => new T.Vector3(x, 0, z - 0.85)),
    ...RP.slice()
      .reverse()
      .map(([x, z]) => new T.Vector3(x, 0, z + 0.85)),
  ],
  true,
);
const routeLength = route.getLength(),
  point = new T.Vector3();
let progress = 0.28;
function traffic(dt, player) {
  const night = sim.hour >= 22 || sim.hour < 5;
  const vehicle = night ? 'scooter' : 'cycle';
  if (rider.vehicle !== vehicle) {
    rider.vehicle = vehicle;
    cyclist.select(vehicle);
  }
  const active = !night || sim.hour % 1 < .31;
  if (cyclist.vehicle.visible !== active) {
    cyclist.vehicle.visible = active;
    if (!active) cyclist.update(rider, 0, 0, 0, false, false, false);
  }
  if (!active) return;
  const ahead = route.getPointAt((progress + 2 / routeLength) % 1, point);
  const blocked =
    (player && Math.hypot(player.x - ahead.x, player.z - ahead.z) < 1.6) ||
    community.locals.some((a) => a.pos.distanceToSquared(ahead) < 1.5);
  rider.speed += ((blocked ? 0 : night ? 6 : 3.6) - rider.speed) * Math.min(1, dt * 6);
  const distance = dt * rider.speed;
  progress = (progress + distance / routeLength) % 1;
  route.getPointAt(progress, point);
  rider.x = point.x;
  rider.z = point.z;
  route.getPointAt((progress + 0.5 / routeLength) % 1, point);
  rider.yaw = Math.atan2(rider.x - point.x, rider.z - point.z);
  cyclist.update(rider, 0, distance, 0, blocked, false, true);
}
// CC0: Microsoft / Frank Galligan, Khronos Lantern; surfaces from Poly Haven.
const porch = new T.Group();
const lastEye = new T.Vector3(Infinity,0,0);
let pendingTrim = false;
const rigid = new Set();
const teaDrinkers = P.filter(p => p.cup);
const view = new T.Frustum(), clip = new T.Matrix4(), bounds = new T.Sphere();
function inView(p) {
  const pos = p.g.position;
  bounds.center.copy(pos);
  bounds.center.y += .95;
  bounds.radius = p.gear ? 4 : 2;
  if (!view.intersectsSphere(bounds)) return false;
  if (p.gear) return true;
  // If the whole silhouette fits behind a solid building, skip its skinned draw.
  // At a common fraction along all sight lines, even the outer corners must be inside.
  const eye = cam.position;
  const dx = pos.x - eye.x, dz = pos.z - eye.z;
  const lengthSq = dx*dx + dz*dz;
  if (lengthSq < 16 || eye.y < .3) return true;
  for (let i=0; i<BL.length; i++) {
    const b = BL[i], x = b[0]-eye.x, z = b[1]-eye.z;
    const t = (x*dx + z*dz)/lengthSq;
    if (t <= 0 || t >= 1 || eye.y + (pos.y+2.6-eye.y)*t >= b[4]) continue;
    if (Math.abs(x-t*dx)+1.4*t < b[2]/2 && Math.abs(z-t*dz)+1.4*t < b[3]/2) return false;
  }
  return true;
}
function cullPeople() {
  // These rigs cast no shadows. Unparenting also skips the per-bone matrix walk.
  for (const p of P) {
    const g = p.g;
    const drawn = g.visible && (p.act !== 'family' || home.interior.parent) && inView(p);
    if (!drawn) g.removeFromParent();
    else if (!g.parent) sc.add(g);
  }
}
function streamDetails(eye) {
  const rangeSq = (eye.x-home.origin)**2 + (eye.z+3)**2 + eye.y**2;
  const insideView = home.seesInterior(eye);
  if (home.interior.parent && (!insideView || rangeSq > 31**2)) {
    home.interior.visible = false;
    home.interior.removeFromParent();
  } else if (!home.interior.parent && insideView && rangeSq < 26**2) {
    home.interior.visible = true;
    HG.add(home.interior);
  }
  if (!pendingTrim && lastEye.distanceToSquared(eye) < 1) return;
  lastEye.copy(eye);
  // A teleport can reveal many houses. Build only the nearest missing facade this frame.
  let nearest, closest = 56**2;
  pendingTrim = false;
  for (const site of facades) {
    const d = (eye.x-site.x)**2 + (eye.z-site.z)**2 + eye.y**2;
    if (d > 64**2) site.group?.removeFromParent();
    else if (d < 56**2 && !site.group?.parent) {
      if (site.group) sc.add(site.group);
      else {
        if (nearest) pendingTrim = true;
        if (d < closest) {
          nearest = site;
          closest = d;
        }
      }
    }
  }
  if (nearest) {
    const group = nearest.group = new T.Group();
    group.name = 'Facade trim';
    nearest.build(group);
    // Each house already has its own culling bounds; don't split trim across grid cells.
    batch(group, rigid, Infinity);
    group.traverse(o => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
      if (o.isMesh && !o.material.map && !o.receiveShadow) o.static = true;
    });
    sc.add(group);
    if (!pendingTrim) moonL.shadow.needsUpdate = true;
  }
  if (rangeSq < 25**2 && !porch.parent) sc.add(porch);
  if (rangeSq > 30**2) porch.removeFromParent();
  if (porch.parent && !porch.userData.started) {
    porch.userData.started = true;
    models.load(lampUrl, ({ scene }) => {
      const bounds = new T.Box3().setFromObject(scene);
      const scale = 0.44 / (bounds.max.y - bounds.min.y);
      scene.scale.setScalar(scale);
      scene.position.set(13.1, 0.65 - bounds.min.y * scale, 2.55);
      porch.add(scene);
    });
  }
}
const lines = {
  fight: 'Arey!',
  watch: 'Bas, bas!',
  retreat: 'Hey!',
  dance: 'Naacha!',
  wave: 'Namaskar!',
  chat: 'Kemiti achha?',
};
const talk = [
    'Kemiti achha?',
    'Chaa ta bhala!',
    'Aji bahut shanta',
    'Pakhala khaibu?',
    'Dekha, chandra!',
    'Gaon ta sundara',
  ],
  bub = document.getElementById('bub'),
  v3 = new T.Vector3();
const slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.4 : 1;
const skyBackground = sc.background;
const deepWater = new T.Color();
const current = document.getElementById('current');
const wake = [ring(), ring()];
let reef;
function pondView(t, dt, player) {
  const surface = waterLevel(sim.wet);
  const submerged = player?.swimming && cam.position.y < surface;
  for (let i = 0; i < wake.length; i++) {
    const ripple = wake[i];
    if (!player?.swimming || submerged) {
      ripple.visible = false;
      continue;
    }
    const phase = (t + i * .5) % 1;
    if (!ripple.visible || phase < ripple.userData.phase) {
      ripple.position.set(player.x, surface + .009, player.z);
    }
    ripple.visible = true;
    ripple.userData.phase = phase;
    ripple.scale.setScalar(.23 + phase * .67);
    ripple.material.opacity = (.12 + Math.min(.22, player.speed * .14)) * (1-phase);
  }
  cam.layers.set(submerged ? 2 : 0);
  updateFish(t, cam, submerged, surface);
  sc.background = submerged ? deepWater : skyBackground;
  if (!submerged) return;
  if (!reef) {
    const fill = new T.HemisphereLight(0xcffaff, 0x49847e, 1.8);
    fill.layers.set(2);
    sc.add(fill);
    reef = createReef(sc);
  }
  deepWater.setHex(0x217d83).multiplyScalar(.22 + .78 * sim.daylight);
  sc.fog.color.copy(deepWater);
  sc.fog.density = .105;
  reef(t, dt, sim, current.valueAsNumber);
}

export function animate(ms, dt, player) {
  const t = (ms / 1000) * slow;
  tick(dt);
  sim.power = night(t, dt, player, sim);
  const power = sim.power * (1 - sim.daylight);
  shop.update(t,dt,sim);
  celebrations(t,dt,sim);
  home.update(t,dt,sim);
  streamDetails(cam.position);
  traffic(dt, player);
  community.update(dt, sim, cam.position);
  cam.updateMatrixWorld();
  view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem);
  updateCrowd(dt, sim, cam.position, t, inView);
  staff.update(dt,sim,cam.position,t);
  sim.jumped = false;
  for (const a of community.locals) {
    a.p.g.visible = cam.position.y < 120 && a.action !== 'sleep';
    if (a.p.g.visible) gesture(a,t,dt,a.pos.distanceToSquared(cam.position));
    else if (a.p.gear) a.p.gear.visible = false;
  }
  cullPeople();
  updateFaces(t,cam);
  atmosphere(t,dt,sim);
  displayDay(t,community.locals,updateCrowd.locals,keeper,staff.locals,home.family.members);
  bulbL.intensity = sim.shopOpen ? 2 * power : 0;
  ff.visible = sim.daylight < 1;
  mo.visible = power > .01;
  planting.update(t,dt,sim,player);
  graze(t, dt, player);
  tail.rotation.z = Math.sin(t * 2) * 0.4;
  const fp = ff.geometry.attributes.position;
  if (ff.visible) fb.forEach((f, i) => {
    fp.setXYZ(
      i,
      f.x + Math.cos(t * 0.4 + f.p) * 1.6,
      f.y + Math.sin(t * 0.7 + f.p) * 0.5,
      f.z + Math.sin(t * 0.35 + f.p) * 1.6,
    );
  });
  if (ff.visible) fp.needsUpdate = true;
  ff.material.opacity = (1 - sim.daylight) * (0.55 + 0.35 * Math.sin(t * 1.3));
  mo.material.opacity = power;
  const mp = mo.geometry.attributes.position;
  for (let i = 0; i < 7; i++) {
    const q = t * (1.5 + i * 0.2) + i * 2,
      r = 0.5 + i * 0.12;
    mp.setXYZ(i, Math.cos(q) * r, 3.1 + Math.sin(q * 1.3) * r * 0.6, 1.3 + Math.sin(q) * r);
  }
  mp.needsUpdate = true;
  stars.rotation.y = t * 0.002;
  flag.rotation.y = Math.sin(t * 3) * 0.42 * sim.wind;
  updateGrill(t);
  lightNearby();
  rip.forEach((m, i) => {
    const q = (t * 0.18 + i / 3) % 1;
    m.scale.setScalar(0.2 + q * 2.6);
    m.material.opacity = (1 - q) * 0.35;
  });
  mist.forEach((s) => {
    s.material.opacity = T.MathUtils.lerp(.16 * (1 - sim.daylight), .45, sim.mist);
    s.visible = s.material.opacity > .01;
    s.position.x = s.userData.x + Math.sin(t * 0.1 + s.userData.p) * 2.5;
  });
  bats.forEach((b, i) => {
    b.visible = sim.daylight < 0.4 && !sim.rain;
    b.position.set(-60 + ((t * 4 + i * 35) % 160), 30 + Math.sin(t * 0.8 + i) * 6 + i * 3, -60);
    b.scale.x = 3 * (0.4 + 0.6 * Math.abs(Math.sin(t * 10 + i)));
  });
  {
    const ph = t % 11;
    shoot.material.opacity = ph < 1 && !sim.rain ? (1 - ph) * (1 - sim.daylight) : 0;
    shoot.position.set(20 - ph * 60, 70 - ph * 25, -120);
  }
  dogB.scale.y = 0.7 + Math.sin(t * 1.6) * 0.03;
  for (const p of teaDrinkers) {
    if (!p.cup.visible || !p.g.parent) continue;
    const nearby = p.g.position.distanceToSquared(cam.position) < 12 ** 2;
    p.stm.forEach((s, k) => {
      s.visible = nearby;
      if (!nearby) return;
      const q = (t * 0.5 + k / 3 + p.ph) % 1;
      s.position.set(Math.sin(q * 6 + k) * 0.03, 0.07 + q * 0.35, 0);
      s.material.opacity = (1 - q) * 0.35;
      s.scale.setScalar(0.08 + q * 0.2);
    });
  }
  const ti = Math.floor(t / 4.6),
    tp = t % 4.6;
  let speaker,
    nearest = 15 * 15;
  for (const a of community.locals) {
    if (!lines[a.action]) continue;
    const d = a.pos.distanceToSquared(cam.position);
    if (d < nearest) {
      nearest = d;
      speaker = a;
    }
  }
  if (speaker?.action === 'fight') {
    for (let i = 0; i < 5; i++) {
      const p = P[i];
      const { x, z } = p.g.position;
      if (p.g.position.distanceToSquared(speaker.pos) < 30)
        p.head.rotation.y = T.MathUtils.clamp(
          Math.atan2(speaker.pos.x - x, speaker.pos.z - z) - p.g.rotation.y,
          -1,
          1,
        );
    }
  }
  if (
    tp < 3.3 &&
    (speaker || (sim.shopOpen && P[(ti * 2 + 1) % 5].g.visible)) &&
    cam.position.y < 15 &&
    !home.inside(cam.position.x, cam.position.z) &&
    cam.position.z > 3 &&
    cam.position.x < 6
  ) {
    const h = (speaker?.p || P[(ti * 2 + 1) % 5]).head;
    h.getWorldPosition(v3);
    v3.y += 0.3;
    v3.project(cam);
    const text = lines[speaker?.action] || talk[ti % talk.length];
    if (bub.textContent !== text) bub.textContent = text;
    bub.style.left = (v3.x * 0.5 + 0.5) * innerWidth + 'px';
    bub.style.top = (-v3.y * 0.5 + 0.5) * innerHeight + 'px';
    bub.style.opacity = v3.z < 1 && v3.z > -1 && Math.abs(v3.x) < 0.83 && Math.abs(v3.y) < 0.72 ? 1 : 0;
  } else bub.style.opacity = 0;
  life(t, power);
  activities.update(t, dt);
  pondView(t, dt, player);
}
