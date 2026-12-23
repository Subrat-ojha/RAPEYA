import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import tankUrl from './assets/vehicles/tank.jpg';
import motorUrl from './assets/vehicles/motor.jpg';
import badgeUrl from './assets/vehicles/badge.jpg';
import { batch } from './rendering.js';
import { human, stride } from './human.js';

// Distances are metres from the axle midpoint, with the front pointing down -Z.
export const vehicles = {
  bike: { max: 15, accel: 6, axle: 0.72, side: 0, seat: 0.87 },
  scorpio: { max: 19, accel: 4.5, axle: 2.15, side: .92 },
  cycle: { max: 6, accel: 2.8, axle: 0.59, side: 0, seat: 0.94 },
  scooter: { max: 11, accel: 4.5, axle: 0.62, side: 0, seat: 0.84 },
  auto: { max: 9, accel: 3.4, axle: 0.88, side: 0.52, seat: 0.87 },
  tractor: { max: 5.5, accel: 2.3, axle: 0.94, side: 0.68, seat: 1.1 },
};
export const shirts = { blue: 0x2984e2, rust: 0xd95124, green: 0x15956a };

function joint(parent, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function createRider(sc) {
  const rig = human({ sh: shirts.blue, lg: 0x243149, sk: 0x995633 });
  const { g, hips, torso, head, legs, arm, other, el, otherElbow } = rig;
  g.name = 'Subrat Ojha';
  sc.add(g);
  const body = g.children.find((child) => child.isSkinnedMesh);
  const eyeHeight = hips.position.y + head.position.y * torso.scale.y;
  let phase = 0, lastSwim = 0, drive = 0;
  function swim(p) {
    const now = performance.now();
    const effort = Math.min(1, Math.max(Math.abs(p.speed) / 1.1, Math.abs(p.swimPitch)));
    drive += (effort - drive) * (1 - Math.exp((lastSwim - now) * 0.009));
    lastSwim = now;
    const beat = now * 0.004 + rig.ph;
    const reach = Math.cos(beat), pull = Math.sin(beat);
    const flutter = Math.sin(beat * 3), bend = Math.cos(beat * 3);
    const tilt = 0.14 + drive * (1.35 - p.swimPitch);
    // Pivot around the eyes so a dive doesn't move the head away from the camera.
    g.rotation.set(tilt, p.yaw + Math.PI, 0, 'YXZ');
    g.position.set(0, -eyeHeight, -head.position.z).applyQuaternion(g.quaternion);
    g.position.x += p.x;
    g.position.y += p.swimY + 0.025 * Math.sin(beat * 2);
    g.position.z += p.z;
    hips.position.set(0, 0.92, 0);
    hips.rotation.y = -0.09 * drive * reach;
    torso.rotation.set(0, -0.23 * drive * reach, 0);
    head.rotation.x = -0.14 - 0.78 * drive;
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, shoulder = i ? other : arm, elbow = i ? otherElbow : el;
      // Scull at rest; sweep out on recovery and pull close under the chest.
      const recovery = Math.max(0, -side * pull);
      shoulder.rotation.x = (1 - drive) * (-0.72 + 0.3 * pull) - drive * (1.56 + 1.43 * side * reach);
      shoulder.rotation.z = side * ((1 - drive) * (0.95 + 0.32 * reach) + drive * (0.18 + 1.06 * recovery));
      elbow.rotation.x = -0.16 - 0.7 * (1 - drive) - drive * pull * pull;
      const leg = legs[i];
      leg.rotation.set(-0.42 + 0.31 * drive + 0.24 * side * flutter, side * 0.24 * (1 - drive), 0);
      leg.knee.rotation.x = (0.87 - 0.62 * drive) * (1 - 0.72 * side * bend);
      leg.knee.foot.rotation.x = 0.36 + 0.64 * drive;
    }
  }
  function pose(p, y, lean, distance, jumping) {
    if (p.swimming || y < 0) body.layers.enable(2);
    else body.layers.disable(2);
    if (p.swimming) return swim(p);
    if (lastSwim) {
      arm.rotation.z = 0.14;
      other.rotation.z = -0.14;
      lastSwim = drive = 0;
    }
    g.position.set(p.x, y, p.z);
    g.rotation.set(0, p.yaw + Math.PI, -lean, 'YXZ');
    if (!p.riding) {
      const swing = stride(rig, Math.abs(distance), p.speed);
      arm.rotation.x = jumping ? -0.9 : swing - 0.12;
      other.rotation.x = jumping ? -0.9 : -swing - 0.12;
      el.rotation.x = otherElbow.rotation.x = -0.25 - Math.min(1, p.speed / 5) * 0.63;
      head.rotation.x = -torso.rotation.x;
      if (jumping)
        for (const leg of legs) {
          leg.rotation.x = -0.62;
          leg.knee.rotation.x = 1.12;
        }
      return;
    }
    phase += distance * 1.75;
    hips.position.y = vehicles[p.vehicle].seat + 0.085;
    hips.position.z = -0.16;
    hips.rotation.y = torso.rotation.y = 0;
    torso.rotation.x = 0.24;
    head.rotation.x = -0.2;
    arm.rotation.x = other.rotation.x = -1.27;
    el.rotation.x = otherElbow.rotation.x = -0.61;
    for (let i = 0; i < 2; i++) {
      const leg = legs[i],
        pedal = p.vehicle === 'cycle' ? (i ? -1 : 1) * Math.sin(phase) : 0;
      leg.rotation.x = -1.13 + 0.38 * pedal;
      leg.rotation.y = i ? -0.23 : 0.23;
      leg.knee.rotation.x = 1.39 - 0.52 * pedal;
      leg.knee.foot.rotation.x = -leg.rotation.x - leg.knee.rotation.x;
    }
  }
  return { mesh: g, pose, dress: (color) => rig.dress(shirts[color]) };
}

const box = new T.BoxGeometry(),
  oval = new T.SphereGeometry(0.5, 14, 9);
const black = 0x111419,
  steel = 0x8e9eaa,
  silver = 0xc8d4d9,
  gold = 0xffbc32,
  red = 0xc32b20;
const bikeFinishes = new Map();
function bikeFinish(url) {
  if (!bikeFinishes.has(url)) {
    const map = new T.TextureLoader().load(url);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    bikeFinishes.set(url, new T.MeshStandardMaterial({ map, roughness: 0.3 }));
  }
  return bikeFinishes.get(url);
}

export function makeVehicle(kind) {
  const root = new T.Group(),
    wheels = [],
    materials = new Map();
  const { axle, side, seat } = vehicles[kind];
  const bike = kind === 'bike',
    cycle = kind === 'cycle',
    tractor = kind === 'tractor',
    auto = kind === 'auto';
  const paint = tractor
    ? 0x267abb
    : auto
      ? gold
      : cycle
        ? 0x1caa8f
        : kind === 'scooter'
          ? 0x78cee7
          : red;
  root.name = kind;
  if (bike) {
    materials.set(black, new T.MeshStandardMaterial({ color: 0x020405, roughness: 0.39 }));
    materials.set(steel, new T.MeshStandardMaterial({ color: 0xb4c3ce, metalness: 0.44, roughness: 0.21 }));
  }
  function part(parent, geometry, color, x, y, z, w, h, d, tilt = 0) {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.52 }));
    const obj = new T.Mesh(geometry, materials.get(color));
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.x = tilt;
    parent.add(obj);
    return obj;
  }
  const block = (color, x, y, z, w, h, d, tilt) => part(root, box, color, x, y, z, w, h, d, tilt);
  const round = (color, x, y, z, w, h, d, tilt) => part(root, oval, color, x, y, z, w, h, d, tilt);
  function wheel(x, z, r, width) {
    const hub = joint(root, x, r, z),
      spin = joint(hub, 0, 0, 0);
    const ring = new T.TorusGeometry(r - width / 2, width / 2, 8, 28);
    part(spin, ring, black, 0, 0, 0, 1, 1, 1).rotation.y = Math.PI / 2;
    const rim = new T.TorusGeometry(r - width, 0.016, 5, 28);
    part(spin, rim, silver, 0, 0, 0, 1, 1, 1).rotation.y = Math.PI / 2;
    const spokes = bike ? 18 : 6;
    for (let i = 0; i < spokes; i++) {
      part(spin, box, steel, 0, 0, 0, bike ? 0.005 : 0.023, (r - width) * 2,
        bike ? 0.004 : cycle ? 0.009 : 0.026, (i * Math.PI) / spokes);
    }
    part(spin, oval, tractor ? gold : steel, 0, 0, 0, width * 1.4, r * 0.67, r * 0.67);
    if (tractor)
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10;
        part(spin, box, black, 0, r * Math.cos(a), r * Math.sin(a), width * 0.9, 0.065, 0.09, a);
      }
    wheels.push({ hub, spin, r, front: z < 0 });
  }
  const front = cycle ? 0.355 : tractor ? 0.39 : kind === 'bike' ? 0.34 : 0.28;
  const width = cycle ? 0.045 : tractor ? 0.23 : 0.135;
  for (const s of [-1, 1]) {
    if (tractor || s === 1) wheel(tractor ? side * s : 0, -axle, front, width);
    if (side || s === 1) wheel(s * side, axle, tractor ? 0.61 : front, tractor ? 0.33 : width);
  }
  if (!bike) block(black, 0, seat - 0.135, 0.22, 0.35, 0.13, cycle ? 0.3 : 0.65);
  block(steel, 0, seat + 0.2, -0.48, 0.73, 0.046, 0.046);
  for (const s of [-1, 1]) {
    block(black, s * 0.31, seat + 0.2, -0.48, 0.16, 0.063, 0.066);
    if (!tractor) {
      const h = seat + 0.2 - front;
      block(
        steel,
        s * 0.092,
        front + h / 2,
        -(axle + 0.48) / 2,
        0.038,
        Math.hypot(h, axle - 0.48),
        0.046,
        Math.atan2(axle - 0.48, h),
      );
    }
    if (!cycle && !tractor) {
      block(steel, s * 0.32, 1.18, -0.5, 0.019, 0.27, 0.019).rotation.z = -s * 0.35;
      round(silver, s * 0.375, 1.31, -0.5, 0.14, 0.1, 0.047);
    }
  }
  if (bike) {
    const enamel = 0x010a0b, leather = 0x07070a;
    function rounded(color, x, y, z, w, h, d, radius, tilt = 0) {
      return part(root, new RoundedBoxGeometry(w, h, d, 3, radius), color, x, y, z, 1, 1, 1, tilt);
    }
    function pipe(color, radius, points) {
      const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
      part(root, new T.TubeGeometry(path, 20, radius, 8), color, 0, 0, 0, 1, 1, 1);
    }
    // Taper the tank toward the saddle, retaining the wraparound enamel UVs.
    const tank = new T.SphereGeometry(1, 40, 24);
    const { position } = tank.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      position.setXYZ(i, x * (0.204 - z * 0.04), y * (0.152 - z * 0.027) - z * 0.04, z * 0.29);
    }
    tank.computeVertexNormals();
    const fuel = new T.Mesh(tank, bikeFinish(tankUrl));
    fuel.position.set(0, 0.853, -0.245);
    root.add(fuel);
    round(steel, 0, 1.012, -0.31, 0.094, 0.026, 0.094);
    rounded(leather, 0, 0.786, 0.146, 0.348, 0.142, 0.39, 0.07, -0.11);
    rounded(leather, 0, 0.826, 0.547, 0.316, 0.138, 0.37, 0.067);
    rounded(black, 0, 0.804, 0.556, 0.326, 0.154, 0.047, 0.022);
    rounded(enamel, 0, 0.584, 0.16, 0.365, 0.269, 0.35, 0.08);
    rounded(black, 0, 0.45, -0.166, 0.31, 0.4, 0.36, 0.075, -0.22);
    for (let i = 0; i < 9; i++) block(steel, 0, 0.49 + i * 0.025, -0.2, 0.34, 0.009, 0.25);
    round(steel, 0, 0.36, 0, 0.43, 0.32, 0.38);
    const engine = new T.CircleGeometry(0.133, 28);
    for (const s of [-1, 1]) {
      const casing = new T.Mesh(engine, bikeFinish(motorUrl));
      casing.position.set(s * 0.212, 0.36, 0);
      casing.rotation.y = s * Math.PI / 2;
      root.add(casing);
      pipe(black, 0.02, [[s * 0.13, 0.37, 0.72], [s * 0.14, 0.31, 0.21], [s * 0.14, 0.72, 0.4]]);
      pipe(steel, 0.022, [[s * 0.135, 0.34, 0.72], [s * 0.14, 0.68, 0.48]]);
      for (let i = 0; i < 9; i++)
        round(steel, s * 0.14, 0.38 + i * 0.026, 0.69 - i * 0.018, 0.069, 0.015, 0.072, -0.6);
      pipe(black, 0.018, [[s * 0.14, 0.68, -0.32], [s * 0.28, 0.57, -0.35],
        [s * 0.28, 0.29, -0.29], [s * 0.14, 0.27, -0.25]]);
      block(black, s * 0.22, 0.28, -0.08, 0.15, 0.053, 0.09);
      round(steel, s * 0.164, 0.573, 0.967, 0.092, 0.092, 0.12);
      round(0xe55204, s * 0.164, 0.573, 1.016, 0.083, 0.083, 0.044);
    }
    for (const z of [-axle, axle]) {
      const guard = new T.TorusGeometry(0.29, 0.086, 12, 36, 2.44);
      part(root, guard, enamel, 0, 0.339, z, 1, 1, 1).rotation.set(0, Math.PI / 2, 0.35);
    }
    pipe(steel, 0.035, [[0.13, 0.56, -0.29], [0.195, 0.25, -0.35], [0.2, 0.184, -0.18], [0.2, 0.22, 0.69]]);
    const muffler = new T.CylinderGeometry(0.058, 0.048, 0.68, 20);
    part(root, muffler, steel, 0.207, 0.24, 0.72, 1, 1, 1, 1.49);
    round(black, 0.207, 0.268, 1.06, 0.08, 0.08, 0.015);
    round(black, 0, 0.96, -0.605, 0.31, 0.3, 0.24);
    rounded(enamel, 0, 0.625, 0.88, 0.192, 0.084, 0.28, 0.04, 0.59);
    const lettering = new T.Mesh(new T.PlaneGeometry(0.113, 0.066), bikeFinish(badgeUrl));
    lettering.position.set(0, 0.725, 0.88);
    lettering.rotation.x = -0.98;
    root.add(lettering);
    round(steel, 0, 0.595, 0.991, 0.178, 0.178, 0.167);
  } else if (cycle) {
    block(paint, 0, 0.59, 0.12, 0.043, 0.63, 0.044, 0.19);
    block(paint, 0, 0.79, -0.16, 0.044, 0.044, 0.69, 0.09);
    block(paint, 0, 0.55, -0.2, 0.041, 0.041, 0.81, 0.73);
    block(steel, 0, 0.34, 0.34, 0.04, 0.04, 0.54);
    block(steel, 0, 0.57, 0.38, 0.04, 0.04, 0.65, 0.8);
    block(black, 0, 0.31, 0, 0.4, 0.04, 0.09);
  } else if (kind === 'scooter') {
    round(paint, 0, 0.53, 0.4, 0.56, 0.51, 0.96);
    block(paint, 0, 0.61, -0.49, 0.43, 0.77, 0.15, -0.15);
    block(black, 0, 0.26, -0.1, 0.5, 0.1, 0.82);
    round(paint, 0, 1, -0.54, 0.45, 0.24, 0.25);
  } else if (auto) {
    block(black, 0, 0.38, 0.09, 1.22, 0.17, 2.1);
    block(paint, 0, 0.77, -0.86, 1.23, 0.7, 0.35, -0.17);
    block(0x12442f, 0, 0.68, 0.95, 1.26, 0.58, 0.45);
    block(black, 0, 0.84, 0.72, 1.12, 0.2, 0.42);
    block(black, 0, 1.91, 0.07, 1.4, 0.13, 2.18);
    block(gold, 0, 1.84, 0.07, 1.41, 0.056, 2.19);
    for (const s of [-1, 1]) {
      block(black, s * 0.61, 1.33, -0.88, 0.068, 1.1, 0.069);
      block(black, s * 0.61, 1.31, 1, 0.108, 1.14, 0.12);
      block(gold, s * 0.6, 0.65, 0.53, 0.079, 0.43, 0.75);
    }
  } else {
    block(black, 0, 0.47, 0, 1.49, 0.14, 2);
    block(paint, 0, 0.86, -0.79, 0.86, 0.71, 1.22);
    block(black, 0, 0.86, -1.41, 0.64, 0.5, 0.049);
    for (let i = -3; i <= 3; i++) block(steel, i * 0.08, 0.86, -1.45, 0.019, 0.5, 0.035);
    block(black, 0.27, 1.41, -1.03, 0.094, 0.93, 0.094);
    block(black, 0, 0.78, 0.2, 0.32, 0.39, 0.32);
    for (const s of [-1, 1]) block(paint, s * side, 1.31, axle, 0.48, 0.082, 1.08);
  }
  if (!cycle) block(0xf8e9be, 0, bike ? 0.445 : 0.54, axle + 0.34, 0.27, 0.096, 0.025, 0.21);
  batch(root, new Set());
  const lamp = new T.Mesh(oval, new T.MeshBasicMaterial({ color: 0xffe6a1 }));
  lamp.scale.setScalar(cycle ? 0.095 : 0.215);
  lamp.position.set(0, cycle ? 1 : 0.96, tractor ? -1.46 : auto ? -1.08 : -axle);
  const tail = new T.Mesh(bike ? oval : box, new T.MeshBasicMaterial({ color: 0xaf1611 }));
  if (bike) {
    tail.scale.set(0.15, 0.15, 0.092);
    tail.position.set(0, 0.595, 1.048);
  } else {
    tail.scale.set(cycle ? 0.085 : 0.21, 0.079, 0.062);
    tail.position.set(0, cycle ? 0.8 : 0.705, cycle ? 0.28 : auto ? 1.18 : axle + 0.17);
  }
  root.add(lamp, tail);
  return { root, wheels, tail };
}

export function createRide(sc) {
  const rider = createRider(sc),
    garage = new Map(),
    vehicle = new T.Group();
  const beam = new T.SpotLight(0xffe1a8, 0, 18, 0.41, 0.55, 1.2);
  beam.position.set(0, 1, -1.1);
  beam.target.position.set(0, 0, -8);
  // Reparenting the light changes Three's shader cache key for every lit material.
  const headlight = new T.Group();
  headlight.add(beam, beam.target);
  sc.add(vehicle, headlight);
  let model;
  function select(kind) {
    if (model) vehicle.remove(model.root);
    if (!kind) {
      model = null;
      return;
    }
    if (!garage.has(kind)) garage.set(kind, makeVehicle(kind));
    model = garage.get(kind);
    vehicle.add(model.root);
  }
  function update(p, y, distance, steering, braking, jumping, visible, mounted) {
    const current = mounted ?? model;
    const root = mounted ? mounted.root : vehicle;
    let lean = 0;
    if (p.riding) {
      if (!vehicles[p.vehicle].side) lean = steering * Math.min(0.23, p.speed * 0.035);
      root.position.set(p.x, y, p.z);
      root.rotation.set(0, p.yaw, lean, 'YXZ');
      headlight.position.copy(root.position);
      headlight.quaternion.copy(root.quaternion);
      for (const { hub, spin, front, r } of current.wheels) {
        if (front) hub.rotation.y = -steering * 0.39;
        spin.rotation.x -= distance / r;
      }
    }
    current?.tail.material.color.setHex(braking ? 0xff4227 : p.riding ? 0xe81910 : 0x75130a);
    beam.intensity = p.riding && vehicle.visible ? (p.vehicle === 'cycle' ? 0.8 : 3.5) : 0;
    rider.mesh.visible = visible && p.vehicle !== 'scorpio';
    if (!rider.mesh.visible) return;
    rider.pose(p, y, lean, distance, jumping);
  }
  return { vehicle, dress: rider.dress, select, update };
}
