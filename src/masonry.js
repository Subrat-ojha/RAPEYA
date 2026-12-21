import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHedge, createSurfaceCover, createWallPlant } from 'weedsjs';
import { roseArch } from '../vendor/weedsjs/lab/arch.js';

const west = [-1, 0, 0];
const maturity = { spring: 0.48, summer: 0.58, autumn: 0.84, winter: 0.98 };

export default function masonry({ BL, scene, contacts, mobile, addField }) {
  const plants = [], colonies = [];
  const distance = mobile ? 14 : 24;
  const common = { quality: mobile ? 0 : 1, contacts, distance };
  function wall(species, x, z, options, y = 0) {
    const plant = createWallPlant({ ...common, species, ...options });
    addField(plant, x, z, distance + 6);
    plant.group.position.y = y;
    plants.push(plant);
  }

  function moss(geometry, x, z, yaw, seed) {
    const cover = createSurfaceCover({
      geometry, seed, species: 'mix', coverage: 0.56, scale: 1.3,
      spacing: mobile ? 0.095 : 0.062, maxTufts: mobile ? 0 : 320,
      near: 2.1, far: 5.5, distance: mobile ? 10 : 16,
      habitatAt(x, y, z, normal) {
        const dry = T.MathUtils.smoothstep(y, 0.12, 0.9);
        return {
          density: y < 0 || normal.y < -0.4 ? 0 : 1 - 0.72 * dry,
          moisture: 0.86 - 0.55 * dry,
          shade: 0.8 - 0.4 * Math.max(0, normal.y) - 0.2 * dry,
        };
      },
    });
    cover.group.rotation.y = yaw;
    colonies.push(addField(cover, x, z, 21));
  }

  // The instanced facades have a stone plinth, a projecting sill and a hood above each grille.
  for (const [i, species, side] of [[0, 'ivy', -1], [7, 'bostonIvy', 1], [9, 'houseVine', -1], [10, 'virginiaCreeper', 1]]) {
    const [x, z, w, d, h] = BL[i];
    // The two homes with front window boxes carry their vines on the east wall.
    const east = i === 7 || i === 9;
    const f = z > 9.5 ? -1 : 1;
    const ox = east ? x + w / 2 : x, oz = east ? z : z + f * d / 2;
    const pane = east ? 0.25 * d : 0.3 * w, sill = (east ? 0.54 : 0.55) * h;
    const stem = side * (pane - 1.04), top = h - 0.33;
    wall(species, ox, oz, {
      seed: 517 + i, normal: east ? [1, 0, 0] : [0, 0, f], spread: 0.53, density: 0.94,
      path: [[stem + side * 0.18, 0.34], [stem, 1.1], [stem, top], [side * (pane + 0.47), top - 0.025]],
      clearanceAt(u, y) {
        return Math.min(
          east ? Infinity : Math.max(Math.abs(u) - 0.74, y - 2),
          Math.max(Math.abs(Math.abs(u) - pane) - (east ? 0.82 : 0.72), Math.abs(y - sill) - 0.75),
          (east ? d : w) / 2 - 0.18 - Math.abs(u), h - 0.17 - y,
        );
      },
    });
    if (i === 0 || i === 7) {
      const base = mergeGeometries([
        new T.PlaneGeometry(1.92, 0.3, 6).translate(0, 0.15, 0.04),
        new T.PlaneGeometry(1.92, 0.6, 6).translate(0, 0.675, 0),
      ]);
      if (east) moss(base, ox, oz - side * pane, Math.PI / 2, 712 + i);
      else moss(base, ox + f * side * pane, oz, f < 0 ? Math.PI : 0, 712 + i);
    }
  }

  // Outer posts of the thatched veranda, away from its doorway, calendar and clock.
  for (const sign of [-1, 1]) {
    wall(sign < 0 ? 'clematis' : 'honeysuckle', -20 + sign * 3, 4.1, {
      support: { type: 'pole', radius: 0.097 }, seed: 873 + sign,
      path: [[0, 0], [sign * 1.81, 2.02]], spread: 0.28,
    }, 0.345);
  }

  // Shiv Mandir faces west: in the garden lab's frame +X runs along world +Z.
  const gateX = 39.3, gateZ = 29;
  const gate = new T.Group();
  gate.position.set(gateX, 0, gateZ);
  gate.rotation.y = -Math.PI / 2;
  roseArch(gate, []);
  scene.add(gate);
  function hedge(layout) {
    const field = createHedge({ ...common, species: 'boxHedge', seed: 713, ...layout });
    field.group.rotation.y = gate.rotation.y;
    plants.push(addField(field, gateX, gateZ, distance + 4));
  }
  hedge({
    path: [[-2.38, -0.39], [2.38, -0.39]], width: 0.54, height: 0.68,
    gaps: [{ segment: 0, from: 1.37, to: 3.39 }],
  });
  const patches = [];
  for (const sign of [-1, 1]) {
    hedge({ shape: 'ball', center: [sign * 2.68, -0.39], width: 0.69, height: 0.91 });
    const path = [[sign * 0.936, 0], [sign * 0.936, 1.48]];
    for (let j = 1; j <= 10; j++) {
      const a = j * Math.PI / 18;
      path.push([sign * 0.936 * Math.cos(a), 1.48 + 0.936 * Math.sin(a)]);
    }
    wall('climbingRose', gateX - 0.006, gateZ, {
      path, normal: west, seed: sign < 0 ? 713 : 727, bloom: 'pink',
      clearanceAt: (u, y) => Math.hypot(u, Math.max(0, y - 1.48)) - 0.84,
    });
    wall(sign < 0 ? 'wallFern' : 'stonecrop', 41.694, gateZ + sign * 2.13, {
      normal: west, seed: 794 + sign, variant: sign + 1, distance: 10,
    }, 0.25);
    // Sample only the timber feet and exposed stone risers, leaving the approach worn bare.
    patches.push(
      new T.PlaneGeometry(0.166, 0.44).translate(sign * 0.923, 0.22, 0),
      new T.PlaneGeometry(2.12, 0.25, 8).translate(sign * 2.18, 0.125, -2),
      new T.PlaneGeometry(2.12, 0.4, 8).rotateX(-Math.PI / 2).translate(sign * 2.18, 0.25, -2.2),
      new T.PlaneGeometry(2.12, 0.25, 8).translate(sign * 2.18, 0.375, -2.4),
    );
  }
  moss(mergeGeometries(patches), gateX, gateZ, gate.rotation.y, 493);

  // A shallow stone runnel drains the north corner towards the pond. Use its actual triangles.
  const channel = new T.Shape();
  channel.moveTo(-0.19, 0);
  for (const [u, y] of [[-0.19, 0.1], [-0.12, 0.1], [-0.1, 0.025], [0.1, 0.025], [0.12, 0.1], [0.19, 0.1], [0.19, 0]])
    channel.lineTo(u, y);
  const drain = new T.ExtrudeGeometry(channel, { depth: 2.4, bevelEnabled: false }).translate(-3.44, 0, -2);
  const stones = [drain];
  for (const [u, z, size] of [[-3.74, 0.31, 0.22], [-3.1, 0.48, 0.25], [-3.13, 0.12, 0.16]]) {
    stones.push(new T.DodecahedronGeometry(size).rotateY(u * 8).scale(0.86, 0.65, 1.07).translate(u, 0.05, z));
  }
  const runoff = new T.Mesh(mergeGeometries(stones), new T.MeshStandardMaterial({ color: 0x817669, roughness: 0.96 }));
  runoff.receiveShadow = true;
  gate.add(runoff);
  moss(runoff.geometry, gateX, gateZ, gate.rotation.y, 603);

  let lastSeason;
  return {
    update(t, dt, { season }) {
      if (season !== lastSeason) {
        lastSeason = season;
        const conditions = { season, maturity: maturity[season] };
        for (const plant of plants) plant.setConditions(conditions);
      }
      for (const cover of colonies) {
        if (cover.group.visible && (cover.stats.lod === 'near' || cover.stats.lod === 'mid')) cover.advance(dt * 0.1);
      }
    },
  };
}
