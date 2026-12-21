import * as T from 'three/webgpu';
import { createBiome, createCrop, createHedge, createWildPlant, random } from 'weedsjs';
import { plantCatalog } from 'weedsjs/geometry';
import { load, save } from './save.js';

const nameOf = (species) => species === 'fig' ? 'fig' : plantCatalog[species].label.toLowerCase();
const distance2 = (p, q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2;

// Batch the slats, vine supports and tulsi organs separately from the living fields.
function instances(parent, geometry, parts, material) {
  const mesh = new T.InstancedMesh(geometry, material, parts.length);
  const part = new T.Object3D(), tint = new T.Color();
  parts.forEach(([x, y, z, w, h, d, color, yaw = 0, tilt = 0], i) => {
    part.position.set(x, y, z);
    part.rotation.set(tilt, yaw, 0, 'YXZ');
    part.scale.set(w, h, d);
    part.updateMatrix();
    mesh.setMatrixAt(i, part.matrix);
    mesh.setColorAt(i, tint.setHex(color));
  });
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function tulsi(scene, boxes, material) {
  const x = 15.48, z = -11.46;
  for (const [y, width, height, color] of [
    [0.055, 0.62, 0.11, 0xaa4628], [0.14, 0.51, 0.06, 0xffdfb0], [0.34, 0.38, 0.34, 0xc95c31],
    [0.54, 0.49, 0.06, 0xffdfb0], [0.61, 0.55, 0.08, 0xc95c31], [0.65, 0.46, 0.015, 0x472f1d],
  ]) boxes.push([x, y, z, width, height, width, color]);

  // Opposite leaf pairs turn a quarter turn at each node below the purple flower spikes.
  const plant = new T.Group(), stems = [], leaves = [], rng = random(412);
  plant.name = 'Tulsi · Ocimum tenuiflorum';
  plant.position.set(x, 0.65, z);
  const leaf = new T.PlaneGeometry(1, 1, 2, 10).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const v = leaf.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i), t = v.getZ(i), arch = Math.sin(t * Math.PI);
    v.setXYZ(i, u * arch * (i % 6 < 3 ? 0.92 : 1.07), arch * (0.19 - Math.abs(u) * 0.2) - t * t * 0.15, t);
  }
  leaf.computeVertexNormals();
  for (let i = 0; i < 9; i++) {
    const yaw = i * 2.4, tilt = i ? 0.22 + rng() * 0.31 : 0, height = 0.68 - tilt * 0.49 + rng() * 0.08;
    const sx = Math.sin(yaw) * Math.sin(tilt), sz = Math.cos(yaw) * Math.sin(tilt), sy = Math.cos(tilt);
    stems.push([sx * height / 2, sy * height / 2, sz * height / 2, 0.005, height, 0.005, 0x79513b, yaw, tilt]);
    for (let j = 0; j < 8; j++) {
      const t = height * (0.23 + 0.084 * j), size = 0.108 - j * 0.006;
      for (const side of [0, Math.PI]) leaves.push([sx * t, sy * t, sz * t, size * 0.55, size, size,
        j < 4 ? 0x3e7130 : 0x73a53e, yaw + j * Math.PI / 2 + side, -0.24 - rng() * 0.45]);
    }
    for (let j = 0; j < 6; j++) {
      const t = height - 0.016 * j, r = 0.007 + 0.0014 * j;
      stems.push([sx * t, sy * t, sz * t, r, 0.01, r, j % 2 ? 0x774d76 : 0xb48aac, yaw, tilt]);
    }
  }
  instances(plant, new T.CylinderGeometry(0.63, 1, 1, 5), stems, material);
  instances(plant, leaf, leaves, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.87 }));
  scene.add(plant);
  return plant;
}

function ornaments({ BL, addField }, options, boxes) {
  const flowers = [];
  function place(field, x, z) {
    flowers.push(addField(field, x, z, options.distance + 5));
  }
  // Only neighbouring houses: the photographed family facade stays untouched.
  for (const i of [7, 9]) {
    const [cx, cz, w, d, h] = BL[i];
    const x = cx + w * 0.3, y = h * 0.55 - 0.46, z = cz + d / 2 + 0.21;
    const box = createBiome({ ...options, biome: 'windowBox', width: 1.14, seed: 41 + i });
    place(box, x, z);
    box.group.position.y = y;
    boxes.push([x, y - 0.12, z, 1.2, 0.2, 0.29, 0xa5482b], [x, y - 0.03, z, 1.25, 0.06, 0.34, 0xcc734a],
      [x, y, z, 1.15, 0.01, 0.25, 0x473125]);
  }
  // Keep both the temple opening and the school assembly area clear.
  function border(species, x, z, roots) {
    const factory = species === 'sunflower' ? createCrop : createWildPlant;
    place(factory({ ...options, species, roots, seed: 351, maturity: 0.51 }), x, z);
  }
  const sides = [-1, 1];
  border('shrubRose', 40.86, 29, sides.map((s) => ({ x: 0, z: s * 2.21, scale: 0.83 })));
  border('calendula', 40.4, 29, sides.flatMap((s) => Array.from({ length: 6 }, (_, i) =>
    ({ x: 0.08 * Math.sin(i * 2), z: s * (1.32 + 0.27 * i) }))));
  border('dahlia', 40.88, 29, sides.flatMap((s) => [1.52, 2.75].map((d) => ({ x: 0, z: s * d }))));

  const [x, z, , depth] = BL[2], front = z - depth / 2 - 0.7;
  for (const s of sides) {
    const hedge = createHedge({ ...options, species: 'boxHedge', shape: s < 0 ? 'ball' : 'cone',
      width: 0.73, height: s < 0 ? 0.8 : 1.08, center: [0, 0] });
    place(hedge, x + s * 3.17, front);
  }
  border('lavender', x, front, sides.flatMap((s) => [3.89, 4.4].map((d) => ({ x: s * d, z: 0 }))));
  border('oxeyeDaisy', x, front, sides.flatMap((s) => Array.from({ length: 7 }, (_, i) =>
    ({ x: s * (2.85 + 0.27 * i), z: -0.54 + 0.06 * Math.sin(i), scale: 0.69 }))));
  border('sunflower', x, front, sides.flatMap((s) => [3.85, 4.4].map((d) => ({ x: s * d, z: 0.44, scale: 0.8 }))));
  return flowers;
}

export default function gardens(ctx) {
  const { scene, addField, mobile, contacts, wind } = ctx;
  const options = { contacts, quality: mobile ? 0 : 1, distance: mobile ? 9 : 14 };
  const material = new T.MeshStandardMaterial({ roughness: 0.93 });
  const boxes = [], poles = [], beds = [];
  const basil = tulsi(scene, boxes, material);
  const flowers = ornaments(ctx, options, boxes);
  const stock = {}, picked = {};
  const pantry = document.createElement('details'), summary = document.createElement('summary');
  const guide = document.createElement('p');
  guide.textContent = 'Pick plants behind Susama Niwas or use the wooden crates to harvest whole beds. Help Maa cook or share a family meal to use a portion.';
  pantry.append(summary, guide);
  document.getElementById('inventory').after(pantry);

  function record() {
    const total = Object.values(stock).reduce((sum, n) => sum + n, 0);
    summary.textContent = `Kitchen garden · ${total} ${total === 1 ? 'portion' : 'portions'} in the pantry`;
    for (const patch of beds) {
      const names = patch.species.map((s) => `${nameOf(s)} × ${stock[s] ?? 0}`);
      patch.list.textContent = `${patch.title} bed: ${names.join(' · ')}`;
    }
    save('garden', { stock, picked });
  }
  function consume() {
    const species = Object.keys(stock)[0];
    if (!species) return null;
    if (!--stock[species]) delete stock[species];
    record();
    return nameOf(species);
  }

  function bed(biome, title, x, z, seed, crate, rowSpacing, length, size) {
    const cut = biome === 'rootBed';
    const height = cut ? 0.27 : 0.075;
    const ridge = (u, v) => height + 0.021 * Math.cos(Math.PI * 2 * v / rowSpacing) + 0.007 * Math.sin(13 * u + 7 * v);
    const plot = addField(createBiome({ ...options, biome, seed, length, rowSpacing, underground: cut,
      heightAt: ridge, heightScaleAt: () => size, density: 0.86, windExposureAt: () => 0.62 }), x, z, options.distance + 3);
    if (cut) plot.group.rotation.y = Math.PI / 2;
    const plants = [];
    const patch = { title, plot, crate, plants };
    beds.push(patch);
    for (const [species, roots] of Object.entries(plot.plan.roots)) {
      const { profile, height: stature } = plantCatalog[species];
      roots.forEach((root, index) => {
        const wx = x + (cut ? root.z : root.x), wz = z + (cut ? -root.x : root.z);
        plants.push({ x: wx, z: wz, species, index, key: `${species}:${index}` });
        if (profile.pole) {
          const h = stature * root.scale + ridge(root.x, root.z) + 0.05;
          poles.push([wx, h / 2, wz, profile.pole, h, profile.pole, 0xb38b57]);
        }
      });
    }
    // Expose the front row of roots on the long side, like the WeedsJS cutaway.
    const back = -rowSpacing - 0.29, front = cut ? rowSpacing - 0.018 : -back;
    const soil = new T.BoxGeometry(length + 0.18, height, front - back, 52, 1, 22)
      .translate(0, height / 2, (front + back) / 2);
    const pos = soil.attributes.position, colors = new Float32Array(pos.count * 3);
    const tint = new T.Color(0x81543a), rng = random(seed);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), v = pos.getZ(i);
      if (pos.getY(i) > 0.001) pos.setY(i, ridge(u, v));
      const shade = 0.36 + pos.getY(i) / height * 0.44 + rng() * 0.24;
      colors[i * 3] = tint.r * shade;
      colors[i * 3 + 1] = tint.g * shade;
      colors[i * 3 + 2] = tint.b * shade;
    }
    soil.setAttribute('color', new T.BufferAttribute(colors, 3));
    soil.computeVertexNormals();
    const mound = new T.Mesh(soil, soilMaterial);
    mound.receiveShadow = true;
    plot.group.add(mound);
    boxes.push([crate.x, 0.04, crate.z, 0.41, 0.06, 0.38, 0x875026]);
    for (const s of [-1, 1]) {
      boxes.push([crate.x + s * 0.19, 0.145, crate.z, 0.035, 0.24, 0.38, 0xa97236]);
      for (const y of [0.105, 0.211]) boxes.push([crate.x, y, crate.z + s * 0.19, 0.41, 0.077, 0.03, 0xd69a58]);
    }
    return patch;
  }
  const soilMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  bed('vegetables', 'vegetable', 11.07, -12.35, 52, { x: 8.23, z: -12.35 }, 0.78, 5.02, 0.79);
  const fruit = bed('fruitGarden', 'fruit', 11.07, -15.65, 327, { x: 8.23, z: -15.65 }, 0.8, 5.02, 0.75);
  bed('rootBed', 'root', 15.08, -14.35, 151, { x: 15.08, z: -16.78 }, 0.46, 4.19, 0.8);
  const currant = addField(createWildPlant({ ...options, species: 'redCurrant', maturity: 0.86,
    roots: [{ x: 0, z: 0, scale: 0.72 }] }), 14.02, -16.46, options.distance + 1);
  fruit.plants.push({ x: 14.02, z: -16.46, species: 'redCurrant', key: 'redCurrant:0' });
  instances(scene, new T.BoxGeometry(), boxes, material);
  instances(scene, new T.CylinderGeometry(0.81, 1, 1, 7), poles, material);

  // As with rice, save real timestamps: regrowth survives reloads and village clock jumps.
  function recover(patch, plant, now) {
    const { key, species, index } = plant;
    const progress = T.MathUtils.clamp((now - picked[key]) / 90000, 0, 1);
    const amount = T.MathUtils.smoothstep(progress, 0.26, 1);
    if (species === 'redCurrant') currant.setConditions({ fruit: amount });
    else patch.plot.setFruitAt(species, index, amount);
    if (progress === 1) delete picked[key];
  }
  function harvest(patch, individual) {
    const now = Date.now();
    let count = 0;
    for (const plant of patch.plants) {
      if ((individual && individual !== plant) || picked[plant.key] || patch.dormant) continue;
      stock[plant.species] = (stock[plant.species] ?? 0) + 1;
      picked[plant.key] = now;
      recover(patch, plant, now);
      count++;
    }
    if (!count) return 'Nothing ripe yet.';
    record();
    return individual ? `Added ${nameOf(individual.species)} to the family pantry.` : `Harvested the ${patch.title} bed · ${count} portions for the family.`;
  }
  function action(player) {
    if (!player || player.x < 7.3 || player.x > 16.8 || player.z < -17.8 || player.z > -10.2) return null;
    let closest, patch, distance = 0.86 ** 2;
    for (const b of beds) {
      if (distance2(player, b.crate) < 0.57 ** 2) {
        if (b.dormant) return { label: 'Fruit bed · Winter', run: () => 'The bushes will bear fruit in spring.' };
        if (b.plants.some((plant) => !picked[plant.key]))
          return { label: `Harvest ${b.title} bed`, run: () => harvest(b) };
        return { label: 'Bed regrowing', run: () => 'The plants need 90 seconds to recover.' };
      }
      if (b.dormant) continue;
      for (const plant of b.plants) {
        if (picked[plant.key]) continue;
        const d = distance2(player, plant);
        if (d < distance) { distance = d; closest = plant; patch = b; }
      }
    }
    if (!closest) return null;
    const mode = plantCatalog[closest.species].profile.harvest;
    const verb = mode === 'lift' ? 'Lift' : mode === 'head' ? 'Cut' : 'Pick';
    return { label: `${verb} ${nameOf(closest.species)}`, run: () => harvest(patch, closest) };
  }

  let next = 0, season;
  function update(t, dt, sim) {
    const gust = 0.047 * Math.sin(2.3 * t);
    basil.rotation.z = -gust * wind.x;
    basil.rotation.x = gust * wind.z;
    if (t < next) return;
    next = t + 0.4;
    const now = Date.now();
    for (const patch of beds) for (const plant of patch.plants) if (picked[plant.key]) recover(patch, plant, now);
    soilMaterial.color.setScalar(1 - sim.wet * 0.39);
    if (season === sim.season) return;
    season = sim.season;
    const conditions = { season, maturity: season === 'spring' ? 0.42 : season === 'autumn' ? 0.67 : 0.54 };
    for (const field of flowers) field.setConditions(conditions);
    fruit.dormant = season === 'winter';
    conditions.maturity = season === 'spring' ? 0.76 : 0.9;
    currant.setConditions(conditions);
    fruit.plot.setConditions(conditions);
    // The irrigated cool-season vegetables still grow through Odisha's mild winter.
    if (fruit.dormant) conditions.season = 'peak';
    conditions.maturity = season === 'summer' ? 0.87 : 0.81;
    for (const patch of beds) if (patch !== fruit) patch.plot.setConditions(conditions);
  }

  const saved = load('garden', {}), now = Date.now();
  for (const patch of beds) {
    patch.list = document.createElement('p');
    pantry.append(patch.list);
    patch.species = [...new Set(patch.plants.map((p) => p.species))];
    for (const species of patch.species) {
      const count = saved.stock?.[species];
      if (Number.isSafeInteger(count) && count > 0) stock[species] = count;
    }
    for (const plant of patch.plants) {
      const when = saved.picked?.[plant.key];
      if (Number.isSafeInteger(when) && when > 0 && when <= now) {
        picked[plant.key] = when;
        recover(patch, plant, now);
      }
    }
  }
  record();
  return { update, action, consume };
}
