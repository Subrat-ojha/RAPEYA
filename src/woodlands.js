import * as T from 'three/webgpu';
import { attribute, positionLocal, sin, uniform, vec3 } from 'three/tsl';
import { createBiome, createWildPlant, random } from 'weedsjs';
import { models } from './rendering.js';
import { loading } from './loading.js';
import { detail as quality, syncVisibility } from './quality.js';
import groveUrl from './assets/grove.glb?url&inline';
import { radha } from './geography.js';

// TreeGen Studio 2.19.1, seed 183. Only the baked mesh LODs ship with the village.
loading(2, 'Loading trees…');
const { scene: specimens } = await models.loadAsync(groveUrl);

const turn = 2 * Math.PI, golden = 2.399963;
const point = (x, y, z) => new T.Vector3(x, y, z);
const step = (p, a, r, h) => point(p.x + r * Math.cos(a), p.y + h, p.z + r * Math.sin(a));

// These five species aren't in the catalog. Build each rooted silhouette once per detail tier.
function treeShape(species, close) {
  const rng = random(165 + species.length), positions = [], colors = [], flex = [], triangles = [];
  const tint = new T.Color(), origin = point(0, 0, 0), shelves = [];
  function vertex(p, hex, light, bend = 0) {
    tint.setHex(hex).multiplyScalar(light);
    positions.push(p.x, p.y, p.z);
    colors.push(tint.r, tint.g, tint.b);
    flex.push(bend + Math.max(0, p.y - 1) * .014);
    return flex.length - 1;
  }

  // Tapered sweeps, with the same fluting and green upper ridges as the primeval lab roots.
  function sweep(path, radii, color, sides = 5, moss = false) {
    const axis = point(0, 0, 0), across = point(0, 0, 0), up = point(0, 0, 0), p = point(0, 0, 0);
    for (let i = 0; i < path.length; i++) {
      axis.subVectors(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
      if (!i) across.set(Math.abs(axis.x) < .85 ? 1 : 0, 0, Math.abs(axis.x) < .85 ? 0 : 1);
      up.crossVectors(axis, across).normalize();
      across.crossVectors(up, axis);
      const start = flex.length;
      for (let j = 0; j < sides; j++) {
        const a = j * turn / sides, groove = Math.sin(5 * a + .48 * i);
        const r = radii[i] * (1 + .086 * groove);
        p.copy(path[i]).addScaledVector(across, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a));
        vertex(p, moss && p.y - path[i].y > .38 * r ? 0x67702e : color, .85 + .19 * groove + .16 * Math.cos(a * 3));
        if (i) {
          const u = start + j, v = start + (j + 1) % sides;
          triangles.push(u - sides, v - sides, u, u, v - sides, v);
        }
      }
    }
  }

  // A folded blade with a raised midrib. Tears in older banana leaves interrupt only the margins.
  function blade(base, a, length, rise, bow, width, color, rows = 2, torn = false) {
    let prev = vertex(base, color, .56);
    const twist = Math.sin(5 * a) * .42;
    for (let i = 1; i < rows; i++) {
      const t = i / rows, w = width * Math.sin(Math.PI * t) ** (torn ? .49 : .78);
      const mid = step(base, a, length * t, rise * t + 4 * bow * t * (1 - t));
      const left = torn && i % 7 === 3 ? .14 * w : w, right = torn && i % 5 === 1 ? .07 * w : w;
      const bend = .115 * t;
      const vein = species === 'banana' && close;
      const ridge = vein ? (i % 2 ? -.1 : .1) : 0;
      const k = vertex(step(mid, a - Math.PI / 2, left, (-.26 + twist) * left), color, .77 + .24 * t + ridge, bend);
      vertex(mid, vein ? 0xb1bf55 : color, vein ? .82 + .17*t : 1.21 + .22 * t, bend);
      vertex(step(mid, a + Math.PI / 2, right, (-.26 - twist) * right), color, .72 + .22 * t - ridge, bend);
      if (i === 1) triangles.push(prev, k, k + 1, prev, k + 1, k + 2);
      else for (let j = 0; j < 2; j++) {
        const b = prev + j, c = k + j;
        triangles.push(b, c, c + 1, b, c + 1, b + 1);
      }
      prev = k;
    }
    const tip = vertex(step(base, a, length, rise), color, 1.24, .14);
    triangles.push(prev, tip, prev + 1, prev + 1, tip, prev + 2);
  }

  function fruit(p, r, h, color) {
    sweep([p, step(p, 0, .02, -h * .42), step(p, 0, .03, -h * .76), step(p, 0, 0, -h)],
      [.009, r, .79 * r, .008], color, 6);
  }

  if (species === 'coconut') {
    const trunk = [], widths = [], n = close ? 36 : 4;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      trunk.push(point(1.36 * t * t, 9 * t, .26 * Math.sin(t * Math.PI)));
      widths.push(.185 - .075 * t + (i % 2) * .016 + .062 * (1 - t) ** 16);
    }
    sweep(trunk, widths, 0x816347, close ? 9 : 5);
    const crown = trunk[n];
    for (let i = 0; i < 15; i++) {
      const a = i * golden, length = 2.7 + rng() * .86, rise = 1.73 - i * .252;
      const color = i > 12 ? 0x7c832e : i % 3 ? 0x467832 : 0x669034;
      if (!close) {
        blade(crown, a, length, rise, .94, .54, color, 3);
        continue;
      }
      const rib = [], radius = [];
      for (let j = 0; j <= 19; j++) {
        const t = j / 19, p = step(crown, a, t * length, rise * t + 3.76 * t * (1 - t));
        rib.push(p);
        radius.push(.045 - .042 * t);
        if (j < 2) continue;
        const span = .17 + .68 * Math.sin(Math.PI * t) ** .66;
        for (const side of [-1, 1]) blade(p, a + side * (1.21 - .77 * t), span, -.14 - .47 * t, .072, .101, color);
      }
      sweep(rib, radius, 0x89943c, 3);
    }
    if (close) for (let i = 0; i < 8; i++) fruit(step(crown, i * golden, .24, -.14 * (i % 3)), .164, .42, 0x93912d);
  } else if (species === 'banana') {
    const crown = point(.12, 2.07, 0);
    sweep([origin, point(.03, 1.5, 0), crown], [.158, .12, .074], 0x8a9c42, close ? 9 : 4);
    for (let i = 0; i < 10; i++) {
      const a = i * golden, p = step(crown, a, .04, -.044 * i);
      blade(p, a, .59 + .159 * i, 1.86 - .315 * i, .48, .28 + .13 * rng(),
        i > 8 ? 0x96913c : i % 2 ? 0x619933 : 0x42823a, close ? 15 : 3, close && i > 2);
    }
    if (close) {
      const stalk = step(crown, 2, .44, -.21);
      sweep([crown, stalk, step(stalk, 0, 0, -.56)], [.035, .031, .019], 0x7e8f2a);
      for (let i = 0; i < 21; i++) {
        const p = step(stalk, 0, 0, -.056 * Math.floor(i / 3)), a = i * golden;
        sweep([p, step(p, a, .129, -.017), step(p, a, .16, .094)], [.022, .039, .013], 0xadba36, 4);
      }
      fruit(step(stalk, 0, 0, -.52), .097, .29, 0x943b52);
    }
  } else if (species === 'bamboo') {
    for (let i = 0; i < (close ? 8 : 5); i++) {
      const a = i * golden, foot = step(origin, a, i * .037, 0), height = 5.4 + 2.71 * rng();
      const culm = [], widths = [], n = close ? 14 : 3;
      for (let j = 0; j <= n; j++) {
        const t = j / n, p = step(foot, a, (.31 + .146 * i) * t * t, height * t), r = .065 - t * .044;
        if (close && j) {
          culm.push(step(p, 0, 0, -.04));
          widths.push(r * 1.34);
        }
        culm.push(p);
        widths.push(r);
        if (t < .42) continue;
        const angle = j * golden + a, tip = step(p, angle, .63, .26);
        if (close) sweep([p, tip], [.019, .005], 0x839341, 3);
        for (let k = 0; k < (close ? 8 : 4); k++) {
          blade(close ? tip : p, angle + k * golden, close ? .48 : .91, .24 * Math.sin(k) - .11, .16,
            close ? .052 : .22, k % 3 ? 0x568638 : 0x83a744);
        }
      }
      sweep(culm, widths, i % 2 ? 0x697c32 : 0x8c9c44, close ? 6 : 3);
    }
  } else {
    const banyan = species === 'banyan', bark = banyan ? 0x785e47 : 0x664830;
    const fork = point(.08, 2.35, -.12), top = point(-.23, 4.26, .23);
    sweep([origin, point(-.07, 1.06, .05), fork, top],
      banyan ? [.56, .38, .3, .11] : [.36, .24, .18, .09], bark, close ? 11 : 5);
    if (close) for (let i = 0; i < (banyan ? 9 : 5); i++) {
      const a = i * golden, s = banyan ? 1 : .64;
      const shelf = step(origin, a + .21, .85 * s, (.19 + .21 * rng()) * s);
      sweep([point(.02, 1.44 * s, 0), step(origin, a, .41 * s, .62 * s), shelf,
        step(origin, a, 1.38 * s, .092), step(origin, a - .2, (1.65 + rng() * .48) * s, -.08)],
        [.16 * s, .25 * s, .157 * s, .096 * s, .02], bark, 9, true);
      if (banyan && i % 2 === 0) shelves.push(shelf);
    }
    for (let i = 0; i < 10; i++) {
      const a = i * golden, spread = (banyan ? 2.36 : 1.67) * (1 - .103 * i);
      const elbow = step(fork, a, spread * .51, .52 + .15 * i);
      const end = step(fork, a + .19, spread, 1.03 + .151 * i + .21 * Math.sin(a));
      if (close) sweep([fork, elbow, end], [.15, .104, .023], bark, 6);
      else sweep([fork, end], [.115, .024], bark, 3);
      if (close && banyan && i < 6) for (let k = 0; k < 4; k++) {
        const p = elbow.clone().lerp(end, .14 + k * .19);
        const drop = k === 0 ? p.y + .05 : .61 + rng() * 1.58;
        sweep([p, step(p, a, .072, -.37 * drop), step(p, a, .03, -drop)],
          [k ? .029 : .084, k ? .018 : .064, k ? .006 : .098], bark, 4);
      }
      const width = banyan ? 1.36 : 1.06, green = i % 2 ? 0x386833 : 0x49752f;
      // Layer leaf sprays around the branch, with a dark inner whorl under the sunlit tips.
      for (let j = 0; j < (close ? 14 : 6); j++) {
        const angle = a + j * golden, rise = .63 * Math.sin(2.41 * j) - .14;
        blade(end, angle, width, rise, .39, close ? .36 : .61, green);
        if (!close) continue;
        const shoot = step(end, angle, width * .78, rise * .78 + .44 * .39);
        for (let k = 0; k < 7; k++) {
          const color = k === 0 ? 0x78953d : k % 2 ? green : 0x305c30;
          blade(shoot, angle + .84 * (k - 3), banyan ? .39 : .5, .23 - k * .106, .129,
            banyan ? .138 : .078, color, 3);
        }
      }
      if (close && !banyan && i < 6) for (let j = 0; j < 4; j++) {
        const p = step(end, a + j, .56, -.46 - .094 * j);
        sweep([end, p], [.013, .005], 0x807834, 3);
        fruit(p, .081, .211, j % 2 ? 0xe1a334 : 0xa6aa36);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('bend', new T.Float32BufferAttribute(flex, 1));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  if (shelves.length) {
    // Sample the actual fluted surface once, before transforming the ledges with their tree.
    const support = new T.Mesh(geo), ray = new T.Raycaster(origin, point(0, -1, 0), 0, .48);
    for (const p of shelves) {
      ray.ray.origin.copy(p).y += .31;
      const hit = ray.intersectObject(support, false)[0];
      if (hit) p.y = hit.point.y - .014;
    }
    support.material.dispose();
  }
  return { geo, shelves };
}

export default function woodlands({ scene, camera, wind, contacts, mobile, groundAt, nearRoad, canWalk, trunks, trees, addField }) {
  const rng = random(239), grove = new Map(), layers = [];
  const ferns = { woodFern: [], fiddlehead: [], hartsTongue: [] };
  function clear(x, z) {
    return !(x > 3.8 && x < 24.2 && z > -19 && z < 6.6) && !(x > -11 && x < 3 && z > 11 && z < 18) &&
      !(x > -10 && x < -3.55 && z > 12 && z < 25) && !(x > -11 && x < -7 && z > -1 && z < 2) &&
      canWalk(x, z) && !nearRoad(x, z, 3.3);
  }
  function plant(kind, x, z, scale, local) {
    if (!grove.has(kind)) grove.set(kind, []);
    const matrix = new T.Matrix4().makeRotationY(turn * rng()).scale(point(scale, scale, scale));
    matrix.setPosition(x, groundAt(x, z), z);
    const tint = new T.Color().setScalar(.78 + .41 * rng());
    grove.get(kind).push({ x, z, matrix, tint, local });
    if (kind === 'banana' || (!local && rng() > .11)) return;
    for (let i = 0; i < (local ? 10 : 4); i++) {
      const a = i * golden + x, r = .84 + rng() * 1.49, u = x + r * Math.cos(a), v = z + r * Math.sin(a);
      if (!clear(u, v) || (u > -4 && u < 6 && v > 17 && v < 29)) continue;
      const patch = i % 4 === 0 ? ferns.fiddlehead : ferns.woodFern;
      patch.push({ x: u, z: v, y: groundAt(u, v), scale: .61 + .53 * rng(), yaw: a });
    }
  }
  for (const [x, z, size, kind] of trunks) {
    const banyan = (x === 52 && z === 37) || (x === 1 && z === 19) || (x === 38 && z === 37) || x === -30;
    const bamboo = x === 28 || x === -4 || x === 62 || (x === 2 && z < 0) || (x === 40 && z < 0);
    if (kind === 'palm') plant('coconut', x, z, size / 9, true);
    else plant(banyan ? 'banyan' : bamboo ? 'bamboo' : 'mango', x, z, size, true);
  }
  for (const [x, z] of trees) {
    const k = rng();
    plant(k < .22 ? 'coconut' : k < .33 ? 'bamboo' : k < .42 ? 'banyan' : k < .5 ? 'banana' : 'mango',
      x, z, .87 + .64 * rng(), false);
  }
  for (const [x, z] of [[-12, -4], [22, -7], [-8, -7], [4, 14.5], [-22, 13], [36, 40], [radha[0]-5, radha[1]-3]]) {
    for (let i = 0; i < 3; i++) {
      const u = x + .62 * Math.cos(i * golden), v = z + .62 * Math.sin(i * golden);
      if (clear(u, v)) plant('banana', u, v, .69 + .48 * rng(), true);
    }
  }

  // Clumps share the instanced crowns. Keep the gate, bank path and farming plots open.
  for (const [x,z] of [[-27,16],[-14,29],[3,36],[21,34],[37,38],[56,21],[-27,-4],[29,-9],[-4,-15],[31,16],[-32,42],[12,42]]) {
    for (let i=0; i<10; i++) {
      const a = i*golden + x, r = i<3 ? 2.6 : 1.2 + rng()*2.6;
      const u = x + r*Math.cos(a), v = z + r*Math.sin(a);
      if (!clear(u,v) || (u > 4 && u < 19 && v < 33 && v > 10)) continue;
      plant(i<3 ? 'coconut' : 'banana',u,v,i<3 ? .89 + .46*rng() : .52 + .75*rng(),false);
    }
  }

  // Match WeedsJS's travelling wind front in the world frame after the instance transform.
  const flow = uniform(new T.Vector4()), gusts = uniform(1), p = positionLocal.xz.sub(flow.zw);
  const eddy = sin(p.y.mul(1.39).sub(p.x.mul(.28)));
  const front = sin(p.x.mul(1.29).add(p.y.mul(.52)).add(eddy.mul(1.26)));
  const breeze = sin(p.y.mul(2.43).sub(p.x.mul(1.82)).add(eddy.mul(.84)));
  const windForce = vec3(flow.x, 0, flow.y).mul(front.mul(.315).add(breeze.mul(.145)).mul(gusts).add(.51));
  const material = new T.MeshStandardNodeMaterial({ vertexColors: true, side: T.DoubleSide });
  material.positionNode = positionLocal.add(windForce.mul(attribute('bend', 'float')));
  const surfaces = [];
  specimens.traverse(part => {
    if (!part.isMesh) return;
    const { map, alphaTest } = part.material;
    const surface = new T.MeshStandardNodeMaterial({ map, alphaTest, vertexColors: true, side: T.DoubleSide });
    surface.positionNode = positionLocal.add(windForce.mul(positionLocal.y.max(0).mul(.019)));
    part.material = surface;
    part.castShadow = !mobile;
    part.receiveShadow = true;
    surfaces.push(surface);
  });
  // Retain the original bank and temple banyans with their fern-bearing roots.
  const orchard = ['neem', 'jackfruit', 'orchard'];
  let variety = 0;
  const batches = [];
  for (const [kind, sites] of grove) {
    for (const site of sites) {
      if (!site.local || kind === 'bamboo' || kind === 'banana') continue;
      if (kind === 'banyan' && (site.x === 1 || site.x === 52)) continue;
      const name = kind === 'coconut' ? 'palm' : kind === 'banyan' ? 'fig' : orchard[variety++ % orchard.length];
      const tree = specimens.getObjectByName(name).clone();
      tree.matrixAutoUpdate = false;
      const width = name === 'palm' ? .85 : .63;
      tree.matrix.copy(site.matrix).scale(point(width, 1, width));
      tree.name = `Rapeya · TreeGen · ${name}`;
      site.tree = tree;
      scene.add(tree);
    }
    function batch(geo, close, shadowOnly = false) {
      const mesh = new T.InstancedMesh(geo, material, sites.length);
      mesh.name = `Rapeya · ${kind} · ${close ? 'crown' : 'stand'}`;
      mesh.drawnSites = [];
      mesh.matrixAutoUpdate = false;
      if (shadowOnly) mesh.layers.set(1);
      mesh.frustumCulled = false;
      mesh.castShadow = close && !mobile;
      mesh.receiveShadow = close;
      scene.add(mesh);
      return mesh;
    }
    const crown = treeShape(kind, true);
    crown.geo.computeBoundingSphere();
    const near = batch(crown.geo, true);
    const hidden = mobile ? null : batch(crown.geo, true, true);
    const farShape = treeShape(kind, false);
    const far = batch(farShape.geo, false);
    for (const { shelves } of [crown, farShape]) {
      for (const site of sites) if (site.local && !site.tree) for (const ledge of shelves) {
        const { x, y, z } = ledge.clone().applyMatrix4(site.matrix);
        if (clear(x, z)) ferns.hartsTongue.push({ x, y, z, scale: .58 + rng() * .38, yaw: rng() * turn });
      }
    }
    batches.push({ sites, near, far, hidden, meshes: hidden ? [near, far, hidden] : [near, far] });
  }
  const last = point(Infinity, 0, 0), rotation = new T.Quaternion();
  const frustum = new T.Frustum(), clip = new T.Matrix4(), crown = new T.Sphere();
  let projectionScale = 0, lastRange;
  function stream() {
    const eye = camera.position, scale = camera.projectionMatrix.elements[0];
    if (lastRange === quality.range && last.distanceToSquared(eye) < 1 && rotation.angleTo(camera.quaternion) < .04 && scale === projectionScale) return;
    lastRange = quality.range;
    last.copy(eye);
    rotation.copy(camera.quaternion);
    projectionScale = scale;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem);
    const detail = (lastRange * (mobile ? 16 : 24)) ** 2;
    const horizon = (Math.max(lastRange, eye.y / 24) * (mobile ? 105 : 145)) ** 2;
    for (const { sites, near, far, hidden, meshes } of batches) {
      for (const mesh of meshes) mesh.count = 0;
      for (const site of sites) {
        const { x, z, matrix, tint } = site;
        const d = (eye.x - x) ** 2 + (eye.z - z) ** 2 + (eye.y - 4) ** 2;
        if (site.tree) {
          site.tree.visible = d < detail;
          syncVisibility(scene, site.tree);
          if (site.tree.visible) continue;
        }
        if (d > horizon) continue;
        let mesh = far;
        if (d < detail) {
          crown.copy(near.geometry.boundingSphere).applyMatrix4(matrix);
          // Allow for wind, one metre of travel and the turn between stream updates.
          crown.radius += 3 + .05 * Math.sqrt(d);
          mesh = frustum.intersectsSphere(crown) ? near : hidden;
          if (!mesh) continue;
        } else {
          crown.center.set(x,5,z);
          crown.radius = 10 + .05 * Math.sqrt(d);
          if (!frustum.intersectsSphere(crown)) continue;
        }
        const index = mesh.count++;
        if (mesh.drawnSites[index] === site) continue;
        mesh.drawnSites[index] = site;
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, tint);
        mesh.dirty = true;
      }
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0;
        if (!mesh.dirty) continue;
        mesh.dirty = false;
        for (const data of [mesh.instanceMatrix, mesh.instanceColor]) {
          data.clearUpdateRanges();
          data.addUpdateRange(0,mesh.count * data.itemSize);
          data.needsUpdate = true;
        }
      }
    }
  }

  const common = { contacts, quality: mobile ? 0 : 1, distance: mobile ? 9 : 14, standAt: mobile ? 4 : 6,
    seed: 615, windExposureAt: (x, z) => .52 + .19 * Math.cos(.45 * x - .32 * z) };
  // The trail bends between the pond and the cricket field, not across the fishing bank.
  layers.push(addField(createBiome({ ...common, biome: 'primeval', extent: 5.6, density: mobile ? .64 : 1,
    edgeAt: (x, z) => Math.abs(x - 1.25 - .59 * Math.sin(.74 * z + 1.36)) - .58,
    moistureAt: (x, z) => .64 + .16 * Math.sin(.73 * x + .37 * z) + .12 * Math.cos(.54 * z + .73),
    heightAt: (x, z) => groundAt(x + 1.8, z + 23),
    densityAt: (x, z) => x > -5.3 && x < 3.26 && canWalk(x + 1.8, z + 23) ? 1 - T.MathUtils.smoothstep(Math.hypot(x, z), 3.8, 5.6) : 0,
  }), 1.8, 23, 21));
  layers.push(addField(createBiome({ ...common, biome: 'woodland', flowers: 0, extent: 3.3, density: mobile ? .46 : .78,
    heightAt: (x, z) => groundAt(x + 52, z + 37),
    densityAt: (x, z) => clear(x + 52, z + 37) ? 1 - T.MathUtils.smoothstep(Math.hypot(x, z), 1.8, 3.3) : 0,
  }), 52, 37, 19));
  for (const [species, roots] of Object.entries(ferns)) {
    if (roots.length) layers.push(addField(createWildPlant({ ...common, species, roots }), 0, 0, 400));
  }
  const tints = {spring:0xf4ffdc,summer:0xffecba,monsoon:0xcaffde,autumn:0xffdb9e,winter:0xe4e7cf};
  let season;
  return {
    update(t, dt, sim) {
      stream();
      flow.value.set(wind.x, wind.z, wind.offsetX, wind.offsetZ);
      gusts.value = wind.gusts;
      material.roughness = .91 - .47 * sim.wet;
      material.color.setHex(tints[sim.climate]).multiplyScalar(1 - .13 * sim.wet);
      for (const surface of surfaces) {
        surface.roughness = material.roughness;
        surface.color.copy(material.color);
      }
      if (season !== sim.season) {
        season = sim.season;
        for (const layer of layers) {
          layer.setConditions({ season, maturity: season === 'spring' ? .32 : season === 'summer' ? .63 : .89 });
          layer.setGrowth(season === 'spring' ? .83 : season === 'winter' ? .74 : 1);
        }
      }
    },
  };
}
