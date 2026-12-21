import * as T from 'three/webgpu';
import { length, modelWorldMatrix, modelWorldMatrixInverse, positionLocal, positionWorld, sin, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import {
  createCrop, createHopYard, createMixedField, createUnderstory, createVineyard, createWildflowers, cropProfiles, random,
} from 'weedsjs';
import { settings } from './fieldPanel.js';
import { detail } from './quality.js';

const crops = [
  'maize', 'mustard', 'wheat', 'pea', 'barley', 'sunflower', 'millet', 'sugarcane', 'soybean',
  'oats', 'potato', 'foxtailMillet', 'lentil', 'rapeseed', 'vineyard', 'sorghum', 'flax', 'fieldBean',
  'rye', 'oilRadish', 'lupin', 'beet', 'buckwheat', 'hops', 'jerusalemArtichoke', 'tobacco',
];
const local = ['rice', 'sunflower', 'maize', 'sugarcane'];
const grain = new Set(['maize', 'wheat', 'barley', 'oats', 'rye', 'millet', 'foxtailMillet', 'sorghum', 'buckwheat']);
const regrowMs = 90000;
const flat = () => .027;

// Radial tillers with hanging, branched panicles; cane has jointed internodes and a high crown.
function plantShape(kind) {
  const positions = [], colors = [], indices = [], color = new T.Color();
  function point(x, y, z, tint, light = 1) {
    positions.push(x, y, z);
    color.setHex(tint).multiplyScalar(light).toArray(colors, colors.length);
  }
  function ribbon(a, n, tint, profile) {
    const c = Math.cos(a), s = Math.sin(a);
    for (let j = 0; j <= n; j++) {
      const [r, y, w, bend = 0] = profile(j / n), k = positions.length / 3;
      for (const edge of [bend - w, bend + w])
        point(c * r - s * edge, y, s * r + c * edge, tint, .55 + .55 * j / n);
      if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const cane = kind === 'sugarcane';
  if (cane) {
    for (let j = 0; j <= 18; j++) {
      const y = Math.ceil(j / 2) * .215 - (j % 2) * .026;
      const r = (.033 - .005 * y) * (j % 2 ? 1.2 : 1);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3, k = positions.length / 3, next = k + (i === 5 ? -5 : 1);
        point(Math.cos(a) * r, y, Math.sin(a) * r, j % 2 ? 0x796046 : 0xb4ba5f);
        if (j) indices.push(k - 6, k, next, next, next - 6, k - 6);
      }
    }
  }
  if (kind !== 'panicle') {
    for (let i = 0; i < (cane ? 12 : 9); i++) {
      const t = i / (cane ? 11 : 8), a = i * 2.4;
      const root = cane ? .87 + 1.06 * t : .04 * t;
      const reach = cane ? .81 - .65 * t : .26 - .19 * t;
      ribbon(a, cane ? 6 : 4, cane ? 0x609332 : 0xddea8e, f => [
        reach * f * f, root + f * ((cane ? 1.48 : 1.12) - f * (.86 - .65 * t)),
        (cane ? .042 : .015) * (1 - f ** 3),
      ]);
    }
  }
  if (!cane) for (let i = 0; i < 2; i++) {
    const a = i * 2.65, h = .83 + .11 * i;
    if (kind === 'rice') {
      ribbon(a, 3, 0xd7db77, f => [.065 * f, h * f, .006]);
      continue;
    }
    const arc = f => [.065 + .18 * f, h + .21 * f - .28 * f * f, .004];
    ribbon(a, 6, 0xe8be48, arc);
    for (let j = 1; j <= 7; j++) {
      const [r, y] = arc(j / 7), side = j % 2 ? 1 : -1;
      ribbon(a, 4, j % 2 ? 0xffde78 : 0xdba734,
        f => [r + .035 * f, y - .089 * f * f, .009 * Math.sin(Math.PI * f), side * .045 * f]);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export default function paddy({ parcels, bag, record, addField, mobile, contacts, wind, nearRoad, canWalk }) {
  const distance = mobile ? 10 : 16;
  const soil = new T.MeshLambertMaterial({ color: 0x654933 });
  const bank = new T.MeshLambertMaterial({ color: 0x907143 });
  const ground = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const berm = new T.BoxGeometry();
  const sheaf = new T.CylinderGeometry(.13,.26,.74,8);
  const straw = new T.MeshStandardMaterial({color:0xe3ad46});
  const sheafTilt = new T.Matrix4().makeRotationX(-.34);
  const edge = berm.attributes.position;
  for (let j = 0; j < edge.count; j++) if (edge.getY(j) > 0) edge.setX(j, edge.getX(j) * .52);
  berm.computeVertexNormals();

  const flow = uniform(new T.Vector4());
  const water = new T.MeshStandardNodeMaterial({ transparent: true, opacity: .67, depthWrite: false, roughness: .18 });
  const ripple = sin(positionWorld.x.mul(11).add(positionWorld.z.mul(25)).sub(flow.z).sub(flow.w));
  water.colorNode = vec3(.095, .205, .193).add(ripple.mul(.018));
  const templates = {};
  const bodies = Array.from({ length: contacts.capacity }, () => uniform(new T.Vector3()));
  const world = modelWorldMatrix.mul(vec4(positionLocal, 1));
  const phase = world.xz.sub(flow.zw);
  let push = flow.xy.mul(sin(phase.x.mul(2.3).add(phase.y.mul(1.4))).mul(.045).add(.09));
  for (const body of bodies) {
    const delta = world.xz.sub(body.xy);
    push = push.add(delta.mul(smoothstep(0, .32, body.z.sub(length(delta))).mul(1.35)));
  }
  const shift = push.mul(smoothstep(0, 1.3, world.y));
  const swaying = positionLocal.add(modelWorldMatrixInverse.mul(vec4(shift.x, 0, shift.y, 0)).xyz);
  const actor = {}, matrix = new T.Matrix4(), lush = new T.Color(0x78b649), ripe = new T.Color(0xffd978);
  function foliage() {
    const mat = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide });
    mat.positionNode = swaying;
    return mat;
  }
  const green = foliage();
  function planted(kind, plot, home) {
    const { w, d, seed, inside } = plot, cane = kind === 'sugarcane';
    const pitch = cane ? .36 : home ? .29 : w < 8 && d < 8 ? (mobile ? .32 : .22) : mobile ? .64 : .49;
    const cols = Math.floor((w - .42) / (cane ? .78 : pitch)), rows = Math.floor((d - .42) / pitch);
    const rng = random(seed), mat = cane ? green : foliage(), tiles = [];
    // Keep the nearest rows when the camera just clips a large parcel.
    const nx = Math.ceil(w / 8), nz = Math.ceil(d / 8);
    for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) {
      const left = Math.floor(cols * u / nx), right = Math.floor(cols * (u + 1) / nx);
      const top = Math.floor(rows * v / nz), bottom = Math.floor(rows * (v + 1) / nz);
      function batch(part, material) {
        templates[part] ??= plantShape(part);
        const mesh = new T.InstancedMesh(templates[part], material, (right - left) * (bottom - top));
        mesh.count = 0;
        mesh.receiveShadow = true;
        mesh.position.y = .028;
        plot.group.add(mesh);
        return mesh;
      }
      const stalks = batch(kind, mat), heads = cane ? null : batch('panicle', green);
      for (let i = left; i < right; i++) for (let j = top; j < bottom; j++) {
        const x = ((i + .41 + .18 * rng()) / cols - .5) * (w - .42);
        const z = ((j + .41 + .18 * rng()) / rows - .5) * (d - .42);
        if (!home && !inside(x, z)) continue;
        const size = .83 + .31 * rng();
        matrix.makeRotationY(rng() * Math.PI * 2).scale(scale.set(size, size, size)).setPosition(x, 0, z);
        stalks.setMatrixAt(stalks.count++, matrix);
        if (heads) heads.setMatrixAt(heads.count++, matrix);
      }
      tiles.push({ stalks, heads, x: ((u + .5) / nx - .5) * w, z: ((v + .5) / nz - .5) * d });
    }
    return { mat, tiles };
  }

  const scale = new T.Vector3(), live = new Set(), farms = [];
  let sim, now, crop = 0;
  function plotAt([x, z, yaw, w, d], i, kind, home = false) {
    const group = new T.Group(), c = Math.cos(yaw), s = Math.sin(yaw);
    group.rotation.y = yaw;
    group.name = `Rapeya · ${kind}`;
    const seed = 883 + 37 * i;
    const rice = kind === 'rice', custom = rice || kind === 'sugarcane';
    const stride = Math.ceil(w * 2);
    let mask;
    function inside(u, v) {
      if (Math.abs(u) > w / 2 - .22 || Math.abs(v) > d / 2 - .22) return 0;
      // Share road and obstacle queries between all stalks in a half-metre cell.
      const col = Math.floor(u * 2 + w), row = Math.floor(v * 2 + d), key = col + row * stride;
      if (!mask[key]) {
        const p = (col + .5 - w) / 2, q = (row + .5 - d) / 2;
        const a = x + p * c + q * s, b = z - p * s + q * c;
        mask[key] = !nearRoad(a, b, 3.15) && canWalk(a, b) ? 2 : 1;
      }
      return mask[key] - 1;
    }
    const plot = { group, w, d, seed, inside };
    const options = { seed, contacts, extent: Math.max(w, d) / 2, heightAt: flat, distance,
      quality: 0, density: mobile ? .47 : .78, densityAt: inside };
    let field, border, pattern, pieces, flood, bundles, last;
    function start() {
      live.add(plot);
      if (!home) mask = new Uint8Array(stride * Math.ceil(d * 2));
      const bed = new T.Mesh(ground, soil);
      bed.scale.set(w, 1, d);
      bed.position.y = .025;
      bed.receiveShadow = true;
      group.add(bed);
      if (rice) {
        flood = new T.Mesh(ground, water);
        flood.scale.set(w - .18, 1, d - .18);
        group.add(flood);
        if (!home) {
          bundles = new T.InstancedMesh(sheaf,straw,12);
          for(let j=0;j<12;j++) {
            const angle=j*Math.PI*2/3;
            matrix.makeRotationY(angle).multiply(sheafTilt);
            matrix.setPosition(-w/2+.6+Math.sin(angle)*.24,.43,(Math.floor(j/3)-1.5)*.97+Math.cos(angle)*.24);
            bundles.setMatrixAt(j,matrix);
          }
          group.add(bundles);
        }
        for (const side of [-1, 1]) for (const across of [true, false]) {
          const bund = new T.Mesh(berm, bank);
          bund.rotation.y = across ? Math.PI / 2 : 0;
          bund.position.set(across ? 0 : side * (w / 2 - .1), .085, across ? side * (d / 2 - .1) : 0);
          bund.scale.set(.2, .17, across ? w : d - .4);
          bund.receiveShadow = true;
          group.add(bund);
        }
      }
      if (custom) pieces = planted(kind, plot, home);
      if (!home && !custom && i % 4 === 0) {
        const species = ['wildflowers', 'bramble', 'nettle'][Math.floor(i / 8) % 3];
        const make = species === 'wildflowers' ? createWildflowers : createUnderstory;
        border = make({ ...options, species, seed: seed + 7,
          densityAt: (u, v) => u < -w / 2 + 1.04 ? inside(u, v) : 0 });
        group.add(border.group);
      }
    }
    plot.stop = () => {
      live.delete(plot);
      field?.dispose();
      border?.dispose();
      if (pieces) {
        for (const tile of pieces.tiles) {
          tile.stalks.dispose();
          tile.heads?.dispose();
        }
        if (rice) pieces.mat.dispose();
      }
      group.clear();
      bundles?.dispose();
      pieces = border = field = pattern = flood = bundles = mask = null;
    };
    let cropRevision;
    function sow(style) {
      field?.dispose();
      const params = { ...options, species: kind, cultivation: style,
        densityAt: border ? (u, v) => u < -w / 2 + 1.18 ? 0 : inside(u, v) : inside };
      if (style === 'aftermath') field = createMixedField({ ...options, biome: 'aftermath' });
      else if (kind === 'albLentils') field = createMixedField({ ...params, biome: kind });
      else if (kind === 'vineyard') field = createVineyard(options);
      else if (kind === 'hops') field = createHopYard({ ...options, extent: Math.min(w, d) / 2 - 1 });
      else field = createCrop({ ...params, jitter: settings.jitter / 100,
        rowSpacing: cropProfiles[kind].rowSpacing * settings.spacing / 100 });
      cropRevision = settings.crops;
      group.add(field.group);
      pattern = style;
    }
    const climate = {};
    plot.update = (camera, t, weather) => {
      if (!sim) return;
      if (!live.has(plot)) start();
      last = t;
      const plantedAt = home ? bag.plots[i] : bag.fieldCuts?.[i];
      const age = plantedAt ? T.MathUtils.clamp((now - plantedAt) / (home ? 45000 : regrowMs), 0, 1) : home ? 0 : 1;
      const growth = home ? .17 + .83 * age : T.MathUtils.smoothstep(age, .09, .91);
      const summer = sim.season === 'summer';
      const maturity = home ? age : settings.maturity >= 0 ? settings.maturity / 100 : age * (sim.season === 'autumn' ? .98 : sim.season === 'winter' ? .85 :
        kind === 'sunflower' ? .53 : summer ? .75 : .57);
      if (custom) {
        const harvest = rice && !home && (sim.season === 'autumn' || sim.festival === 'harvest');
        if (rice) {
          flood.position.y = .075 + (sim.climate === 'monsoon' ? .17 : .048)*sim.wet;
          flood.visible = !harvest || sim.wet > .55;
          if (bundles) bundles.visible = harvest || age < .22;
          pieces.mat.color.copy(lush).lerp(ripe, T.MathUtils.smoothstep(harvest ? age : maturity, .55, 1));
        }
        const dx = camera.matrixWorld.elements[12] - x, dz = camera.matrixWorld.elements[14] - z;
        const u = dx * c - dz * s, v = dx * s + dz * c;
        for (const tile of pieces.tiles) {
          const { stalks, heads } = tile;
          stalks.visible = home ? !!plantedAt : (u - tile.x) ** 2 + (v - tile.z) ** 2 < (distance * detail.range + 5) ** 2;
          stalks.scale.y = Math.max(.14, growth);
          if (heads) {
            heads.visible = stalks.visible && age > .62;
            heads.scale.y = stalks.scale.y;
          }
        }
        return;
      }
      const style = grain.has(kind) && age < .17 ? 'aftermath' :
        kind === 'vineyard' || kind === 'hops' ? false :
        settings.rows !== 'auto' ? (settings.rows === 'regular' ? false : settings.rows) :
        sim.rain > .65 && i % 3 === 0 ? 'storm' :
        sim.season === 'winter' && grain.has(kind) ? 'broadcast' :
        w > 12 && i % 2 ? 'tramlines' : 'uneven';
      if (pattern !== style || cropRevision !== settings.crops) sow(style);
      climate.wetness = sim.wet;
      climate.drought = sim.drought;
      climate.maturity = style === 'aftermath' ? 1 : maturity;
      climate.season = sim.season;
      field.setGrowth(style === 'aftermath' ? 1 : growth);
      field.setConditions(climate);
      field.update(camera, t, weather, null, settings.inspect);
      if (border) {
        border.setConditions(climate);
        border.update(camera, t, weather, null, settings.inspect);
      }
    };
    plot.stale = t => t - last > 5;
    addField(plot, x, z, distance + Math.hypot(w, d) / 2);
    if (!home) farms.push({ x, z, c, s, w, d, kind, i });
  }
  [-2, 1].forEach((x, i) => plotAt([x, 15, 0, 2.6, 3.4], i, 'rice', true));
  parcels.forEach((parcel, i) => {
    const nearby = i - (parcels.length - local.length);
    plotAt(parcel, i, nearby >= 0 ? local[nearby] : i % 3 === 1 ? 'rice' : crops[crop++ % crops.length]);
  });
  return {
    update(t, dt, state) {
      sim = state;
      now = Date.now();
      flow.value.set(wind.x, wind.z, wind.offsetX, wind.offsetZ);
      for (let i = 0; i < bodies.length; i++) {
        if (i < contacts.count) {
          contacts.sample(i, actor);
          bodies[i].value.set(actor.x, actor.z, actor.radius + .28);
        } else bodies[i].value.set(0, 0, 0);
      }
      for (const plot of live) if (plot.stale(t)) plot.stop();
    },
    action(player) {
      if (!player) return null;
      for (const { x, z, c, s, w, d, kind, i } of farms) {
        const dx = player.x - x, dz = player.z - z;
        if (Math.abs(dx * c - dz * s) > w / 2 || Math.abs(dx * s + dz * c) > d / 2) continue;
        const name = kind === 'albLentils' ? 'lentils and oats' : kind === 'vineyard' ? 'grapes' :
          kind.replace(/[A-Z]/g, letter => ` ${letter.toLowerCase()}`);
        const remaining = () => (bag.fieldCuts?.[i] || 0) + regrowMs - Date.now();
        const left = remaining();
        return {
          label: left > 0 ? `${name} · ${Math.ceil(left / 1000)}s` : `Harvest ${name}`,
          run() {
            if (remaining() > 0) return `The ${name} crop is regrowing.`;
            bag.fieldCuts ??= {};
            bag.fieldCuts[i] = Date.now();
            if (kind === 'rice') {
              bag.rice += 3;
              return record('Harvested three bundles of rice.');
            }
            bag.cash += 5;
            return record(`Earned ₹5 helping harvest ${name}.`);
          },
        };
      }
      return null;
    },
  };
}
