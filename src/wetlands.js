import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTallGrass, createWildPlant, random, wildPlantProfiles } from 'weedsjs';
import { bankDistance, waterLevel } from './pond.js';

const { smoothstep } = T.MathUtils;
const turn = 2 * Math.PI;
const stemHeight = 0.56;

// Nelumbo nucifera: unbroken, centre-stemmed leaf bowls and a raised pink flower,
// unlike the notched floating Nymphaea pads. Only the flower opens and closes.
function lotusModel() {
  const body = [], flower = [], color = new T.Color();
  function paint(geometry, tint) {
    const count = geometry.attributes.position.count;
    const rgb = new Float32Array(count * 3);
    color.setHex(tint);
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
    geometry.setAttribute('color', new T.BufferAttribute(rgb, 3));
    return geometry;
  }
  function stem(x, height, z) {
    const g = new T.CylinderGeometry(0.007, 0.01, height, 5, 1, true);
    body.push(paint(g.translate(x, height / 2, z), 0x668136));
  }
  stem(0, stemHeight, 0);
  for (let i = 0; i < 3; i++) {
    const angle = i * turn / 3, x = Math.cos(angle) * 0.24, z = Math.sin(angle) * 0.24;
    const height = 0.09 + i * 0.086;
    stem(x, height, z);
    const leaf = paint(new T.CircleGeometry(0.18 + 0.025 * i, 32).rotateX(-Math.PI / 2), 0x397955);
    const { position, color: veins } = leaf.attributes;
    for (let j = 1; j < position.count; j++) {
      const a = (j - 1) * turn / 32;
      position.setY(j, 0.052 + Math.sin(3 * a + angle) * 0.018 + Math.cos(a) * 0.04);
      color.setHex(j % 2 ? 0x76a65d : 0x52894c).toArray(veins.array, 3 * j);
    }
    leaf.computeVertexNormals();
    body.push(leaf.translate(x, height, z));
  }
  flower.push(paint(new T.CylinderGeometry(0.034, 0.014, 0.048, 12).translate(0, 0.024, 0), 0xffbb20));
  for (let i = 0; i < 18; i++) {
    const inner = i >= 10;
    const petal = paint(new T.PlaneGeometry(1, 1, 2, 5), 0xffdfd7);
    const { position, color: blush } = petal.attributes;
    for (let j = 0; j < position.count; j++) {
      const u = position.getX(j) * 2, v = position.getY(j) + 0.5;
      const width = 0.043 * Math.sin(Math.PI * v) ** 0.65 + 0.003;
      position.setXYZ(j, u * width, v * (inner ? 0.139 : 0.087) + u * u * 0.011,
        0.012 + v * (inner ? 0.069 : 0.127) + Math.sin(Math.PI * v) * 0.023);
      color.setRGB(1, 0.75 - 0.7 * v, 0.72 - 0.42 * v).toArray(blush.array, 3 * j);
    }
    petal.computeVertexNormals();
    flower.push(petal.rotateY(i * turn / (inner ? 8 : 10) + (inner ? 0.27 : 0)));
  }
  return [mergeGeometries(body), mergeGeometries(flower)];
}

function lotusStand(scene, camera, wind, roots, distance) {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const [bodies, flowers] = lotusModel().map((geometry) => {
    const mesh = new T.InstancedMesh(geometry, material, roots.length);
    mesh.name = 'Sacred lotus · Nelumbo nucifera';
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false; // The visible instances are packed afresh by distance below.
    scene.add(mesh);
    return mesh;
  });
  const pose = new T.Object3D(), head = new T.Matrix4();
  return (time, level, bloom) => {
    let count = 0;
    for (const root of roots) {
      const { x, z, yaw, scale, vigor } = root;
      if ((x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 + camera.position.y ** 2 > distance ** 2) continue;
      pose.position.set(x, level, z);
      const bend = 0.024 + 0.017 * Math.sin(time * 1.35 + yaw);
      pose.rotation.set(wind.z * bend, yaw, -wind.x * bend, 'XZY');
      pose.scale.setScalar(scale);
      pose.updateMatrix();
      bodies.setMatrixAt(count, pose.matrix);
      const open = smoothstep(bloom + (vigor - 0.5) * 0.47, 0, 0.91);
      const width = 0.21 + 0.79 * open;
      head.makeScale(width, 1.12 - 0.12 * open, width).setPosition(0, stemHeight, 0);
      flowers.setMatrixAt(count++, head.premultiply(pose.matrix));
    }
    bodies.count = flowers.count = count;
    bodies.visible = flowers.visible = count > 0;
    if (count) bodies.instanceMatrix.needsUpdate = flowers.instanceMatrix.needsUpdate = true;
  };
}

// Keep the entire casting arc clear, including the two seated anglers and the player's float.
const fishing = (x, z) => x > 8.2 && x < 18.3 && z > 8.5 && z < 20;

export default function wetlands({ scene, camera, wind, ponds, mobile, groundAt, nearRoad, canWalk, contacts, addField }) {
  const rng = random(288);
  const stands = new Map(), lotuses = [], areas = [];
  const distance = mobile ? 9 : 14;
  let radius = 0;
  function plant(species, x, y, z) {
    const root = { x, y, z, scale: 0.8 + 0.34 * rng(), vigor: rng(), yaw: rng() * turn };
    if (species === 'lotus') {
      lotuses.push(root);
      return;
    }
    // WeedsJS uses two common-reed variants and a cattail in the same draw family.
    if (species === 'reeds') root.variant = Math.floor(3 * rng());
    if (!stands.has(species)) stands.set(species, []);
    stands.get(species).push(root);
  }

  for (const bank of ponds) {
    let left = Infinity, right = -Infinity, near = Infinity, far = -Infinity;
    for (const [x, z] of bank) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      near = Math.min(near, z);
      far = Math.max(far, z);
      radius = Math.max(radius, Math.hypot(x, z));
    }
    const margin = distance + 2;
    areas.push(new T.Box3(new T.Vector3(left - margin, -margin, near - margin),
      new T.Vector3(right + margin, margin, far + margin)));
    const village = bankDistance(bank, 21, 14.5) < 0;
    if (village) {
      plant('lotus', 20.8, 0, 14.58);
      plant('lotus', 22.35, 0, 14.43);
      plant('whiteWaterLily', 19.72, 0, 14.36);
      plant('yellowPondLily', 21.5, 0, 15.27);
    }
    // One jittered lattice lets the bigger rhizomes reserve a whole cell before
    // smaller, drifting species fill it. Nothing is sown across the deep centre.
    const step = (village ? 0.87 : 1.35) * (mobile ? 1.24 : 1);
    for (let u = left - 2; u < right + 2; u += step) {
      for (let v = near - 2; v < far + 2; v += step) {
        const x = u + step * (0.35 + rng() * 0.3), z = v + step * (0.35 + rng() * 0.3);
        const edge = bankDistance(bank, x, z);
        if (edge < -2.85 || edge > 1.95 || fishing(x, z)) continue;
        const patch = Math.sin(1.25 * x + Math.cos(z)) + Math.cos(1.38 * z);
        if (edge > 0.33) {
          if (nearRoad(x, z, 2.1) || !canWalk(x, z)) continue;
          const y = groundAt(x, z);
          if (edge > 1) {
            // Monsoon runoff collects in low pockets behind the bund.
            if (patch > 0.32 && y < waterLevel(1)) plant('rush', x, y, z);
          } else {
            plant(patch < -0.4 ? 'sedge' : patch > 0.57 ? 'marshMarigold' : 'yellowIris', x, y, z);
          }
          continue;
        }
        if (edge > -0.33) continue; // earthen rim
        const depth = -edge * 0.46;
        if (depth < 0.31) {
          plant(patch < -0.48 ? 'floweringRush' : patch > 0.61 ? 'arrowhead' : 'reeds',
            x, waterLevel() - depth, z);
          continue;
        }
        if (village && x > 19 && x < 23.1 && z < 16) continue;
        const flow = 0.3 * smoothstep(Math.sin(0.48 * x) + Math.cos(0.64 * z), 0.55, 1.6);
        if (flow >= 0.23 || rng() < flow * 3) continue;
        if (depth > 0.46 && rng() < 0.68) {
          plant(patch > 1.3 ? 'lotus' : patch < -0.15 ? 'whiteWaterLily' : 'yellowPondLily', x, 0, z);
        } else if (depth < 1.04) {
          const species = depth < 0.54 ? (flow < 0.035 ? 'duckweed' : 'frogbit') :
            patch < 0 ? 'pondweed' : 'waterCrowfoot';
          const count = species === 'duckweed' ? 6 : 3;
          for (let j = 0; j < count; j++) {
            const a = j * turn / count;
            plant(species, x + 0.18 * Math.cos(a), 0, z + 0.18 * Math.sin(a));
          }
        }
      }
    }
  }

  // Fixed roots across all ponds share one streamed field per species, not one shader per pond.
  const fields = [];
  for (const [species, roots] of stands) {
    const options = { species, roots, contacts, quality: 0, distance, seed: 288 };
    const field = species === 'reeds' ? createTallGrass(options) : createWildPlant(options);
    addField(field, 0, 0, radius + distance + 2);
    fields.push({ species, floating: wildPlantProfiles[species]?.floating, field });
  }
  const updateLotus = lotusStand(scene, camera, wind, lotuses, distance);
  const nearby = (area) => area.containsPoint(camera.position);
  const conditions = {};
  return {
    update(t, dt, sim) {
      const level = waterLevel(sim.wet);
      const bloom = smoothstep(sim.hour, 5.1, 8.3) * (1 - smoothstep(sim.hour, 14, 18.5)) *
        (1 - 0.47 * sim.rain) * (sim.season === 'winter' ? 0.16 : 1);
      updateLotus(t, level, bloom);
      if (!areas.some(nearby)) {
        for (const { field } of fields) field.group.visible = false;
        return;
      }
      const runoff = smoothstep(sim.wind * sim.rain, 0.55, 1.48);
      conditions.season = sim.season;
      conditions.wetness = sim.wet;
      conditions.maturity = 0.13 + 0.43 * bloom + (sim.season === 'autumn' ? 0.2 : 0);
      conditions.drought = 0;
      for (const { species, floating, field } of fields) {
        if (floating) field.group.position.y = level + 0.003;
        field.setConditions(conditions);
        if (species === 'rush') field.setGrowth(smoothstep(sim.wet, 0.13, 0.88));
        else if (species === 'frogbit' || species === 'duckweed') field.setGrowth(1 - runoff);
      }
    },
  };
}
