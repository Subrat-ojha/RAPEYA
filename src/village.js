import * as T from 'three';
import { sc, cam, R, patches, foliage, batch } from './rendering.js';
import { createWater } from './water.js';
import { addDetails } from './buildings.js';
import { createNight } from './night.js';
import { createRide } from './ride.js';
import { createHome } from './home.js';
import { createActivities } from './activities.js';
import soil from './assets/brown_mud_leaves_01.jpg';
import willow from './assets/bark.jpg';
import lampUrl from './assets/lantern.glb?url&inline';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { addSettlements, basudeb, radha, north, south } from './geography.js';
import { addLandscape } from './landscape.js';
import { roads, addRoads } from './roads.js';
import { createCommunity } from './social.js';
import { gesture } from './gestures.js';
import { setupCharacters } from './characters.js';
const PP = [
  [38.9, 25.7],
  [33.7, 30.9],
  [28.2, 36.9],
  [23.2, 34.5],
  [18.4, 29],
  [12.5, 25],
  [5.8, 22.6],
  [6, 17.6],
  [10.8, 13.8],
  [18.9, 13.3],
  [27, 12.4],
  [33, 13.3],
  [31.8, 18.5],
  [35.3, 22.4],
];
const inPond = (x, z) =>
  PP.reduce((c, a, i) => {
    const b = PP[(i + 1) % PP.length];
    return a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
const BL = [
  [30.9, 42.3, 11, 8, 3.6, 12167562, 9274740, 0],
  [-8.8, 52.2, 6, 11, 3.4, 9078416, 3880256, 1],
  [-18.7, 50.5, 10, 10, 4, 13220000, 8010544, 0],
  [-17.3, 37.0, 5, 6, 3.4, 15261896, 14208948, 0],
  [-23.0, 26.2, 9, 6, 4.4, 13214330, 9062965, 3],
  [...radha, 5, 5, 3, 15129021, 12600634, 2],
  [44.3, 15.3, 4, 4, 2.4, 15124896, 13132591, 2],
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
const flick = [],
  lil = [],
  clear = (x, z, m) =>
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
  t.encoding = T.sRGBEncoding;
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

// leaves: textured cards that sway, with leaf-shaped shadows
var windU = { value: 0 };
const leafT = ctex(256, 256, (g) => {
  for (let i = 0; i < 150; i++) {
    const a = sr() * 6.283,
      r = Math.sqrt(sr()) * 105;
    g.save();
    g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
    g.rotate(sr() * 6.283);
    g.fillStyle = `hsl(${85 + sr() * 45},${45 + sr() * 25}%,${22 + sr() * 26}%)`;
    g.beginPath();
    g.ellipse(0, 0, 17, 7, 0, 0, 6.283);
    g.fill();
    g.strokeStyle = 'rgba(210,235,160,.35)';
    g.beginPath();
    g.moveTo(-16, 0);
    g.lineTo(16, 0);
    g.stroke();
    g.restore();
  }
});
const frondT = ctex(128, 512, (g) => {
  g.lineCap = 'round';
  for (let y = 500; y > 14; y -= 9) {
    const w = 62 * Math.sin(Math.min(1, (512 - y) / 200) * 1.57) * (0.35 + (0.65 * y) / 512);
    [-1, 1].forEach((q) => {
      g.strokeStyle = `hsl(${90 + sr() * 30},50%,${24 + sr() * 16}%)`;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(64, y);
      g.quadraticCurveTo(64 + q * w * 0.6, y - 8, 64 + q * w, y - 30 + sr() * 10);
      g.stroke();
    });
  }
  g.strokeStyle = '#8a9a3a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(64, 512);
  g.lineTo(64, 10);
  g.stroke();
});
const sway = (m) => {
  m.onBeforeCompile = (q) => {
    q.uniforms.uTime = windU;
    q.vertexShader =
      'uniform float uTime;\n' +
      q.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=vec3(position);\n#ifdef USE_INSTANCING\ntransformed.x+=sin(uTime*1.4+instanceMatrix[3].x*2.+instanceMatrix[3].y)*.06;\n#endif',
      );
  };
  return m;
};
const leafMat = (map) =>
  sway(
    new T.MeshLambertMaterial({
      map,
      alphaTest: 0.45,
      side: T.DoubleSide,
      emissive: 0x0c1e0c,
      emissiveMap: map,
    }),
  );
const leafM = leafMat(leafT),
  frondM = leafMat(frondT),
  leafG = new T.PlaneGeometry(1, 1),
  leafD = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafT, alphaTest: 0.45 });
function clump(x, y, z, rx, ry, n, size, p) {
  const im = new T.InstancedMesh(leafG, leafM, n),
    d = new T.Object3D(),
    c = new T.Color();
  for (let i = 0; i < n; i++) {
    const a = sr() * 6.283,
      u = sr() * 2 - 1,
      r = 0.55 + sr() * 0.45,
      q = Math.sqrt(1 - u * u) * r;
    d.position.set(x + Math.cos(a) * q * rx, y + u * r * ry, z + Math.sin(a) * q * rx);
    d.rotation.set(sr() * 2 - 1, sr() * 6, sr() * 2 - 1);
    d.scale.setScalar(size * (0.7 + sr() * 0.6));
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
    im.setColorAt(i, c.setHSL(0.22 + sr() * 0.14, 0.35, 0.55 + u * 0.2 + sr() * 0.1));
  }
  im.castShadow = true;
  im.customDepthMaterial = leafD;
  (p || sc).add(im);
  const center = im.localToWorld(new T.Vector3(x, y, z));
  foliage.push({ im, bounds: new T.Sphere(center, Math.max(rx, ry) + size * 1.1), total: n });
}

// lights: cool moon, dim sky fill, warm bulb
const fill = new T.HemisphereLight(0x3a4f8a, 0x1a120a, 0.58);
sc.add(fill);
const softFill = new T.DirectionalLight(0xaec4ff, 0.28);
softFill.position.set(-8, 18, 22);
sc.add(softFill);
const moonL = new T.DirectionalLight(0x8fa8ff, 0.8);
moonL.position.set(14, 42, -90);
moonL.castShadow = true;
moonL.shadow.mapSize.set(1024, 1024);
Object.assign(moonL.shadow.camera, { left: -60, right: 60, top: 45, bottom: -45, near: 1, far: 180 });
moonL.shadow.bias = -0.0004;
sc.add(moonL);
const moon = mesh(
  new T.SphereGeometry(3, 24, 16),
  new T.MeshBasicMaterial({ color: 0xf4f1dc, fog: false }),
  14,
  42,
  -90,
);
moon.castShadow = moon.receiveShadow = false;
const halo = glow(0x9db4ff, 30, 14, 42, -89);
const bulbL = new T.PointLight(0xffb44a, 2, 32, 2);
bulbL.position.set(0, 3.1, 1.3);
bulbL.castShadow = true;
bulbL.shadow.mapSize.set(512, 512);
sc.add(bulbL);
const bulb = mesh(
  new T.SphereGeometry(0.13, 12, 8),
  new T.MeshBasicMaterial({ color: 0xfff1b0 }),
  0,
  3.1,
  1.3,
);
bulb.castShadow = false;
const bg = glow(0xffb040, 3, 0, 3.1, 1.3);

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
  var stars = new T.Points(
    g,
    new T.PointsMaterial({ size: 1.7, sizeAttenuation: false, fog: false, color: 0xffffff }),
  );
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
const dome = new T.Mesh(new T.SphereGeometry(240, 32, 16), null);
dome.renderOrder = -2;
sc.add(dome);
const cT = ctex(256, 128, (g, w, h) => {
  for (let i = 0; i < 40; i++) {
    const x = 40 + sr() * 176,
      y = 30 + sr() * 68,
      r = 18 + sr() * 28,
      q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, 'rgba(120,140,190,.35)');
    q.addColorStop(1, 'rgba(120,140,190,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
  }
});
const clouds = [...Array(9)].map((_, i) => {
  const s = new T.Sprite(
    new T.SpriteMaterial({ map: cT, transparent: true, opacity: 0.5, fog: false, depthWrite: false }),
  );
  s.scale.set(90, 45, 1);
  s.position.set(-120 + i * 35, 45 + sr() * 35, -120 - sr() * 40);
  sc.add(s);
  return s;
});
// ground, road
{
  const pos = [],
    col = [],
    idx = [];
  let vi = 0;
  for (let b = 0; b < 12; b++) {
    const a = sr() * 6.283,
      ox = (sr() - 0.5) * 0.4,
      oz = (sr() - 0.5) * 0.4,
      hh = 0.22 + sr() * 0.4,
      w = 0.016 + sr() * 0.012,
      ln = 0.08 + sr() * 0.22,
      dx = Math.cos(a),
      dz = Math.sin(a);
    [
      [0, 0, w],
      [0.45, 0.3, w * 0.8],
      [0.8, 0.75, w * 0.45],
      [1, 1.35, 0],
    ].forEach((l) => {
      const y = l[0] * hh,
        o = ln * l[1],
        X = ox + dx * o,
        Z = oz + dz * o,
        c = 0.25 + l[0] * 0.75;
      (l[2] ? [-1, 1] : [0]).forEach((q) => {
        pos.push(X - dz * l[2] * q, y, Z + dx * l[2] * q);
        col.push(c * 0.35, c * 0.72, c * 0.16);
      });
    });
    idx.push(
      vi,
      vi + 1,
      vi + 2,
      vi + 1,
      vi + 3,
      vi + 2,
      vi + 2,
      vi + 3,
      vi + 4,
      vi + 3,
      vi + 5,
      vi + 4,
      vi + 4,
      vi + 5,
      vi + 6,
    );
    vi += 7;
  }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  tg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  tg.setIndex(idx);
  tg.computeVertexNormals();
  var grassU = { value: 0 };
  const gm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x061206 });
  gm.onBeforeCompile = (s) => {
    s.uniforms.uTime = grassU;
    s.vertexShader =
      'uniform float uTime;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=vec3(position);float sw=sin(uTime*1.3+instanceMatrix[3].x*.6+instanceMatrix[3].z*.4);transformed.x+=sw*position.y*.2;transformed.z+=cos(uTime*1.1+instanceMatrix[3].z*.5)*position.y*.1;',
      );
  };
  const cells = Array.from({ length: 54 }, () => []),
    d = new T.Object3D(),
    cc = new T.Color();
  for (let k = 0; k < 8500; ) {
    const x = -34 + sr() * 90,
      z = -18 + sr() * 60;
    if (Math.abs(x) < 4.4 && z > -2.6 && z < 4.8) continue;
    if (x > -8.6 && x < 3 && z > 11.7 && z < 25) continue;
    if (x > 5.5 && x < 19 && z > -4 && z < 7) continue;
    if (
      nearRoad(x, z, 2.6) ||
      !clear(x, z, 0.3) ||
      inPond(x, z) ||
      (x > 40 && x < 54 && z > 24 && z < 34)
    )
      continue;
    // Keep the random order inside each tile so thinning never cuts a visible strip.
    cells[Math.floor((x + 34) / 10) + 9 * Math.floor((z + 18) / 10)].push(
      x,
      z,
      sr() * 6,
      0.6 + sr() * sr() * 1.3,
      0.18 + sr() * 0.16,
      0.6 + sr() * 0.25,
    );
    k++;
  }
  cells.forEach((data, i) => {
    const total = data.length / 6;
    if (!total) return;
    const grass = new T.InstancedMesh(tg, gm, total);
    for (let j = 0; j < data.length; j += 6) {
      d.position.set(data[j], 0, data[j + 1]);
      d.rotation.y = data[j + 2];
      d.scale.setScalar(data[j + 3]);
      d.updateMatrix();
      grass.setMatrixAt(j / 6, d.matrix);
      grass.setColorAt(j / 6, cc.setHSL(data[j + 4], 0.3, data[j + 5]));
    }
    const bounds = new T.Sphere(new T.Vector3(-29 + (i % 9) * 10, 0.5, -13 + Math.floor(i / 9) * 10), 9);
    patches.push({ grass, bounds, total });
    grass.receiveShadow = true;
    sc.add(grass);
  });
}
{
  const pth = mesh(new T.PlaneGeometry(3, 6), M(0x3a2c1e, { flatShading: false }), 0, 0.025, 6);
  pth.rotation.x = -Math.PI / 2;
  pth.castShadow = false;
}
const gt = new T.TextureLoader().load(soil);
gt.encoding = T.sRGBEncoding;
gt.wrapS = gt.wrapT = T.RepeatWrapping;
gt.repeat.set(300, 300);
const gr = mesh(new T.PlaneGeometry(2400, 2400), M(0xffffff, { map: gt, flatShading: false }), 0, 0, 0);
gr.rotation.x = -Math.PI / 2;
gr.castShadow = false;
for (let i = 0; i < 120; i++) {
  const s = 0.05 + sr() * 0.12;
  mesh(
    new T.DodecahedronGeometry(s),
    M(0x4a3d2e),
    -40 + sr() * 80,
    s * 0.3,
    7.8 + sr() * 3.4,
  ).castShadow = false;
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
for (let i = 0; i < 70; i++) {
  const j = (sr() * PP.length) | 0,
    a = PP[j],
    b = PP[(j + 1) % PP.length],
    u = sr(),
    h = 0.7 + sr() * 0.8;
  cy(
    0.012,
    0.03,
    h,
    M(0x153020),
    a[0] + (b[0] - a[0]) * u,
    h / 2,
    a[1] + (b[1] - a[1]) * u,
    sc,
    4,
  ).castShadow = false;
}
for (let n = 0; n < 45; ) {
  const x = 6 + sr() * 33,
    z = 13 + sr() * 24;
  if (!inPond(x, z) || !inPond(x + 0.8, z) || !inPond(x - 0.8, z)) continue;
  cy(0.5, 0.5, 0.02, M(n % 3 ? 0x1f5a24 : 0x2f6a2a), x, 0.06, z, sc, 9).castShadow = false;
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
  m.position.set(15 + i * 7, 0.09, 19 + i * 3);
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
bx(0.25, 3.2, 4.2, mud, -3.5, 1.9, 0);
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
const jar = (x, y, z, c) => {
  cy(0.11, 0.11, 0.2, M(c, { flatShading: false }), x, y + 0.11, z, sc, 12);
  cy(0.13, 0.13, 0.3, glass, x, y + 0.15, z, sc, 14).castShadow = false;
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
for (let k = 0; k < 34; k++) {
  const t = k / 33;
  mesh(
    new T.SphereGeometry(0.07, 8, 6),
    new T.MeshBasicMaterial({ color: k % 3 ? 0xf08a1c : 0xf5c431 }),
    -3.5 + t * 7,
    3.45 - Math.sin(t * Math.PI * 4) ** 2 * 0.12,
    2.34,
  );
}
// bench & stool
bx(3.8, 0.1, 0.5, wood, -1.6, 0.48, 3.4);
[-3.3, 0.1].forEach((x) => bx(0.1, 0.48, 0.4, wood, x, 0.24, 3.4));
cy(0.25, 0.25, 0.4, wood, 1.7, 0.2, 3.55, sc, 10);

// dog, bicycle, kerosene lantern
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
const bike = new T.Group();
bike.position.set(-5.9, 0.45, 2.3);
bike.rotation.y = 0.35;
sc.add(bike);
{
  const bm = M(0x55524a, { metalness: 0.5, flatShading: false });
  [-0.55, 0.55].forEach((x) => mesh(new T.TorusGeometry(0.42, 0.025, 6, 20), bm, x, 0, 0, bike));
  bx(1, 0.04, 0.04, bm, 0, 0.3, 0, bike);
  bx(0.04, 0.3, 0.04, bm, -0.25, 0.15, 0, bike);
  bx(0.04, 0.34, 0.04, bm, 0.5, 0.25, 0, bike);
  bx(0.04, 0.04, 0.4, bm, 0.5, 0.42, 0, bike);
  bx(0.2, 0.04, 0.1, bm, -0.3, 0.32, 0, bike);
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
glow(0xff9a3a, 1.1, -3.7, 0.2, 4.5);
{
  const l = new T.PointLight(0xff9a3a, 0.7, 7, 2);
  l.position.set(-3.7, 0.5, 4.5);
  sc.add(l);
}
// people
const P = [];
function person(x, z, ry, o) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  sc.add(g);
  const S = (c) => M(c, { flatShading: false, roughness: 0.8 }),
    lm = S(o.lg),
    tm = S(o.sh),
    sk = S(o.sk),
    hm = S(0x100a07),
    dk = S(0x1a0e0a),
    f = o.w,
    hip = o.sit ? 0.55 : 0.92;
  const ball = (r, m, X, Y, Z, p, a, b, c) => {
    const q = mesh(
      r < 0.09 ? new T.SphereGeometry(r, 8, 6) : new T.SphereGeometry(r, 14, 10),
      m,
      X,
      Y,
      Z,
      p,
    );
    q.scale.set(a || 1, b || 1, c || 1);
    return q;
  };
  const piv = (X, Y, Z, p) => {
    const q = new T.Group();
    q.position.set(X, Y, Z);
    p.add(q);
    return q;
  };
  const limb = (a, b, l, m, p) => {
    cy(a, b, l, m, 0, -l / 2, 0, p, 12);
    ball(a, m, 0, 0, 0, p);
    ball(b, m, 0, -l, 0, p);
  };
  const lathe = (pts, m, Y) => {
    const q = mesh(
      new T.LatheGeometry(
        pts.map((v) => new T.Vector2(v[0], v[1])),
        16,
      ),
      m,
      0,
      Y,
      0,
      g,
    );
    q.scale.z = 0.68;
    return q;
  };
  const legs = [-0.095, 0.095].map((X) => {
    const t = piv(X, hip, 0, g),
      m = f ? sk : lm;
    limb(0.085, 0.065, 0.44, m, t);
    const k = piv(0, -0.44, 0, t);
    t.knee = k;
    limb(0.065, 0.042, 0.43, m, k);
    ball(0.06, dk, 0, -0.45, 0.05, k, 0.9, 0.55, 1.8);
    if (o.sit) {
      t.rotation.x = -1.57;
      k.rotation.x = 1.57;
    }
    return t;
  });
  lathe(
    [
      [0, -0.03],
      [0.16, 0],
      [0.135, 0.17],
      [f ? 0.17 : 0.19, 0.4],
      [0.2, 0.5],
      [0.15, 0.57],
      [0.055, 0.61],
      [0, 0.62],
    ],
    tm,
    hip,
  );
  if (f) {
    if (!o.sit)
      lathe(
        [
          [0.25, 0],
          [0.2, 0.4],
          [0.165, 0.78],
          [0.14, 0.95],
        ],
        lm,
        0.08,
      );
    const pl = bx(0.11, 0.66, 0.04, lm, 0, hip + 0.33, 0.13, g);
    pl.rotation.z = -0.55;
  } else if (o.towel) {
    bx(0.09, 0.5, 0.05, S(0xc0392b), -0.14, hip + 0.36, 0.12, g);
  }
  cy(0.05, 0.056, 0.12, sk, 0, hip + 0.65, 0, g, 10);
  const head = piv(0, hip + 0.82, 0, g);
  ball(0.125, sk, 0, 0, 0, head, 0.92, 1.12, 0.96);
  const hr = mesh(new T.SphereGeometry(0.132, 16, 10, 0, 6.283, 0, 1.45), hm, 0, 0.018, -0.012, head);
  hr.scale.set(0.95, 1.12, 1.02);
  hr.rotation.x = -0.35;
  [-1, 1].forEach((q) => {
    ball(0.017, S(0xeeeae0), q * 0.043, 0.012, 0.11, head, 1.2, 0.7, 0.5);
    ball(0.009, dk, q * 0.043, 0.012, 0.12, head);
    bx(0.045, 0.009, 0.012, hm, q * 0.044, 0.043, 0.113, head);
    ball(0.028, sk, q * 0.116, 0, 0, head, 0.5, 1, 0.8);
  });
  mesh(new T.ConeGeometry(0.022, 0.065, 8), sk, 0, -0.018, 0.125, head);
  bx(0.05, 0.012, 0.01, S(0x7a2f2a), 0, -0.066, 0.108, head);
  if (f) {
    ball(0.075, hm, 0, -0.03, -0.13, head);
    ball(0.008, S(0xc0201a), 0, 0.062, 0.114, head);
  } else if (o.mus !== 0) bx(0.065, 0.016, 0.014, hm, 0, -0.047, 0.115, head);
  const arms = [0.235, -0.235].map((X, i) => {
    const a = piv(X, hip + 0.49, 0, g);
    limb(0.058, 0.046, 0.14, tm, a);
    limb(0.043, 0.038, 0.29, sk, a);
    const e = piv(0, -0.29, 0, a);
    limb(0.038, 0.026, 0.26, sk, e);
    ball(0.038, sk, 0, -0.29, 0, e, 0.8, 1.2, 0.6);
    e.rotation.x = o.sit || o.cook ? -0.9 : -0.15;
    a.rotation.z = i ? -0.1 : 0.1;
    return [a, e];
  });
  const arm = arms[0][0],
    el = arms[0][1],
    gl = cy(0.035, 0.03, 0.085, M(0xe6aa46, { emissive: 0x8a5a10 }), 0, -0.32, 0.04, el, 8);
  const stm = [0, 1, 2].map(() => {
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
    gl.add(q);
    return q;
  });
  if (o.cook || o.act) {
    gl.visible = false;
    stm.forEach((q) => (q.visible = false));
  }
  const o2 = {
    g,
    head,
    arm,
    el,
    other: arms[1][0],
    otherElbow: arms[1][1],
    legs,
    stm,
    ph: sr() * 6,
    cook: o.cook,
    act: o.act,
    sit: !!o.sit,
    path: o.path,
    d: 0,
  };
  P.push(o2);
  return o2;
}
const px = [
  [-2.7, 3.7, 0.5, 1, 0x7a4a2a, 0xc9b78a, 0x8a5a3a],
  [-1.6, 3.7, 0.15, 1, 0x3f5a7a, 0x8a2f2a, 0x7b4e32],
  [-0.5, 3.7, -0.3, 1, 0x5a3f6a, 0xd9d2bd, 0x936040],
  [1.7, 3.55, -0.5, 1, 0x2f6a55, 0xb8863a, 0x85563a],
  [3.2, 4.4, -0.8, 0, 0x7a2f2f, 0xa9b8c9, 0x8d5c3c],
];
px.forEach((p) => person(p[0], p[1], p[2], { sit: p[3], lg: p[4], sh: p[5], sk: p[6] }));
const keeper = person(0.6, 0.8, 0.1, { sit: 0, lg: 0x4a3a2a, sh: 0x8a2f2a, sk: 0x7b4e32 });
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
    sh,
    lg: i % 2 ? 0x38475b : 0xe1c9a2,
    sk: i % 3 ? 0x8d5c3c : 0x754225,
    w: i % 3 === 1,
  }),
);
const pot = person(19, 11.9, 0, {
  act: 'pot',
  path: [
    [19, 11.9],
    [34, 11.9],
  ],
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
    2.0,
    0,
    pot.g,
  );
  cy(0.07, 0.09, 0.09, b.material, 0, 2.17, 0, pot.g, 12);
}
person(40.3, 29, Math.PI / 2, { act: 'pray', lg: 0xe8d27a, sh: 0x85563a, sk: 0x85563a, towel: 1 });
const sw = person(44, 20, -0.6, { act: 'sweep', lg: 0x2f6a8a, sh: 0x8a3a6a, sk: 0x7b4e32, w: 1 });
cy(0.015, 0.015, 1.1, M(0x8a6a3a), 0.1, 0.6, 0.45, sw.g, 6).rotation.x = -0.6;
mesh(new T.ConeGeometry(0.14, 0.35, 8), M(0x9a8a3a), 0.1, 0.17, 0.76, sw.g);
person(18.6, 5.6, -1.57, { act: 'water', lg: 0x6a2f7a, sh: 0xc05a3a, sk: 0x936040, w: 1 });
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
const coals = mesh(
  new T.BoxGeometry(1.3, 0.05, 0.5),
  new T.MeshStandardMaterial({ color: 0x3a0a00, emissive: 0xff4a10, emissiveIntensity: 1.6 }),
  GX,
  0.84,
  GZ,
);
coals.castShadow = false;
for (let k = 0; k < 4; k++) bx(1.4, 0.012, 0.012, iron, GX, 0.9, GZ - 0.2 + k * 0.13);
const ckG = new T.SphereGeometry(1, 8, 6),
  ckM = [
    M(0xb8702e, { roughness: 0.55, flatShading: false }),
    M(0x7a4520, { roughness: 0.6, flatShading: false }),
  ],
  stk = M(0x8a6a3a);
for (let k = 0; k < 8; k++) {
  const sx = GX - 0.55 + k * 0.157;
  cy(0.01, 0.01, 0.8, stk, sx, 0.95, GZ, sc, 4).rotation.x = Math.PI / 2;
  for (let j = 0; j < 4; j++) {
    const c = mesh(ckG, ckM[(k + j) % 3 ? 0 : 1], sx, 0.97, GZ - 0.24 + j * 0.16);
    c.scale.set(0.07, 0.055, 0.07 + sr() * 0.02);
    c.castShadow = false;
  }
}
const coalL = new T.PointLight(0xff6a20, 1.8, 10, 2);
coalL.position.set(GX, 1.1, GZ);
sc.add(coalL);
const coalG = glow(0xff5a18, 2.4, GX, 0.95, GZ);
const smT = ctex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(190,190,200,.6)');
  r.addColorStop(1, 'rgba(190,190,200,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});
const smoke = [...Array(10)].map(() => {
  const s = new T.Sprite(
    new T.SpriteMaterial({ map: smT, transparent: true, opacity: 0, depthWrite: false }),
  );
  sc.add(s);
  return s;
});
const sparks = pts(24, 0xff9a3a, 0.12);
sparks.position.set(GX, 0, GZ);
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
  [GX + 1.3, GZ, -Math.PI / 2, 1, 0x7a2f2f, 0x4a6a3a, 0x7b4e32],
  [GX - 1.3, GZ, Math.PI / 2, 1, 0x3f5a7a, 0xc9b78a, 0x936040],
  [GX - 0.3, GZ - 1.5, 0, 1, 0x5a3f6a, 0xa9b8c9, 0x8d5c3c],
].forEach((p) => person(p[0], p[1], p[2], { sit: 0, cook: p[3], lg: p[4], sh: p[5], sk: p[6] }));
// the family home: cream walls, lime-green stepped slabs, striped orange pillars, teal side block
const HG = new T.Group();
HG.position.set(12, 0, 0);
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
const win = (x, y, z, w, h, ry) => {
  const p = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ color: 0x1a1410, emissive: 0x6a3a10, emissiveIntensity: 0.8 }),
  );
  p.position.set(x, y, z);
  p.rotation.y = ry || 0;
  HG.add(p);
};
const WH = 2.8,
  WY = 0.6 + WH / 2;
H(11.2, 0.6, 7.4, M(0x8a8a82, { flatShading: false }), 0, 0.3, 0.6);
export const home = createHome({ HG, person, bx, cy, M, mesh, ctex });
slab(4.2, 6.6, -3.7, 3.47, -0.5);
slab(4.2, 6.6, 3.7, 3.47, -0.5);
slab(4.6, 8, 0, 3.55, 0.5);
H(3.6, 1.5, 3.8, [tealM, wm, wm, wm, wm, wm], 0, 4.5, -1.6);
slab(4.1, 4.3, 0, 5.32, -1.6);
for (let k = 0; k < 4; k++) H(0.06, 0.07, 1.4, gLight, 1.84, 4.95 - k * 0.14, -1.4);
cy(0.5, 0.5, 0.9, M(0xeeeeee, { flatShading: false }), 4.6, 4.1, -2, HG, 14);
win(-0.6, 4.5, 0.32, 1, 0.9);
win(1.82, 4.5, -1.3, 0.9, 1.1, Math.PI / 2);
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
{
  const l = new T.PointLight(0xffd9a0, 1, 10, 2);
  l.position.set(0, 3, 3.2);
  HG.add(l);
}
glow(0xffd9a0, 1.8, 12, 3.2, 3);
glow(0xffa030, 2, 8.4, 1.95, 2.8);
glow(0xffa030, 2, 15.6, 1.95, 2.8);
H(2.2, 2.4, 2.8, tealM, 6.7, 1.8, 0.8);
slab(2.7, 3.3, 6.7, 3.07, 0.8);
for (let i = 0; i < 4; i++)
  H(2.8, 0.48 - 0.12 * i, 0.4, M(0x3a3a38), 0, (0.48 - 0.12 * i) / 2, 4.5 + i * 0.4);
{
  const fb = new T.InstancedMesh(new T.BoxGeometry(0.035, 1.1, 0.035), M(0xa8832f), 70),
    o = new T.Object3D(),
    fm = M(0xa8832f);
  let c = 0;
  [
    [-5.6, -1.5],
    [1.5, 5.6],
  ].forEach((s) => {
    for (let x = s[0]; x <= s[1] && c < 70; x += 0.12) {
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
[-3.75, 3.75].forEach((x) => {
  H(4.5, 0.8, 0.25, M(0x7c7c76), x, 0.4, 6.4);
  H(4.7, 0.06, 0.32, M(0x9a9a94), x, 0.83, 6.4);
});
[
  [-5, 3.9],
  [4.9, 3.8],
].forEach((b) => clump(b[0], 1.1, b[1], 0.8, 0.7, 70, 0.45, HG));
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
TG.position.set(47, 0, 29);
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
  TG.updateMatrixWorld(true);
  const q = TG.localToWorld(new T.Vector3(0, 1.3, 4.8));
  glow(0xffa030, 1.6, q.x, q.y, q.z);
}
const obstacles = [
  ...BL,
  [0, 0, 7.6, 4.8],
  [0, 3.8, 7, 1.3],
  [18.7, 0.8, 2.2, 2.8],
  [8.25, 5.7, 4.5, 1.6],
  [15.75, 5.7, 4.5, 1.6],
  [46, 29, 9.2, 7.4],
  [-20, 2, 6.6, 5],
  [GX, GZ, 2.1, 1.2],
];
const barkMap = new T.TextureLoader().load(willow);
barkMap.encoding = T.sRGBEncoding;
const trunk = M(0xffffff, { map: barkMap });
tree(52, 37, 1.3);
tree(53, 21, 1.4);
tree(1, 19, 1.2);
tree(2, 28, 1.4);
tree(13, 35, 1.2);
tree(38, 37, 1.3);
tree(40, 15, 1);
// buildings placed from the satellite view; heights and fronts are estimates
BL.forEach((b, i) => {
  const [x, z, w, d, h, wc, rc, ty] = b,
    g = new T.Group();
  g.position.set(x, 0, z);
  sc.add(g);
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
  const lit = new T.MeshBasicMaterial({ color: i % 3 ? 0xffb347 : 0x22180f });
  if (i % 3) flick.push(lit);
  [-0.3, 0.3].forEach((q) => B(0.9, 0.9, 0.05, lit, q * w, h * 0.55, f * (d / 2 + 0.03)));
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
// Gramadebati courtyard with its round platform
{
  const [x, z] = [44.3, 21.3];
  const t = mesh(new T.BoxGeometry(8, 0.12, 6), M(0xa86a45), x, 0.06, z);
  cy(1.2, 1.3, 0.4, M(0x777068), x, 0.3, z, sc, 18);
}
// palms, trees, houses, cow
const palms = [];
export function canWalk(x, z) {
  if (!home.canEnter(x, z)) return false;
  if (x < -240 || x > 230 || z < -120 || z > 285 || inPond(x, z) || landscape.containsWater(x, z))
    return false;
  const nearby = blocks.get(cell(x, z));
  if (!nearby) return true;
  for (const b of nearby) {
    if (Math.abs(x - b[0]) < b[2] / 2 + 0.28 && Math.abs(z - b[1]) < b[3] / 2 + 0.28) return false;
  }
  return true;
}
function palm(x, z, h, lean) {
  if (!clear(x, z, 1)) return;
  obstacles.push([x, z, 0.45, 0.45]);
  const g = new T.Group();
  g.position.set(x, 0, z);
  sc.add(g);
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22,
      c = cy(
        0.16 - 0.07 * t,
        0.2 - 0.07 * t,
        h / 22 + 0.04,
        M(i % 2 ? 0x5a4634 : 0x46362a),
        lean * t * t,
        h * t,
        0,
        g,
        9,
      );
    c.rotation.z = (-2 * lean * t) / h;
  }
  const crown = new T.Group();
  crown.position.set(lean, h, 0);
  g.add(crown);
  for (let i = 0; i < 15; i++) {
    const len = 3 + sr(),
      fg = new T.PlaneGeometry(1.5, len, 2, 10),
      a = fg.attributes.position,
      up = 0.9 - sr() * 0.7;
    for (let j = 0; j < a.count; j++) {
      const t = a.getY(j) / len + 0.5,
        ax = a.getX(j);
      a.setXYZ(j, ax, t * len * up - t * t * len * 0.75 - Math.abs(ax) * 0.35, t * len * 0.85);
    }
    fg.computeVertexNormals();
    const f = mesh(fg, frondM, 0, 0, 0, crown);
    f.rotation.y = i * 2.4;
    f.castShadow = false;
  }
  for (let i = 0; i < 6; i++)
    mesh(
      new T.SphereGeometry(0.19, 10, 8),
      M(0x6f7a24),
      Math.cos(i) * 0.25,
      -0.25 - (i % 2) * 0.15,
      Math.sin(i) * 0.25,
      crown,
    );
  palms.push({ crown, p: sr() * 6 });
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
  const bark = M(0x4a3322);
  cy(0.17 * s, 0.36 * s, 2.8 * s, trunk, x, 1.4 * s, z, sc, 9);
  [
    [-0.9, 3.2, 0.3],
    [0.95, 3.3, -0.2],
    [0.1, 3.7, -0.8],
    [0, 3.6, 0.8],
  ].forEach((q) => {
    const v = new T.Vector3(q[0] * s, (q[1] - 2.2) * s, q[2] * s),
      L = v.length(),
      b = cy(0.05 * s, 0.13 * s, L, bark, x + v.x / 2, 2.2 * s + v.y / 2, z + v.z / 2, sc, 6);
    b.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    clump(x + q[0] * s, q[1] * s + 0.2, z + q[2] * s, 1.25 * s, 0.95 * s, 55, 0.85 * s);
  });
  clump(x, 4.3 * s, z, 1.5 * s, 1.1 * s, 80, 0.9 * s);
}
tree(-9, -1, 1.2);
tree(7, -6, 1);
tree(-19, -8, 1.3);
tree(28, 2, 1.2);
tree(-24, 2, 1.1);
function house(x, z, w, d, h, ry, lit) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  sc.add(g);
  bx(w, h, d, mud, 0, h / 2, 0, g);
  const r = mesh(new T.ConeGeometry(w * 0.78, h * 0.7, 4), M(0x4a3a1f), 0, h + h * 0.35, 0, g);
  r.rotation.y = Math.PI / 4;
  r.scale.z = d / w;
  [
    [0.2, 0.5, 0.9],
    [0.7, 0.65, 0.6],
  ].forEach((q, i) => {
    const p = new T.Mesh(
      new T.PlaneGeometry(q[2] * 0.6, q[2]),
      new T.MeshBasicMaterial({ color: lit ? 0xffb347 : 0x0c0907 }),
    );
    p.position.set(-w / 2 + q[0] * w * 0.8, q[1] * h * 0.9, d / 2 + 0.01);
    g.add(p);
    if (lit) {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map: glowT,
          color: 0xffa030,
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.6,
        }),
      );
      s.scale.set(2.2, 2.2, 1);
      s.position.copy(p.position);
      s.position.z += 0.2;
      g.add(s);
    }
  });
}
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
  [46, -6],
  [54, -6],
  [46, -15],
  [54, -15],
].forEach((a) => {
  bx(6.5, 0.1, 7.5, M(0x274a1e), a[0], 0.05, a[1]);
  for (let k = -2; k <= 2; k++) bx(0.3, 0.3, 7, M(0x3f7a2a), a[0] + k * 1.2, 0.2, a[1]);
});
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
[
  [5, -12],
  [-12, -4],
  [-16, 6.2],
  [22, -7],
  [44, 8],
  [-8, -7],
  [4, 14.5],
  [-22, 13],
  [36, 40],
].forEach((a) => {
  for (let k = 0; k < 3; k++) {
    const x = a[0] + (sr() - 0.5) * 1.4,
      z = a[1] + (sr() - 0.5) * 1.4,
      h = 1.3 + sr();
    if (!clear(x, z, 0.3)) continue;
    cy(0.07, 0.12, h, M(0x5f7a2a), x, h / 2, z);
    for (let i = 0; i < 7; i++) {
      const fg = new T.PlaneGeometry(0.7, 1.9, 1, 6),
        q = fg.attributes.position;
      for (let j = 0; j < q.count; j++) {
        const t = q.getY(j) / 1.9 + 0.5;
        q.setXYZ(j, q.getX(j) * Math.sin(0.15 + t * 2.9), t * 1.6 - t * t * 1.1, t * 1.3);
      }
      fg.computeVertexNormals();
      mesh(
        fg,
        M(i % 2 ? 0x4f9a32 : 0x3d8228, { side: T.DoubleSide, flatShading: false, emissive: 0x0a1c06 }),
        x,
        h,
        z,
      ).rotation.y = i * 0.9 + k;
    }
  }
});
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
// rusty bell, rider-less cycle
mesh(
  new T.SphereGeometry(0.07, 10, 6, 0, 6.283, 0, 1.57),
  M(0x8a4a1a, { metalness: 0.7 }),
  0.5,
  0.45,
  0.18,
  bike,
);
// fishing friends, and an old man resting under a tree
const bobs = [
  [14, 0x3f5a7a],
  [15.7, 0x2f6a55],
].map((a, i) => {
  const x = a[0];
  bx(0.6, 0.4, 0.6, F(0x66665e), x, 0.2, 12.6);
  const angler = person(x, 12.6, 0, { act: 'social', lg: 0xd9d2bd, sh: a[1], sk: 0x8d5c3c, towel: !i });
  angler.bank = { x, z: 12.6, face: { x, z: 16 } };
  angler.gear = new T.Group();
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
person(-9, -0.2, 0, { sit: 1, act: 'rest', lg: 0xd9d2bd, sh: 0xc9b78a, sk: 0x7b4e32, towel: 1 });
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
    m.position.set(a[0], 0.085, a[1]);
    return m;
  }),
  splash = ring();
const fish = new T.Group();
sc.add(fish);
{
  const m = M(0xc8d4e0, { metalness: 0.6, roughness: 0.3, emissive: 0x223044 });
  mesh(new T.SphereGeometry(0.16, 12, 8), m, 0, 0, 0, fish).scale.set(2, 0.8, 0.6);
  mesh(new T.ConeGeometry(0.14, 0.22, 4), m, -0.4, 0, 0, fish).rotation.z = -1.57;
}
// tube light outside the shop, far lights between trees, clouds over the moon
const tubeM = new T.MeshBasicMaterial({ color: 0xf4faff });
bx(1.8, 0.07, 0.07, tubeM, 0, 3.22, 2.36);
const tubeL = new T.PointLight(0xdfefff, 0.9, 7, 2);
tubeL.position.set(0, 3, 2.8);
sc.add(tubeL);
const far = [
  [-46, 2, -30],
  [64, 2.4, 34],
  [-20, 3, 50],
].map((a) => glow(0xffb860, 1.6, ...a));
const veil = [0, 1, 2].map((i) => {
  const q = new T.Sprite(
    new T.SpriteMaterial({ map: cT, color: 0x8090b0, transparent: true, depthWrite: false, fog: false }),
  );
  q.scale.set(24 - i * 3, 11, 1);
  sc.add(q);
  return q;
});
const windowGlass = new T.Color(0x26333b);
function life(t, power) {
  const cx = 14 + ((t * 1.3 + 20) % 60) - 30;
  veil.forEach((q, i) => q.position.set(cx + (i - 1) * 7, 42 + (i % 2) * 3, -84 + i));
  flick.forEach((m, i) =>
    m.color
      .setHex(0xffb347)
      .multiplyScalar(Math.sin(t * 0.23 + i * 2.1) > 0.8 ? 0.75 + 0.25 * Math.sin(t * 19 + i) : 1)
      .lerp(windowGlass, 1 - power),
  );
  const on2 = Math.sin(t * 1.7) + Math.sin(t * 4.3) > -1.35 || Math.sin(t * 40) > 0;
  tubeM.color.setHex(on2 ? 0xf4faff : 0x4a5258);
  tubeL.intensity = (on2 ? 0.9 : 0.15) * power;
  lan.rotation.z = Math.sin(t * 1.8) * 0.22;
  lan.rotation.x = Math.sin(t * 1.1) * 0.08;
  ks.forEach((q, i) => {
    const u = (t * 0.14 + i / 9) % 1;
    q.position.set(HX + 2.1 + u * 1.6, 4.4 + u * 3, HZ - 1);
    q.scale.setScalar(0.4 + u * 2);
    q.material.opacity = Math.sin(u * 3.14) * 0.35;
  });
  clothes.forEach((m, i) => {
    m.rotation.x = 0.18 + Math.sin(t * 1.9 + i) * 0.22;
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
  const n = Math.floor(t / 5),
    u = (t % 5) / 1.1,
    [fx, fz] = lil[(n * 7 + 3) % lil.length];
  fish.visible = u < 1;
  fish.position.set(fx + u * 1.4, Math.sin(u * 3.14) * 1.3, fz + 0.7);
  fish.rotation.z = 1.1 - u * 2.2;
  splash.position.set(fx + 1.4, 0.1, fz + 0.7);
  splash.scale.setScalar(0.2 + Math.max(0, u - 1) * 1.2);
  splash.material.opacity = u > 1 && u < 2.5 ? (2.5 - u) * 0.4 : 0;
  far.forEach((q, i) => (q.material.opacity = power * (0.7 + 0.3 * Math.sin(t * 2 + i * 3))));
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
addRoads({ sc, roads: lanes });
const landscape = addLandscape({ sc, ctex, createWater, nearRoad, BL });
addSettlements(sc, obstacles, nearRoad, landscape.containsWater);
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
let updateCrowd = () => {};
addDetails({ sc, BL, HG, TG, HX, HZ, bx, cy, M, mesh, ctex });
const night = createNight({
  fill,
  moonL,
  moon,
  halo,
  dome,
  skyT,
  stars,
  gr,
  waters,
  nearRoad,
  home,
  community,
});
const glows = [];
export const pickable = [];
{
  const moving = new Set([dogB, tail, ...hooves, flag, coals, ...clothes, ...bobs, ...home.moving]);
  for (const p of P) if (p.path || p.act === 'social') p.g.traverse((o) => (o.castShadow = false));
  fish.traverse((o) => (o.castShadow = false));
  batch(sc, moving);
  sc.traverseVisible((o) => {
    if (
      o.isSprite &&
      o.material.map === glowT &&
      o.parent === sc &&
      o !== halo &&
      o !== coalG &&
      o !== bg &&
      o !== shoot &&
      !far.includes(o)
    )
      glows.push(o);
    if (
      o.isMesh &&
      (!o.isInstancedMesh || o.userData.pickable) &&
      o !== dome &&
      o !== moon &&
      (waters.some((w) => w.pond === o) || o.material.fog !== false)
    )
      pickable.push(o);
  });
}
export const activities = createActivities({ sc, bx, cy, M, mesh, keeper, community, cow });
{
  // Keep ground, bark and painted textures crisp at grazing angles.
  const maxAniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  const seen = new Set();
  sc.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      for (const key of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) {
        const t = m[key];
        if (!t || seen.has(t)) continue;
        seen.add(t);
        t.anisotropy = maxAniso;
        t.needsUpdate = true;
      }
  });
}
{
  const social = community.locals.map((a) => a.p);
  setupCharacters(social, P.filter((p) => !social.includes(p)), {
    scene: sc,
    roads,
    canWalk: street,
  })
    .then((update) => {
      if (update) updateCrowd = update;
    })
    .catch((error) =>
      console.warn('Skinned villagers unavailable, keeping procedural rigs:', error),
    );
}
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
  const ahead = route.getPointAt((progress + 2 / routeLength) % 1, point);
  const blocked =
    (player && Math.hypot(player.x - ahead.x, player.z - ahead.z) < 1.6) ||
    community.locals.some((a) => a.pos.distanceToSquared(ahead) < 1.5);
  rider.speed += ((blocked ? 0 : 3.6) - rider.speed) * Math.min(1, dt * 6);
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
new GLTFLoader().load(lampUrl, ({ scene }) => {
  const bounds = new T.Box3().setFromObject(scene);
  const scale = 0.44 / (bounds.max.y - bounds.min.y);
  scene.scale.setScalar(scale);
  scene.position.set(13.1, 0.65 - bounds.min.y * scale, 2.55);
  sc.add(scene);
});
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
export function animate(ms, dt, player) {
  const t = (ms / 1000) * slow;
  const fl = 0.94 + 0.06 * Math.sin(t * 13) * Math.sin(t * 2.3);
  const power = night(t, dt, player);
  home.update(t, dt);
  traffic(dt, player);
  community.update(dt * slow, 0, cam.position);
  updateCrowd(dt * slow, cam.position, t);
  for (const a of community.locals) {
    a.p.g.visible = cam.position.y < 120;
    if (a.p.g.visible) {
      if (a.p.rig) a.p.rig.update(dt * slow, a, t);
      else gesture(a, t, dt);
    } else if (a.p.gear) a.p.gear.visible = false;
  }
  bulbL.intensity = 2 * fl * power;
  bg.material.opacity = fl * power;
  for (const sprite of glows) sprite.material.opacity = power;
  P.forEach((p) => {
    if (p.act === 'social' || p.act === 'family' || p.rig) return;
    const ph = (t * 0.22 + p.ph) % 1,
      lift = ph < 0.22 ? Math.sin((ph / 0.22) * Math.PI) : 0;
    if (!p.act)
      p.arm.rotation.x = p.cook
        ? -1.15 + Math.sin(t * (p.cook === 2 ? 9 : 1.2) + p.ph) * (p.cook === 2 ? 0.35 : 0.15)
        : -0.25 - lift * 1.9;
    p.head.rotation.y = Math.sin(t * 0.7 + p.ph) * 0.35;
    p.g.rotation.z = Math.sin(t * 1.2 + p.ph) * 0.01;
  });
  P.forEach((p) => {
    if (p.act === 'social' || p.act === 'family') return;
    if (p.rig) {
      if (p.path) {
        const [a, b] = p.path,
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        p.d += dt * slow * 0.9;
        const q = p.d % (2 * L),
          back = q > L,
          u = (back ? 2 * L - q : q) / L;
        p.g.position.set(a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u);
        p.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0);
      }
      p.rig.updateStatic(dt * slow);
      return;
    }
    const w = Math.sin(t * 4.5 + p.ph);
    if (p.path) {
      const [a, b] = p.path,
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      p.d += dt * slow * 0.9;
      const q = p.d % (2 * L),
        back = q > L,
        u = (back ? 2 * L - q : q) / L;
      p.g.position.set(a[0] + (b[0] - a[0]) * u, Math.abs(w) * 0.025, a[1] + (b[1] - a[1]) * u);
      p.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0);
      p.legs[0].rotation.x = w * 0.45;
      p.legs[1].rotation.x = -w * 0.45;
      p.other.rotation.x = w * 0.35;
      if (p.act === 'pot') {
        p.arm.rotation.x = -2.7;
        p.el.rotation.x = -0.6;
      } else p.arm.rotation.x = -w * 0.35;
    } else if (p.act === 'pray') {
      p.arm.rotation.x = -1.2 + Math.sin(t * 1.6) * 0.25;
      p.other.rotation.x = -1.2;
      p.arm.rotation.z = Math.cos(t * 1.6) * 0.25;
    } else if (p.act === 'rest') {
      p.arm.rotation.x = -0.5;
      p.other.rotation.x = -0.5;
    } else if (p.act) {
      p.arm.rotation.x = -0.7 + Math.sin(t * (p.act === 'sweep' ? 3 : 1)) * 0.3;
      p.other.rotation.x = -0.6;
    }
  });
  palms.forEach((p) => {
    p.crown.rotation.z = Math.sin(t * 0.8 + p.p) * 0.04;
    p.crown.rotation.x = Math.cos(t * 0.6 + p.p) * 0.03;
  });
  graze(t, dt, player);
  tail.rotation.z = Math.sin(t * 2) * 0.4;
  const fp = ff.geometry.attributes.position;
  fb.forEach((f, i) => {
    fp.setXYZ(
      i,
      f.x + Math.cos(t * 0.4 + f.p) * 1.6,
      f.y + Math.sin(t * 0.7 + f.p) * 0.5,
      f.z + Math.sin(t * 0.35 + f.p) * 1.6,
    );
  });
  fp.needsUpdate = true;
  ff.material.opacity = 0.55 + 0.35 * Math.sin(t * 1.3);
  mo.material.opacity = power;
  const mp = mo.geometry.attributes.position;
  for (let i = 0; i < 7; i++) {
    const q = t * (1.5 + i * 0.2) + i * 2,
      r = 0.5 + i * 0.12;
    mp.setXYZ(i, Math.cos(q) * r, 3.1 + Math.sin(q * 1.3) * r * 0.6, 1.3 + Math.sin(q) * r);
  }
  mp.needsUpdate = true;
  stars.rotation.y = t * 0.002;
  grassU.value = t;
  windU.value = t;
  flag.rotation.y = Math.sin(t * 3) * 0.3;
  coalL.intensity = 1.7 + 0.5 * Math.sin(t * 11) * Math.sin(t * 5.3);
  coals.material.emissiveIntensity = 1.5 + 0.4 * Math.sin(t * 8);
  coalG.material.opacity = 0.8 + 0.2 * Math.sin(t * 9);
  smoke.forEach((s, i) => {
    const q = (t * 0.18 + i / 10) % 1;
    s.position.set(
      GX + q * 0.9 + Math.sin(t * 0.5 + i) * 0.3 * q,
      0.95 + q * 3.2,
      GZ + Math.cos(i) * 0.2 * q,
    );
    s.scale.setScalar(0.5 + q * 2.2);
    s.material.opacity = Math.sin(q * Math.PI) * 0.18;
  });
  {
    const sp = sparks.geometry.attributes.position;
    for (let i = 0; i < 24; i++) {
      const q = (t * 0.4 + i * 0.137) % 1;
      sp.setXYZ(i, Math.sin(i * 7 + t) * 0.35 * q, 0.9 + q * 1.8, Math.cos(i * 5) * 0.25 * q);
    }
    sp.needsUpdate = true;
    sparks.material.opacity = 0.6 + 0.4 * Math.sin(t * 9);
  }
  clouds.forEach((c, i) => {
    c.position.x += dt * 0.6 * (1 + (i % 3) * 0.3);
    if (c.position.x > 140) c.position.x = -140;
  });
  rip.forEach((m, i) => {
    const q = (t * 0.18 + i / 3) % 1;
    m.scale.setScalar(0.2 + q * 2.6);
    m.material.opacity = (1 - q) * 0.35;
  });
  mist.forEach((s) => {
    s.position.x = s.userData.x + Math.sin(t * 0.1 + s.userData.p) * 2.5;
  });
  bats.forEach((b, i) => {
    b.position.set(-60 + ((t * 4 + i * 35) % 160), 30 + Math.sin(t * 0.8 + i) * 6 + i * 3, -60);
    b.scale.x = 3 * (0.4 + 0.6 * Math.abs(Math.sin(t * 10 + i)));
  });
  {
    const ph = t % 11;
    shoot.material.opacity = ph < 1 ? 1 - ph : 0;
    shoot.position.set(20 - ph * 60, 70 - ph * 25, -120);
  }
  dogB.scale.y = 0.7 + Math.sin(t * 1.6) * 0.03;
  P.forEach((p) =>
    p.stm.forEach((s, k) => {
      const q = (t * 0.5 + k / 3 + p.ph) % 1;
      s.position.set(Math.sin(q * 6 + k) * 0.03, 0.07 + q * 0.35, 0);
      s.material.opacity = (1 - q) * 0.35;
      s.scale.setScalar(0.08 + q * 0.2);
    }),
  );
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
}
