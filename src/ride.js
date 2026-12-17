import * as T from 'three';
import { batch } from './rendering.js';

// Distances are metres from the axle midpoint, with the front pointing down -Z.
export const vehicles = {
  bike: { max: 15, accel: 6, axle: 0.72, side: 0, seat: 0.87 },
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

// All of Subrat's moving parts share a draw call. Joints are local to the hips.
function createRider(sc) {
  const hips = new T.Group(),
    torso = joint(hips, 0, 0, 0),
    head = joint(torso, 0, 0.71, 0),
    skin = 0x985332,
    hair = 0x130d0b,
    pants = 0x17253c,
    parts = [],
    colors = [],
    sleeves = [],
    limbs = [];
  function ball(parent, color, x, y, z, w, h, d) {
    const part = joint(parent, x, y, z);
    part.scale.set(w, h, d);
    if (color === shirts.blue) sleeves.push(parts.length);
    parts.push(part);
    colors.push(color);
  }
  ball(hips, pants, 0, 0, 0, 0.2, 0.12, 0.14);
  ball(torso, shirts.blue, 0, 0.28, 0, 0.23, 0.37, 0.16);
  ball(torso, shirts.blue, 0, 0.1, 0, 0.21, 0.16, 0.15);
  ball(torso, skin, 0, 0.55, 0, 0.078, 0.12, 0.08);
  ball(torso, 0xece0cc, 0, 0.54, 0, 0.12, 0.035, 0.11);
  ball(head, skin, 0, 0, 0, 0.138, 0.175, 0.143);
  ball(head, hair, 0, 0.105, 0.014, 0.154, 0.104, 0.158);
  ball(head, hair, 0, 0.04, 0.082, 0.14, 0.127, 0.08);
  ball(head, skin, 0, -0.02, -0.13, 0.024, 0.031, 0.03);
  ball(head, hair, 0, -0.062, -0.127, 0.061, 0.014, 0.015);
  for (const s of [-1, 1]) {
    ball(head, hair, s * 0.054, 0.014, -0.13, 0.018, 0.012, 0.01);
    ball(head, skin, s * 0.133, 0, 0, 0.03, 0.047, 0.031);
    const arm = joint(torso, s * 0.215, 0.47, 0),
      elbow = joint(arm, 0, -0.31, 0),
      leg = joint(hips, s * 0.105, 0, 0),
      knee = joint(leg, 0, -0.43, 0);
    ball(arm, shirts.blue, 0, -0.105, 0, 0.085, 0.19, 0.094);
    ball(arm, skin, 0, -0.26, 0, 0.059, 0.12, 0.062);
    ball(elbow, skin, 0, -0.14, 0, 0.056, 0.19, 0.061);
    ball(elbow, skin, 0, -0.32, 0, 0.056, 0.083, 0.052);
    ball(leg, pants, 0, -0.2, 0, 0.098, 0.28, 0.107);
    ball(knee, pants, 0, -0.19, 0, 0.078, 0.26, 0.083);
    ball(knee, hair, 0, -0.417, -0.05, 0.077, 0.058, 0.143);
    ball(knee, 0xe0d3b6, 0, -0.455, -0.05, 0.075, 0.02, 0.14);
    limbs.push({ s, arm, elbow, leg, knee });
  }
  const mesh = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 7),
    new T.MeshLambertMaterial(),
    parts.length,
  );
  mesh.name = 'Subrat Ojha';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const tint = new T.Color();
  colors.forEach((c, i) => mesh.setColorAt(i, tint.setHex(c)));
  sc.add(mesh);
  function dress(color) {
    for (const i of sleeves) mesh.setColorAt(i, tint.setHex(shirts[color]));
    mesh.instanceColor.needsUpdate = true;
  }
  function pose(p, y, lean, phase, jumping) {
    const seated = p.riding,
      cycling = seated && p.vehicle === 'cycle';
    const stride = Math.min(1, p.speed / 3),
      swing = stride * Math.sin(phase);
    hips.position.set(
      0,
      seated ? vehicles[p.vehicle].seat : 0.91 + Math.abs(swing) * 0.045,
      seated ? 0.16 : 0,
    );
    torso.rotation.x = seated ? -0.21 : -stride * 0.11;
    head.rotation.x = -torso.rotation.x;
    for (const { s, arm, elbow, leg, knee } of limbs) {
      const step = s * swing;
      arm.rotation.set(seated ? 1.08 : jumping ? 0.9 : -0.5 * step, 0, s * (jumping ? 0.75 : 0.12));
      elbow.rotation.x = seated ? 0.91 : 0.22 + stride * 0.4;
      leg.position.x = s * (seated ? 0.185 : 0.105);
      leg.rotation.x = seated
        ? 1.02 + (cycling ? 0.39 * s * Math.sin(phase) : 0)
        : jumping
          ? 0.65
          : step * 0.62;
      knee.rotation.x = seated
        ? -1.34 + (cycling ? 0.5 * s * Math.cos(phase) : 0)
        : jumping
          ? -1.05
          : -Math.max(0, -step) * 0.78;
    }
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.set(0, p.yaw, lean, 'YXZ');
    hips.updateMatrixWorld();
    for (let i = 0; i < parts.length; i++) mesh.setMatrixAt(i, parts[i].matrixWorld);
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, pose, dress };
}

const box = new T.BoxGeometry(),
  oval = new T.SphereGeometry(0.5, 14, 9);
const black = 0x111419,
  steel = 0x8e9eaa,
  silver = 0xc8d4d9,
  gold = 0xffbc32,
  red = 0xc32b20;
function makeVehicle(kind) {
  const root = new T.Group(),
    wheels = [],
    materials = new Map();
  const { axle, side, seat } = vehicles[kind];
  const cycle = kind === 'cycle',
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
    for (let i = 0; i < 6; i++) {
      part(spin, box, steel, 0, 0, 0, 0.023, (r - width) * 2, cycle ? 0.009 : 0.026, (i * Math.PI) / 6);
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
  block(black, 0, seat - 0.135, 0.22, 0.35, 0.13, cycle ? 0.3 : 0.65);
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
  if (kind === 'bike') {
    // Tank, pinstripes, finned cylinder, exhaust and double rear suspension.
    round(paint, 0, 0.81, -0.245, 0.48, 0.36, 0.66, -0.19);
    round(gold, 0, 0.83, -0.24, 0.486, 0.064, 0.61, -0.19);
    round(steel, 0, 0.986, -0.26, 0.105, 0.042, 0.105);
    block(red, 0, 0.65, 0.38, 0.32, 0.16, 0.89);
    block(black, 0, 0.41, -0.15, 0.32, 0.33, 0.49, -0.23);
    for (let i = 0; i < 5; i++) block(steel, 0, 0.43 + i * 0.047, -0.23, 0.36, 0.018, 0.27);
    round(steel, 0, 0.37, 0.03, 0.42, 0.32, 0.33);
    block(steel, 0.205, 0.25, 0.36, 0.111, 0.11, 1.12, -0.09);
    block(black, 0.205, 0.3, 0.93, 0.085, 0.083, 0.02);
    for (const s of [-1, 1]) {
      block(steel, s * 0.122, 0.34, 0.38, 0.046, 0.057, 0.72);
      block(steel, s * 0.138, 0.52, 0.61, 0.055, 0.45, 0.055, -0.52);
      block(black, s * 0.22, 0.28, -0.08, 0.15, 0.053, 0.09);
      block(gold, s * 0.17, 0.7, 0.85, 0.065, 0.068, 0.072);
    }
    round(red, 0, 0.7, -0.71, 0.21, 0.077, 0.52);
    round(black, 0, 0.96, -0.605, 0.31, 0.3, 0.24);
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
  if (!cycle) block(0xf8e9be, 0, 0.54, axle + 0.34, 0.27, 0.096, 0.025, 0.21);
  batch(root, new Set());
  const lamp = new T.Mesh(oval, new T.MeshBasicMaterial({ color: 0xffe6a1 }));
  lamp.scale.setScalar(cycle ? 0.095 : 0.215);
  lamp.position.set(0, cycle ? 1 : 0.96, tractor ? -1.46 : auto ? -1.08 : -axle);
  const tail = new T.Mesh(box, new T.MeshBasicMaterial({ color: 0xaf1611 }));
  tail.scale.set(cycle ? 0.085 : 0.21, 0.079, 0.062);
  tail.position.set(0, cycle ? 0.8 : 0.705, cycle ? 0.28 : auto ? 1.18 : axle + 0.17);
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
  vehicle.add(beam, beam.target);
  sc.add(vehicle);
  let model,
    phase = 0;
  function select(kind) {
    if (model) vehicle.remove(model.root);
    if (!garage.has(kind)) garage.set(kind, makeVehicle(kind));
    model = garage.get(kind);
    vehicle.add(model.root);
  }
  function update(p, y, distance, steering, braking, jumping, visible) {
    let lean = 0;
    if (p.riding) {
      if (!vehicles[p.vehicle].side) lean = steering * Math.min(0.23, p.speed * 0.035);
      vehicle.position.set(p.x, y, p.z);
      vehicle.rotation.set(0, p.yaw, lean, 'YXZ');
      for (const { hub, spin, front, r } of model.wheels) {
        if (front) hub.rotation.y = -steering * 0.39;
        spin.rotation.x -= distance / r;
      }
    }
    model.tail.material.color.setHex(braking ? 0xff4227 : p.riding ? 0xe81910 : 0x75130a);
    beam.intensity = p.riding ? (p.vehicle === 'cycle' ? 0.8 : 3.5) : 0;
    rider.mesh.visible = visible;
    if (!visible) return;
    phase += distance * (p.riding ? 1.75 : 2.8);
    rider.pose(p, y, lean, phase, jumping);
  }
  return { vehicle, dress: rider.dress, select, update };
}
