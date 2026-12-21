import * as T from 'three';

export function addDetails({ sc, BL, HG, TG, HX, HZ, cy, M, mesh, ctex }) {
  const lime = M(0xe4d7b4),
    stone = M(0x726555),
    rust = M(0x953f24),
    clay = M(0xc16136),
    timber = M(0x50301e),
    plank = M(0x805035),
    iron = M(0x282a26),
    shade = M(0x141916),
    turquoise = M(0x247c78),
    brass = M(0xe3a331),
    signs = [-1, 1];
  // Reuse a unit box until the village batch folds the trim into its static meshes.
  const unit = new T.BoxGeometry();
  const facades = [];
  let target = sc;
  function box(w, h, d, mat, x, y, z, parent = target) {
    const o = mesh(unit, mat, x, y, z, parent);
    o.scale.set(w, h, d);
    return o;
  }
  function face(x, z, out, parent, side = false) {
    return (w, h, d, mat, u, y, offset) =>
      side
        ? box(d, h, w, mat, x + out * offset, y, z + u, parent)
        : box(w, h, d, mat, x + u, y, z + out * offset, parent);
  }
  function grille(B, x, y, w, h, trim, pane = true) {
    if (pane) B(w, h, 0.04, shade, x, y, 0.025);
    for (const s of signs) {
      B(0.08, h, 0.12, trim, x + (s * w) / 2, y, 0.06);
      B(w + 0.22, 0.09, 0.24, trim, x, y + s * (h / 2 + 0.04), 0.1);
      B(0.035, h, 0.035, iron, x + s * w * 0.26, y, 0.08);
    }
    B(0.055, h, 0.05, timber, x, y, 0.08);
    B(w, 0.04, 0.04, iron, x, y + h * 0.08, 0.09);
    B(w + 0.45, 0.09, 0.45, trim, x, y + h / 2 + 0.22, 0.2);
  }
  function entry(B, x, base, w, h, trim) {
    for (const s of signs) {
      B(0.12, h, 0.18, trim, x + s * (w / 2 + 0.05), base + h / 2, 0.07);
      B(w * 0.45, h - 0.06, 0.04, timber, x + s * w * 0.24, base + h / 2, 0.084);
      for (const t of [0.26, 0.74])
        B(w * 0.32, h * 0.37, 0.025, plank, x + s * w * 0.24, base + h * t, 0.11);
    }
    B(w + 0.38, 0.15, 0.25, trim, x, base + h + 0.07, 0.1);
    B(0.27, 0.05, 0.07, brass, x, base + h * 0.48, 0.13);
  }

  // Streaks under the coping and rain stains at the foot of the limewash.
  let seed = 173;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const plaster = ctex(512, 256, (g, w, h) => {
    const wash = g.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#a89e90');
    wash.addColorStop(0.12, '#f5f3ea');
    wash.addColorStop(0.65, '#fffdf7');
    wash.addColorStop(1, '#a7927b');
    g.fillStyle = wash;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3500; i++) {
      g.fillStyle = i % 2 ? '#ffffff13' : '#513f2f0c';
      g.fillRect(random() * w, random() * h, 1 + random() * 6, 1 + random() * 15);
    }
    g.fillStyle = '#57443112';
    for (let i = 0; i < 420; i++) {
      const top = i % 3 === 0;
      g.fillRect(random() * w, top ? 0 : h, random() * 5, random() ** 2 * (top ? 64 : -85));
    }
  });
  const tiles = ctex(512, 512, (g, w, h) => {
    g.fillStyle = '#55433b';
    g.fillRect(0, 0, w, h);
    const roll = g.createLinearGradient(0, 0, 16, 0);
    roll.addColorStop(0, '#948274');
    roll.addColorStop(0.25, '#fffdf8');
    roll.addColorStop(0.6, '#cab8ad');
    roll.addColorStop(1, '#78645c');
    for (let x = 0; x < w; x += 16) {
      g.save();
      g.translate(x, 0);
      for (let y = 0; y < h; y += 32) {
        g.globalAlpha = 0.8 + random() * 0.2;
        g.fillStyle = roll;
        g.fillRect(0, y + 1, 16, 30 + random());
        g.fillStyle = '#fff3da';
        g.fillRect(2, y + 30, 6, 1);
      }
      g.restore();
    }
  });
  tiles.anisotropy = 4;
  const tiled = M(0xffffff, { map: tiles, bumpMap: tiles, bumpScale: 0.035 });
  function instances(geo, mat, count) {
    const o = new T.InstancedMesh(geo, mat, count);
    o.userData.pickable = true;
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    sc.add(o);
    return o;
  }
  const walls = instances(unit, M(0xffffff, { map: plaster }), BL.length);
  // A separate UV triangle per hip keeps the tile courses straight at the apex.
  const e = 0.75 / Math.SQRT2,
    hip = new T.BufferGeometry();
  hip.setAttribute('position', new T.Float32BufferAttribute([0, 1, 0, -e, 0, e, e, 0, e], 3));
  hip.setAttribute('uv', new T.Float32BufferAttribute([0.5, 1, 0, 0, 1, 0], 2));
  hip.computeVertexNormals();
  const roofs = instances(
    hip,
    tiled,
    BL.reduce((n, b) => n + (b[7] === 1 ? 4 : 0), 0),
  );
  const part = new T.Object3D(),
    tint = new T.Color();
  let roof = 0;
  BL.forEach(([x, z, w, d, h, wc, rc, type], i) => {
    part.position.set(x, h / 2, z);
    part.rotation.y = 0;
    part.scale.set(w, h, d);
    part.updateMatrix();
    walls.setMatrixAt(i, part.matrix);
    walls.setColorAt(i, tint.setHex(wc));
    if (type === 1) {
      part.position.y = h;
      for (let j = 0; j < 4; j++) {
        part.rotation.y = (j * Math.PI) / 2;
        part.scale.set(j % 2 ? d : w, h / 2, j % 2 ? w : d);
        part.updateMatrix();
        roofs.setMatrixAt(roof, part.matrix);
        roofs.setColorAt(roof++, tint.setHex(rc));
      }
    }
    facades.push({x, z, build: group => decorate(group,x,z,w,d,h,type,i)});
  });
  function decorate(group,x,z,w,d,h,type,i) {
    target = group;
    const f = z > 9.5 ? -1 : 1,
      front = face(x, z + (f * d) / 2, f);
    const trim = type === 2 ? rust : [lime, plank, turquoise, stone][i % 4];
    box(w + 0.08, 0.3, d + 0.08, stone, x, 0.15, z);
    box(w + 0.12, 0.07, d + 0.12, trim, x, 0.34, z);
    box(w + 0.18, 0.12, d + 0.18, trim, x, h - 0.09, z);
    entry(front, 0, 0, 1, 1.8, trim);
    front(1.4, 0.12, 0.44, stone, 0, 0.06, 0.21);
    for (const s of signs) {
      grille(front, s * w * 0.3, h * 0.55, 0.9, 0.9, trim, false);
      const side = face(x + (s * w) / 2, z, s, group, true);
      if (d > 6) {
        for (const t of signs) grille(side, t * d * 0.25, h * 0.54, 1.1, 1, trim);
      } else grille(side, 0, h * 0.54, 1, 0.9, trim);
      for (const t of signs)
        box(0.2, h - 0.45, 0.2, trim, x + s * (w / 2 - 0.06), h / 2 + 0.13, z + t * (d / 2 - 0.06));
    }
    grille(face(x, z - (f * d) / 2, -f), 0, h * 0.54, 1.2, 0.95, trim);
    if (type === 1) {
      box(w * 2 * e, 0.13, d * 2 * e, timber, x, h - 0.065, z);
    } else if (type === 2) {
      for (let k = 0; k < 5; k++) {
        const scale = 0.7 * (1 - k * 0.14);
        box(w * scale + 0.18, 0.09, d * scale + 0.18, rust, x, h + 0.46 + k * 0.5, z);
      }
      cy(0.15, 0.43, 0.2, brass, x, h + 3.27, z, group, 12);
      cy(0.02, 0.11, 0.46, brass, x, h + 3.6, z, group);
      for (const s of signs) front(0.9, 0.12, 0.28, clay, s * 0.31, 2.16, 0.14).rotation.z = -s * 0.49;
    } else {
      for (const s of signs) {
        box(w + 0.24, 0.08, 0.25, trim, x, h + 0.73, z + (s * d) / 2);
        box(0.25, 0.08, d - 0.25, trim, x + (s * w) / 2, h + 0.73, z);
      }
      box(w * 0.3 + 0.26, 0.11, d * 0.3 + 0.26, stone, x - w * 0.3, h + 1.25, z - f * d * 0.25);
      if (type === 3) {
        for (let k = 0; k < 6; k++) {
          const u = -w / 2 + 0.3 + (k * (w - 0.6)) / 5;
          front(0.56, 0.36, 0.56, rust, u, 0.18, 0.9);
          front(0.54, 0.16, 0.54, lime, u, h * 0.75 - 0.11, 0.9);
        }
        front(w + 0.5, 0.09, 1.5, lime, 0, h * 0.78 + 0.18, 0.6);
      } else if (i % 2 === 0) {
        const tx = x + w * 0.27,
          tz = z - f * d * 0.22;
        cy(0.62, 0.62, 1.15, iron, tx, h + 0.775, tz, group, 12);
        for (const dy of [0.35, 0.82, 1.27]) cy(0.65, 0.65, 0.06, stone, tx, h + dy, tz, group, 12);
        cy(0.3, 0.5, 0.14, iron, tx, h + 1.42, tz, group, 12);
      }
    }
    target = sc;
  }

  // Sankarsan: Mangalore tiles, raised ridge, exposed bargeboards and panelled counter.
  const shopTile = M(0xb04e29, { map: tiles, bumpMap: tiles, bumpScale: 0.035 });
  const slope = new T.PlaneGeometry(5.8, 4.3);
  for (const s of signs) {
    const top = mesh(slope, shopTile, s * 1.985, 4.037, 0.2);
    top.rotation.set(0.38 - Math.PI / 2, (s * Math.PI) / 2, 0, 'YXZ');
    top.castShadow = false;
    for (const z of [-2.69, 3.09]) {
      box(4.34, 0.21, 0.12, timber, s * 1.95, 3.94, z).rotation.z = -s * 0.38;
      box(4.34, 0.075, 0.15, clay, s * 1.99, 4.045, z).rotation.z = -s * 0.38;
    }
    box(0.14, 0.21, 5.8, rust, s * 3.94, 3.15, 0.2);
    box(0.14, 0.13, 5.7, timber, s * 2.65, 3.48, 0.2);
    box(0.12, 0.95, 0.11, timber, s * 2.36, 3.85, 2.29);
    box(4.82, 0.08, 0.12, timber, 0, 3.85 + s * 0.49, 2.29);
    box(0.34, 0.32, 0.34, stone, s * 3.45, 0.46, 2.1);
    grille(face(s * 3.625, 0, s, sc, true), 0, 1.92, 1.3, 0.95, plank);
  }
  cy(0.13, 0.13, 5.98, clay, 0, 4.78, 0.2, sc, 12).rotation.x = Math.PI / 2;
  const gable = new T.Shape();
  gable.moveTo(-3.55, 3.48);
  gable.lineTo(0, 4.72);
  gable.lineTo(3.55, 3.48);
  mesh(new T.ShapeGeometry(gable), timber, 0, 0, -2.21).rotation.y = Math.PI;
  box(1.14, 0.48, 0.05, shade, 0, 3.93, -2.23);
  for (let i = 0; i < 4; i++) box(1.2, 0.05, 0.1, plank, 0, 3.76 + i * 0.12, -2.27);
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.69;
    box(0.62, 0.76, 0.04, plank, x, 0.81, 1.92);
    box(0.52, 0.62, 0.04, timber, x, 0.81, 1.95);
  }

  // Paddy straw laid in overlapping bundles, tied down to the bamboo frame.
  const straw = ctex(512, 256, (g, w, h) => {
    g.fillStyle = '#96703d';
    g.fillRect(0, 0, w, h);
    for (let y = h - 45; y >= -45; y -= 42) {
      for (let j = 0; j < 1200; j++) {
        const x = random() * w;
        g.strokeStyle = j % 3 ? '#e9c77588' : '#53361d9c';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + random() * 6 - 3, y + 43 + random() * 19);
        g.stroke();
      }
    }
  });
  const thatch = M(0xffffff, { map: straw }),
    sheet = new T.PlaneGeometry(6.8, 2.9);
  const ridge = HZ - 0.1;
  for (const s of signs) {
    const roof = mesh(sheet, thatch, HX, 3.357, ridge + s * 1.255);
    roof.rotation.set(0.48 - Math.PI / 2, s < 0 ? Math.PI : 0, 0, 'YXZ');
    roof.castShadow = false;
    box(6.8, 0.15, 0.17, timber, HX, 2.52, ridge + s * 2.43);
    for (let i = 0; i < 34; i++) {
      const length = 0.25 + random() * 0.14;
      box(
        0.2,
        length,
        0.28,
        i % 3 ? plank : timber,
        HX - 3.3 + i * 0.2,
        2.74 - length / 2,
        ridge + s * 2.5,
      );
    }
    for (let i = -3; i <= 3; i++)
      box(0.045, 0.05, 2.93, plank, HX + i, 3.38, ridge + s * 1.27).rotation.x = s * 0.48;
    const wall = new T.Shape();
    wall.moveTo(s * 1.8, 2.72);
    wall.lineTo(s * 1.8, 2.86);
    wall.lineTo(0, 3.76);
    wall.lineTo(-s * 1.2, 3.16);
    wall.lineTo(-s * 1.2, 2.72);
    mesh(new T.ShapeGeometry(wall), plank, HX + s * 2.79, 0, ridge).rotation.y = (s * Math.PI) / 2;
    const side = face(HX + s * 2.8, HZ - 0.4, s, sc, true);
    grille(side, 0, 1.65, 0.85, 0.75, timber);
    // White rice-paste jhoti border on the red earth dado.
    side(3, 0.64, 0.04, rust, 0, 0.66, 0.01);
    for (const y of [0.49, 0.86]) side(3, 0.035, 0.02, lime, 0, y, 0.04);
    for (let i = -4; i <= 4; i++) {
      side(0.17, 0.17, 0.02, lime, i * 0.32, 0.68, 0.04).rotation.x = Math.PI / 4;
      side(0.08, 0.08, 0.02, rust, i * 0.32, 0.68, 0.055).rotation.x = Math.PI / 4;
    }
  }
  box(5.6, 0.43, 0.13, plank, HX, 2.95, HZ + 1.03);
  box(6.4, 0.16, 0.16, timber, HX, 2.49, HZ + 2.58);
  entry(face(HX, HZ + 1.1, 1), -0.3, 0.35, 1, 1.8, lime);

  // Susama Niwas: veranda joinery, stair nosings, rainwater pipe and gate piers.
  grille(face(0, 2.34, 1, HG), 4.33, 4.92, 1, .9, turquoise, false);
  grille(face(0, 2.2, 1, HG), 8.5, 1.85, 1, .8, lime);
  for (const s of signs) {
    grille(face(s * 7.4, 0, s, HG, true), -6.5, 1.9, 1.2, 1, turquoise);
    grille(face(0, -9.4, -1, HG), s * 3.6, 1.9, 1.2, 1, turquoise);
    for (const t of signs) box(0.1, 1.19, 0.13, timber, s * 3.6 + t * 0.67, 1.95, 2.46, HG);
    box(1.64, 0.08, 0.29, lime, s * 3.6, 1.31, 2.52, HG);
    for (const y of [0.76, 3.31]) box(0.69, 0.23, 0.69, lime, s * 1.75, y, 3.5, HG);
    for (const x of [1.62, 7.25]) {
      box(0.34, 1.16, 0.36, turquoise, s * x, 0.58, 6.4, HG);
      box(0.45, 0.1, 0.47, lime, s * x, 1.19, 6.4, HG);
    }
  }
  for (let i = 0; i < 4; i++) box(2.82, 0.04, 0.09, lime, 0, 0.47 - i * 0.12, 4.68 + i * 0.4, HG);
  for (const y of [3.77, 4.1, 4.48]) cy(0.52, 0.52, 0.05, stone, 4.6, y, -2, HG, 16);
  cy(0.24, 0.35, 0.1, stone, 4.6, 4.6, -2, HG, 16);
  cy(.055, .055, 3.45, lime, -7.49, 1.73, 2.35, HG);

  // Rapeya Shiv Mandir: stepped pidha porch, corner shrines and lotus reliefs.
  for (let k = 0; k < 4; k++) {
    const w = 4.13 - 0.65 * k,
      d = 2.65 - 0.43 * k,
      y = 3.2 + k * 0.21;
    box(w, 0.16, d, lime, 0, y, 3.15, TG);
    box(w + 0.11, 0.055, d + 0.11, k % 2 ? rust : brass, 0, y + 0.1, 3.15, TG);
  }
  cy(0.12, 0.46, 0.32, brass, 0, 4.12, 3.15, TG, 12);
  const petal = new T.SphereGeometry(1, 8, 5);
  for (const s of signs) {
    for (const t of signs) {
      const x = s * 1.5,
        z = t * 1.5;
      box(0.66, 2.4, 0.66, lime, x, 4.9, z, TG);
      for (let k = 0; k < 5; k++) box(0.73, 0.09, 0.73, k % 2 ? brass : clay, x, 4.12 + k * 0.48, z, TG);
    }
    for (const y of [1.24, 2.53]) cy(0.23, 0.23, 0.13, brass, s * 2.3, y, 4.7, TG, 12);
    box(0.49, 0.12, 0.49, lime, s * 2.3, 2.64, 4.7, TG);
    const x = s * 1.45;
    for (const t of signs) {
      box(0.05, 1.89, 0.06, brass, x + t * 0.61, 1.6, 4.58, TG);
      box(1.25, 0.05, 0.06, brass, x, 1.6 + t * 0.94, 4.58, TG);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const p = mesh(
        petal,
        i % 2 ? lime : brass,
        x + 0.32 * Math.sin(a),
        1.6 + 0.32 * Math.cos(a),
        4.59,
        TG,
      );
      p.scale.set(0.085, 0.2, 0.06);
      p.rotation.z = -a;
    }
    cy(0.16, 0.16, 0.09, clay, x, 1.6, 4.62, TG, 16).rotation.x = Math.PI / 2;
  }
  cy(0.018, 0.018, 0.26, timber, 0, 2.57, 4.79, TG);
  cy(0.065, 0.15, 0.18, brass, 0, 2.37, 4.79, TG, 12);
  cy(0.045, 0.045, 0.08, brass, 0, 2.25, 4.79, TG);
  return facades;
}
