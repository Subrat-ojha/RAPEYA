import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import anatomy from './assets/anatomy.json' with { type: 'json' };

// MakeHuman CC0 extracts, quantized in tenths of a millimetre.
function anatomyMesh(data) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(data.position, 3));
  g.setIndex(data.index);
  g.scale(0.0001, 0.0001, 0.0001);
  g.computeVertexNormals();
  return g;
}
const face = anatomyMesh(anatomy.head),
  hand = anatomyMesh(anatomy.hand);
const rightHand = hand.clone().scale(-1, 1, 1);
const triangles = rightHand.index.array;
for (let i = 0; i < triangles.length; i += 3) {
  const first = triangles[i];
  triangles[i] = triangles[i + 1];
  triangles[i + 1] = first;
}
const ball = new T.SphereGeometry(1, 10, 7);
const shared = new WeakMap();
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const shoe = 0x241913;
const faces = new Set();
let nextFace = 0;

// One skinned draw per person, including the eyelids, brows and speaking jaw.
export function updateFaces(t, camera) {
  const eye = camera.position || camera;
  for (const ref of faces) {
    const f = ref.deref();
    if (!f) {
      faces.delete(ref);
      continue;
    }
    if (!f.g.visible) continue;
    const distanceSq = f.g.position.distanceToSquared(eye);
    f.body.geometry = distanceSq > 12 ** 2 ? f.far : f.near;
    if (distanceSq > 12 ** 2) continue;
    const phase = t + f.offset;
    const beat = phase % f.period;
    const blink = Math.min(1, Math.abs(beat - 0.08) / 0.085);
    f.eyes.scale.y = f.sleeping ? 0.025 : Math.max(0.025, blink * (f.mood < 0 ? 0.78 : 1));
    f.brows.position.y = f.sleeping ? -0.002 : f.mood * 0.003;
    const voice = f.talking && !f.sleeping ? Math.abs(Math.sin(phase * 12) * Math.cos(phase * 4)) : 0;
    f.jaw.position.y = -0.009 * voice;
    f.corners.position.y = f.sleeping ? 0 : (f.talking ? 0.003 : 0) + f.mood * 0.005;
  }
}

// Elliptical garment sections: height, half width, half depth, forward offset.
function cut(rows, pleats = 0) {
  const pos = [],
    index = [],
    n = pleats ? 36 : 20;
  for (const [y, w, d, z = 0] of rows) {
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        f = 1 + pleats * Math.sin(a * 9 + y * 3);
      pos.push(w * Math.sin(a) * f, y, z + d * Math.cos(a) * f);
      if (base) {
        const j = base + i,
          k = base + ((i + 1) % n);
        index.push(j - n, k - n, j, k - n, k, j);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const shirt = cut(
  [
    [-0.062, 0.16, 0.115],
    [-0.05, 0.186, 0.135],
    [0.045, 0.176, 0.132],
    [0.052, 0.18, 0.134],
    [0.11, 0.16, 0.118],
    [0.16, 0.158, 0.116],
    [0.31, 0.175, 0.125],
    [0.39, 0.197, 0.14, 0.006],
    [0.455, 0.214, 0.129],
    [0.49, 0.212, 0.112],
    [0.528, 0.175, 0.095],
    [0.553, 0.099, 0.078],
    [0.56, 0.048, 0.045],
  ],
  0.016,
);
const collar = cut([
  [0.529, 0.097, 0.086],
  [0.556, 0.096, 0.08],
  [0.58, 0.085, 0.074],
  [0.58, 0.068, 0.062],
]);
const thigh = cut([
  [-0.46, 0.052, 0.061],
  [-0.42, 0.069, 0.078],
  [-0.392, 0.071, 0.081],
  [-0.38, 0.068, 0.078],
  [-0.28, 0.08, 0.09],
  [-0.17, 0.091, 0.11],
  [-0.075, 0.093, 0.122],
  [0.01, 0.091, 0.11],
  [0.075, 0.053, 0.06],
]);
const shin = cut([
  [-0.414, 0.057, 0.066],
  [-0.401, 0.066, 0.069],
  [-0.37, 0.06, 0.065],
  [-0.31, 0.057, 0.065],
  [-0.155, 0.072, 0.078, -0.008],
  [-0.055, 0.066, 0.076],
  [0, 0.069, 0.077],
  [0.042, 0.055, 0.057],
]);
const sleeve = cut(
  [
    [-0.195, 0.065, 0.069],
    [-0.19, 0.07, 0.074],
    [-0.17, 0.069, 0.074],
    [-0.05, 0.077, 0.084],
    [0, 0.08, 0.085],
    [0.042, 0.061, 0.067],
    [0.065, 0.025, 0.029],
    [0.068, 0, 0],
  ],
  0.023,
);
const forearm = cut([
  [-0.268, 0.028, 0.032],
  [-0.21, 0.033, 0.037],
  [-0.09, 0.047, 0.048],
  [-0.04, 0.048, 0.048],
  [0, 0.04, 0.041],
  [0.027, 0.033, 0.033],
]);
const skirt = cut(
  [
    [-0.834, 0.244, 0.21],
    [-0.8, 0.24, 0.205],
    [-0.57, 0.218, 0.18],
    [-0.37, 0.193, 0.162],
    [-0.15, 0.192, 0.148],
    [0, 0.186, 0.131],
    [0.095, 0.155, 0.115],
  ],
  0.044,
);
const border = cut(
  [
    [-0.835, 0.247, 0.213],
    [-0.807, 0.244, 0.21],
  ],
  0.044,
);
const lap = cut(
  [
    [-0.44, 0.204, 0.086, 0.415],
    [-0.397, 0.206, 0.09, 0.413],
    [-0.09, 0.219, 0.1, 0.417],
    [0, 0.214, 0.094, 0.417],
    [0.06, 0.198, 0.075, 0.413],
    [0.085, 0.177, 0.01, 0.4],
  ],
  0.032,
);
const lapTop = cut(
  [
    [-0.08, 0.191, 0.232, 0.21],
    [0.045, 0.212, 0.268, 0.206],
    [0.08, 0.19, 0.247, 0.205],
    [0.1, 0.166, 0.203, 0.193],
    [0.118, 0.11, 0.13, 0.18],
    [0.12, 0, 0, 0.18],
  ],
  0.016,
);
const trim = 0xe4ad50;

// A single folded strip runs from the front, over the shoulder and down the back.
// Each row gives the centre, half-width and slope of the woven cloth.
function drape(rows, checks) {
  const pos = [], index = [], weave = [];
  const n = 16;
  for (let j = 0; j < rows.length; j++) {
    const [x, y, z, w, slope = 0] = rows[j];
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1;
      const fold = 0.004 * Math.cos(u * 11 + j * 0.23);
      pos.push(x + w * u, y + slope * u, z + fold - Math.sign(z) * 0.009 * u * u);
      const edge = Math.min(i, n - i);
      const diamond = Math.abs((i % 8) - 4) + Math.abs((j % 6) - 3);
      weave.push(checks ? (i % 4 === 0 || j % 4 === 0 || j === 2 ? 1 : 0)
        : edge === 1 || diamond === 2 ? 1 : edge === 0 || diamond === 0 ? 2 : 0);
      if (!i || !j) continue;
      const k = weave.length - 1;
      index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.userData.weave = weave;
  return g;
}
const pallu = drape([
  [-0.085, 0.003, 0.142, 0.107, -0.04],
  [-0.08, 0.055, 0.148, 0.11, -0.045],
  [-0.069, 0.095, 0.142, 0.116, -0.05],
  [-0.049, 0.14, 0.136, 0.116, -0.05],
  [-0.022, 0.19, 0.139, 0.115, -0.05],
  [0.004, 0.24, 0.143, 0.11, -0.05],
  [0.031, 0.29, 0.15, 0.105, -0.045],
  [0.059, 0.34, 0.158, 0.103, -0.04],
  [0.082, 0.39, 0.158, 0.1, -0.035],
  [0.105, 0.435, 0.143, 0.091, -0.03],
  [0.121, 0.476, 0.122, 0.08, -0.025],
  [0.136, 0.515, 0.096, 0.072, -0.019],
  [0.142, 0.549, 0.057, 0.066, -0.018],
  [0.142, 0.564, 0, 0.066, -0.018],
  [0.142, 0.55, -0.068, 0.066, -0.018],
  [0.134, 0.497, -0.111, 0.075],
  [0.12, 0.417, -0.142, 0.087],
  [0.103, 0.322, -0.136, 0.093],
  [0.092, 0.219, -0.129, 0.098],
  [0.075, 0.115, -0.142, 0.102],
  [0.062, 0.013, -0.158, 0.109],
  [0.055, -0.09, -0.17, 0.108, 0.023],
]);
const gamcha = drape([
  [-0.113, 0.062, 0.151, 0.056], [-0.116, 0.084, 0.148, 0.057],
  [-0.121, 0.106, 0.144, 0.057], [-0.119, 0.133, 0.14, 0.058],
  [-0.115, 0.172, 0.132, 0.059], [-0.115, 0.224, 0.128, 0.06],
  [-0.119, 0.276, 0.131, 0.061], [-0.123, 0.329, 0.139, 0.061],
  [-0.124, 0.385, 0.144, 0.062], [-0.129, 0.445, 0.134, 0.063],
  [-0.13, 0.496, 0.11, 0.064], [-0.13, 0.541, 0.07, 0.063],
  [-0.13, 0.564, 0, 0.064], [-0.13, 0.544, -0.073, 0.065],
  [-0.129, 0.49, -0.12, 0.064], [-0.124, 0.405, -0.142, 0.061],
  [-0.117, 0.313, -0.134, 0.058], [-0.111, 0.235, -0.131, 0.057],
  [-0.107, 0.161, -0.137, 0.059], [-0.106, 0.134, -0.14, 0.058],
  [-0.105, 0.109, -0.142, 0.058],
], true);
const lungi = cut(Array.from({ length: 33 }, (_, i) => {
  const u = i / 32;
  return [-0.747 + 0.8 * u, 0.233 - u * 0.043, 0.21 - u * 0.063];
}), 0.025);

function scalp(female, variant) {
  const g = new T.SphereGeometry(1, 32, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = g.attributes.uv.getX(i) * 2 * Math.PI,
      u = 1 - g.attributes.uv.getY(i);
    const front = Math.sin(a),
      side = -Math.cos(a);
    const recede = variant === 2 ? 0.34 * Math.max(front, 0) : 0;
    const edge = 1.66 - 0.55 * front + 0.25 * Math.max(0, -front) + 0.06 * Math.cos(a * 3 + variant) - recede;
    const v = u * edge,
      r = Math.sin(v),
      wave = 0.003 * Math.sin(9 * a + v * 6) * r;
    pos.setXYZ(
      i,
      side * ((female ? 0.108 : 0.093) + wave) * r,
      0.008 + (0.128 + (female ? 0.019 : variant === 1 ? 0.012 : 0.004)) * Math.cos(v) + wave,
      -0.009 + front * ((female ? 0.145 : 0.133) + wave) * r,
    );
  }
  g.computeVertexNormals();
  return g;
}
const styles = [scalp(false, 0), scalp(false, 1), scalp(false, 2), scalp(true, 0)];

// Tapered locks follow the head at the roots and the shoulders at the ends.
function lock(path, radius) {
  const curve = new T.CatmullRomCurve3(path.map((xyz) => new T.Vector3(...xyz)));
  const geo = new T.TubeGeometry(curve, 20, radius, 8);
  const pos = geo.attributes.position,
    center = new T.Vector3(),
    vertex = new T.Vector3();
  for (let j = 0; j <= 20; j++) {
    const u = j / 20;
    curve.getPointAt(u, center);
    const thickness = Math.min(1, (1 - u) * 4, 0.55 + u * 3);
    for (let k = 0; k <= 8; k++) {
      const i = j * 9 + k;
      vertex.fromBufferAttribute(pos, i).sub(center).multiplyScalar(thickness).add(center);
      pos.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
const locks = [];
for (let i = -4; i <= 4; i++) {
  const x = i * 0.024;
  locks.push(
    lock(
      [
        [x * 0.55, 0.1, -0.045],
        [x, 0.015, -0.095],
        [x * 1.15, -0.135, -0.122],
        [x * 1.42 + 0.012, -0.29, -0.174],
        [x * 1.35 - 0.01, -0.43, -0.165],
        [x * 1.24, -0.62 + Math.abs(x) * 1.24, -0.152],
      ],
      0.04,
    ),
  );
}
for (const s of [-1, 1]) {
  for (let i = 0; i < 3; i++) {
    const x = s * (0.085 + i * 0.015);
    locks.push(
      lock(
        [
          [s * 0.009, 0.128, 0.043],
          [x * 0.84, 0.08, 0.055],
          [x, 0.002, 0.024],
          [x * 1.2, -0.105, 0.025],
          [x * 1.28, -0.174, 0.108],
          [x * 1.2, -0.255, 0.146],
          [x * 1.45, -0.35, 0.149],
          [x * 1.22, -0.47 + i * 0.04, 0.162],
        ],
        0.022,
      ),
    );
  }
}

for (const strand of locks) strand.userData.lock = true;
export function human(o) {
  const cached = shared.get(o);
  const g = new T.Group(),
    bones = [],
    pieces = [],
    close = [],
    distant = [],
    fabric = [];
  const female = !!o.w,
    skin = new T.Color(o.sk).multiplyScalar(1.3),
    pants = o.lg;
  const top = new T.Color(o.sh),
    cloth = new T.Color(pants);
  const dark = top.clone().multiplyScalar(0.54);
  const variant = o.variant ?? ((o.sh ^ (o.lg >>> 5)) & 255);
  const child = !!o.child;
  const elder = !child && !o.act?.includes('family') && variant % 7 === 2 && o.mus !== 0;
  const wrapped = !female && !child && !o.sit && (o.towel || (o.variant != null && variant % 3 === 0));
  const hair = elder ? 0x847d74 : [0x130d0b, 0x241612, 0x0e0b0d][variant % 3];
  const build = child ? 0.92 : (female ? 0.91 : 0.969) + (variant % 5) * 0.038;
  const gold = new T.Color(trim),
    ivory = new T.Color(0xf6e8cb);
  function joint(parent, x, y, z) {
    const bone = new T.Bone();
    bone.position.set(x, y, z);
    parent.add(bone);
    bone.userData.index = bones.length;
    bones.push(bone);
    return bone;
  }
  const hips = joint(g, 0, 0.92, 0),
    torso = joint(hips, 0, 0, 0),
    head = joint(torso, 0, 0.712, 0.016);
  const eyes = joint(head, 0, 0, 0),
    brows = joint(head, 0, 0, 0),
    jaw = joint(head, 0, 0, 0),
    corners = joint(head, 0, 0, 0);
  let count = 0;
  function add(bone, shape, tint, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, tilt = 0, target = pieces) {
    if (cached) return;
    const geo = shape.clone();
    geo.deleteAttribute('uv');
    geo.scale(w, h, d);
    if (tilt) geo.rotateZ(tilt);
    geo.translate(x, y, z);
    bone.updateWorldMatrix(true, false);
    geo.applyMatrix4(bone.matrixWorld);
    const pos = geo.attributes.position,
      n = pos.count,
      rgb = new Float32Array(n * 3),
      indices = new Uint8Array(n * 4),
      weights = new Float32Array(n * 4);
    const c = tint.isColor ? tint : new T.Color(tint);
    const weave = shape.userData.weave;
    if (tint === top) fabric.push([count, count + n]);
    for (let i = 0; i < n; i++) {
      indices[i * 4] = bone.userData.index;
      weights[i * 4] = 1;
      let dye = c;
      if (weave?.[i]) dye = shape === gamcha ? ivory : weave[i] === 1 ? gold : dark;
      else if (shape === lungi) {
        const row = Math.floor(i / 36);
        if (row === 1 || row === 30) dye = ivory;
        else if (i % 4 === 0 || row % 4 === 0) dye = dark;
      } else if (shape === border && i % 3 === 0) dye = dark;
      dye.toArray(rgb, i * 3);
      if (bone === head && (shape === face || shape.userData.lock)) {
        const localY = pos.getY(i) - head.position.y - 0.92;
        const follow = T.MathUtils.smoothstep(
          localY,
          shape === face ? -0.125 : -0.21,
          shape === face ? -0.061 : -0.035,
        );
        indices[i * 4 + 1] = torso.userData.index;
        weights[i * 4] = follow;
        weights[i * 4 + 1] = 1 - follow;
      }
      if (shape === skirt || shape === border || shape === lungi) {
        const drop = 0.92 - pos.getY(i);
        const left = T.MathUtils.smoothstep(pos.getX(i), -0.14, 0.14);
        const bend = T.MathUtils.smoothstep(drop, 0.34, 0.55);
        for (let side = 0; side < 2; side++) {
          const leg = legs[side], j = i * 4 + side * 2;
          const weight = side ? 1 - left : left;
          indices[j] = drop > 0 ? leg.userData.index : hips.userData.index;
          indices[j + 1] = leg.knee.userData.index;
          weights[j] = weight * (1 - bend);
          weights[j + 1] = weight * bend;
        }
      }
      if (shape === face) {
        const x = Math.abs(face.attributes.position.getX(i)),
          y = face.attributes.position.getY(i),
          z = face.attributes.position.getZ(i);
        // Vary the jaw and nose independently without moving the eye sockets.
        const lower = T.MathUtils.smoothstep(-y, 0.022, 0.092);
        const nose = Math.max(0, 1 - x / 0.02 - Math.abs(y + 0.035) / 0.026);
        pos.setX(i, pos.getX(i) * (1 + lower * ((variant % 4) - 1.5) * 0.068));
        if (z > 0.095) pos.setZ(i, pos.getZ(i) + nose * (child ? -0.006 : (variant % 5 - 2) * 0.0025));
        if (z > 0.057 && y < -0.046 && y > -0.12) {
          const open = T.MathUtils.smoothstep(-y, 0.066, 0.069) * T.MathUtils.smoothstep(z, 0.057, 0.097);
          const smile = Math.max(0, 1 - Math.abs(x - 0.021) / 0.02 - Math.abs(y + 0.065) / 0.02);
          const follow = weights[i * 4];
          indices[i * 4 + 2] = jaw.userData.index;
          indices[i * 4 + 3] = corners.userData.index;
          weights[i * 4 + 2] = follow * open * (1 - smile);
          weights[i * 4 + 3] = follow * smile;
          weights[i * 4] = follow * (1 - open) * (1 - smile);
        }
        if (z > 0.092 && x < 0.026 && Math.abs(y + 0.067) < 0.009 * (1 - (x * x) / 0.0008)) {
          rgb[i * 3] *= 0.83;
          rgb[i * 3 + 1] *= 0.42;
          rgb[i * 3 + 2] *= 0.56;
        } else if (z > 0.066 && Math.abs(y) < 0.012 && Math.abs(x - 0.031) < 0.023) {
          rgb[i * 3] *= 0.64;
          rgb[i * 3 + 1] *= 0.59;
          rgb[i * 3 + 2] *= 0.58;
        } else if (!female && !child && o.mus !== 0 && variant % 4 === 1 && z > 0.018 && y < -0.055 && y > -0.112) {
          const stubble = 1 - 0.55 * T.MathUtils.smoothstep(-y + x * 0.35, 0.069, 0.089);
          for (let k = 0; k < 3; k++) rgb[i * 3 + k] *= stubble;
        } else if (z > 0.065 && Math.abs(y + 0.031) < 0.019 && x > 0.026) {
          rgb[i * 3] *= 1.09;
          rgb[i * 3 + 1] *= 0.94;
        }
      }
    }
    if (shape === face) geo.computeVertexNormals();
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    geo.setAttribute('skinIndex', new T.BufferAttribute(indices, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
    // Keep clothing first in both meshes so wardrobe changes use the same vertex ranges.
    if (shape === face || shape === hand || shape === rightHand || bone === eyes || bone === brows ||
        (bone === head && shape === ball && w < .02)) target = close;
    target.push(geo);
    if (target === pieces) count += n;
  }
  const oval = (bone, color, ...args) => add(bone, ball, color, ...args);
  oval(hips, cloth, 0, 0, 0, 0.182, 0.101, 0.132);
  add(torso, shirt, top);
  add(torso, collar, dark);
  oval(torso, skin, 0, 0.594, 0, 0.063, 0.104, 0.064);
  if (female) {
    if (o.sit) {
      add(hips, lap, cloth);
      add(hips, lapTop, cloth);
    }
    if (!child) add(torso, pallu, cloth);
    else oval(torso, cloth, 0, 0.107, 0, 0.17, 0.025, 0.127);
  } else {
    oval(torso, dark, 0, 0.316, 0.13, 0.012, 0.21, 0.007);
    for (const y of [0.17, 0.25, 0.33, 0.41, 0.49])
      oval(torso, 0xe2d4bd, 0, y, 0.14, 0.006, 0.006, 0.003);
    if (o.towel || wrapped) add(torso, gamcha, variant % 2 ? 0xa72528 : 0x94221b);
  }
  add(head, face, skin);
  oval(head, skin, 0, -.014, .006, .081, .119, .097, 0, distant);
  add(head, styles[female ? 3 : elder ? 2 : variant % 2], hair);
  if (!female && !elder && variant % 3 === 1)
    oval(head, hair, -0.018, 0.089, 0.057, 0.078, 0.041, 0.061, 0.27);
  if (o.towel) oval(head, 0xb83616, 0, 0.033, 0.101, 0.004, 0.013, 0.003);
  if (female) {
    if (o.child) {
      for (const s of [-1, 1]) {
        oval(head, hair, s * 0.079, 0.004, -0.028, 0.042, 0.087, 0.067);
        for (let i = 0; i < 8; i++) {
          const r = 0.031 - i * 0.0019;
          oval(
            head,
            i === 6 ? 0xe9315b : hair,
            s * (0.109 + i * 0.004),
            -0.045 - i * 0.033,
            0.012 + i * 0.008,
            r,
            0.036,
            r,
            s * (i % 2 ? 0.48 : -0.48),
          );
        }
      }
    } else {
      if (elder || variant % 3 === 0) {
        oval(head, hair, 0, -0.022, -0.124, 0.085, 0.079, 0.068);
        oval(head, hair, 0, -0.036, -0.178, 0.061, 0.057, 0.047);
        for (let i = -3; i <= 3; i++)
          oval(head, ivory, i * 0.018, -0.059 - 0.021 * Math.cos(i * 0.55), -0.179, 0.011, 0.013, 0.012);
      } else if (variant % 3 === 1) {
        for (let i = 0; i < 11; i++) {
          const r = 0.047 - i * 0.0025;
          oval(head, i === 9 ? dark : hair, i % 2 ? 0.01 : -0.01, -0.04 - i * 0.041, -0.143,
            r, r * 1.32, r, i % 2 ? 0.48 : -0.48);
        }
      } else locks.forEach((strand, i) => add(head, strand, i % 3 === 1 ? 0x281913 : hair));
      oval(head, 0xa40b09, 0, 0.026, 0.103, 0.004, 0.005, 0.003);
      if (variant % 2) oval(head, trim, 0.014, -0.041, 0.111, 0.0026, 0.0026, 0.0026);
    }
  }
  const legs = [],
    arms = [],
    elbows = [];
  for (const s of [1, -1]) {
    const ex = s * 0.0308;
    oval(head, skin, ex, 0, 0.081, 0.016, 0.009, 0.008);
    oval(eyes, 0xe1d1bc, ex, 0, 0.082, 0.0147, 0.0064, 0.008);
    oval(eyes, 0x412617, ex, 0, 0.0897, 0.006, 0.0059, 0.0018);
    oval(eyes, 0x080507, ex, 0, 0.091, 0.003, 0.003, 0.001);
    oval(eyes, 0xffffff, ex - 0.0016, 0.002, 0.092, 0.0011, 0.0011, 0.0005);
    oval(eyes, hair, ex, 0.005, 0.0895, 0.013, 0.001, 0.0018);
    oval(brows, hair, s * 0.024, 0.018, 0.096, 0.012, female ? 0.002 : 0.003, 0.0026, s * 0.12);
    oval(brows, hair, s * 0.042, 0.017, 0.089, 0.011, 0.0025, 0.0036, -s * 0.25);
    if (!female && !child && o.mus !== 0)
      oval(head, hair, s * 0.012, -0.056, 0.106, 0.015, variant % 2 ? 0.0055 : 0.0037, 0.004, -s * 0.16);
    if (female) oval(head, trim, s * 0.078, -0.028, 0.003, 0.006, 0.011, 0.005);
    const leg = joint(hips, s * 0.093, 0, 0),
      knee = joint(leg, 0, -0.432, 0),
      foot = joint(knee, 0, -0.414, 0);
    leg.knee = knee;
    knee.foot = foot;
    legs.push(leg);
    add(leg, thigh, cloth);
    add(knee, shin, wrapped ? skin : cloth);
    oval(knee, cloth, 0, 0, 0, 0.069, 0.071, 0.08);
    oval(foot, wrapped || female ? skin : shoe, 0, -0.019, 0.059, 0.061, 0.051, 0.132);
    if (wrapped || female) oval(foot, shoe, 0, -0.005, 0.106, 0.063, 0.04, 0.031);
    oval(foot, 0x16120e, 0, -0.051, 0.06, 0.063, 0.023, 0.135);
    const arm = joint(torso, s * 0.189, 0.466, 0),
      elbow = joint(arm, 0, -0.29, 0),
      wrist = joint(elbow, 0, -0.255, 0);
    arms.push(arm);
    elbows.push(elbow);
    elbow.wrist = wrist;
    add(arm, sleeve, top);
    oval(arm, skin, 0, -0.211, 0, 0.051, 0.12, 0.054);
    add(elbow, forearm, skin);
    oval(elbow, skin, 0, 0, 0, 0.043, 0.045, 0.045);
    oval(wrist, skin, 0, -.077, .008, .037, .093, .049, 0, distant);
    add(wrist, s === 1 ? hand : rightHand, skin);
    if (female) oval(elbow, trim, 0, -0.227, 0, 0.038, 0.011, 0.04);
  }
  if (female && !o.sit) {
    add(hips, skirt, cloth);
    add(hips, border, trim);
  }
  if (wrapped) add(hips, lungi, cloth);
  const { near, far } = cached || {
    near: mergeGeometries(pieces.concat(close)),
    far: mergeGeometries(pieces.concat(distant)),
  };
  if (!cached) shared.set(o, { near, far });
  const body = new T.SkinnedMesh(near, material);
  // SkinnedMesh culls against its own bounds. Cover walking, seated and sleeping poses.
  body.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.44);
  g.add(body);
  g.updateMatrixWorld(true);
  body.bind(new T.Skeleton(bones));
  torso.scale.set(build, child ? 0.96 : 0.965 + (variant % 4) * 0.02, build);
  head.scale.set((child ? 1.18 : (female ? 0.94 : 1) + (variant % 5) * 0.024) / build,
    child ? 1.14 : 0.968 + (variant % 3) * 0.032, (child ? 1.15 : 1) / build);
  const faceState = {
    g, body, near, far, eyes, brows, jaw, corners, mood: 0, talking: false, sleeping: false,
    offset: (++nextFace * 1.618) % 4, period: 3.1 + (variant % 9) * 0.27,
  };
  const ref = new WeakRef(faceState);
  g.addEventListener('added', () => faces.add(ref));
  g.addEventListener('removed', () => faces.delete(ref));
  function dress(color) {
    const c = new T.Color(color);
    for (const geometry of [near, far]) {
      const attr = geometry.attributes.color;
      for (const [start, end] of fabric) for (let i = start; i < end; i++) c.toArray(attr.array, i * 3);
      attr.needsUpdate = true;
    }
  }
  const p = {
    g,
    hips,
    torso,
    head,
    legs,
    arm: arms[0],
    other: arms[1],
    el: elbows[0],
    otherElbow: elbows[1],
    faceState,
    elder,
    ph: faceState.offset,
    dress,
    sitting: !!o.sit,
    seat: o.seat ?? 0.46,
    phase: 0,
  };
  for (const s of [0, 1]) {
    arms[s].rotation.z = (s ? -1 : 1) * 0.14;
    elbows[s].rotation.x = o.sit ? -1.04 : o.cook ? -0.9 : -0.22;
  }
  if (o.sit) sit(p, 1, 0);
  return p;
}

export function sit(p, amount, time) {
  p.hips.position.y = 0.92 - (0.82 - p.seat) * amount;
  p.torso.rotation.x =
    amount * (0.085 + 0.018 * Math.sin(time * 1.6)) + 0.26 * Math.sin(Math.PI * amount);
  for (let i = 0; i < 2; i++) {
    const leg = p.legs[i];
    const reach = (i ? 0.36 : 0.46) * amount;
    leg.rotation.y = (i ? -0.085 : 0.085) * amount;
    plant(leg, p.hips.position.y - 0.074, reach, 0);
  }
}

function plant(leg, height, forward, lift) {
  const a = 0.432,
    b = 0.414;
  const angle = Math.acos(
    T.MathUtils.clamp((height * height + forward * forward - a * a - b * b) / (2 * a * b), -1, 1),
  );
  leg.rotation.x =
    -Math.atan2(forward, height) - Math.atan2(b * Math.sin(angle), a + b * Math.cos(angle));
  leg.knee.rotation.x = angle;
  leg.knee.foot.rotation.x = -leg.rotation.x - angle + lift * 1.7;
}

// Move a planted foot backwards at ground speed, lifting it on the return stroke.
export function stride(p, distance, speed) {
  const run = Math.min(1, Math.max(0, (speed - 1.6) / 3));
  const step = 0.58 + 0.36 * run;
  p.phase = (p.phase + distance / (2 * step)) % 1;
  const strength = Math.min(1, speed * 1.7),
    swing = Math.cos(p.phase * Math.PI * 2) * strength;
  const drop = (0.024 + 0.033 * run) * swing * swing;
  p.hips.position.y = 0.92 - drop;
  p.hips.position.z = 0;
  p.hips.rotation.y = -swing * 0.095;
  p.torso.rotation.y = swing * 0.2;
  p.torso.rotation.x = 0.04 * strength + run * 0.18;
  for (let i = 0; i < 2; i++) {
    const leg = p.legs[i],
      phase = (p.phase + i * 0.5) % 1,
      u = phase * 2;
    const forward = step * 0.5 * strength * (u < 1 ? 1 - 2 * u : -Math.cos((u - 1) * Math.PI));
    const lift = u < 1 ? 0 : (0.105 + 0.19 * run) * Math.sin((u - 1) * Math.PI) * strength;
    const height = 0.846 - drop - lift;
    leg.rotation.y = 0;
    plant(leg, height, forward, lift);
  }
  return swing * (0.34 + run * 0.38);
}
