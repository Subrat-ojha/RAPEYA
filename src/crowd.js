import * as T from 'three';
import { createCommunity } from './social.js';
import { gesture } from './gestures.js';

// One draw for all the people on the outlying lanes. Their rigs share the
// foreground villagers' joint layout, but use much simpler silhouettes.
export function createCrowd(sc, roads, canWalk) {
  const segments = [];
  for (const road of roads)
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) segments.push([a, b]);
    }
  const rigs = [],
    parts = [],
    colors = [];
  function joint(parent, x, y, z) {
    const obj = new T.Object3D();
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function part(parent, x, y, z, w, h, d, color) {
    const obj = joint(parent, x, y, z);
    obj.scale.set(w, h, d);
    parts.push(obj);
    colors.push(color);
  }
  for (let i = 0; i < 42 && segments.length; i++) {
    const route = segments[Math.floor(((Math.floor(i / 3) + 0.5) * segments.length) / 14)];
    const [a, b] = route;
    const u = 0.5 + ((i % 3) - 1) * Math.min(0.21, 1.3 / Math.hypot(b[0] - a[0], b[1] - a[1]));
    const x = a[0] + (b[0] - a[0]) * u,
      z = a[1] + (b[1] - a[1]) * u;
    if (!canWalk(x, z)) continue;
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(0.91 + (i % 5) * 0.034);
    const shirt = [0xb84c24, 0x208979, 0xcfa62e, 0x46789f, 0xc1556d, 0xe6d9bf, 0x8561a8][i % 7];
    const skin = [0x914d30, 0x723b21, 0x9b603c, 0x60341e][i % 4];
    const pants = [0x3e302a, 0xd6c8b3, 0x1b3852, 0x7a293b][i % 4];
    const head = joint(g, 0, 1.61, 0);
    part(g, 0, 1.16, 0, 0.46, 0.73, 0.31, shirt);
    part(head, 0, 0, 0, 0.26, 0.32, 0.255, skin);
    part(head, 0, 0.092, -0.033, 0.28, 0.2, 0.259, 0x180f0c);
    part(head, 0, -0.008, 0.119, 0.056, 0.071, 0.064, skin);
    for (const s of [-1, 1]) part(head, s * 0.046, 0.018, 0.119, 0.035, 0.025, 0.026, 0x151112);
    const legs = [],
      arms = [],
      elbows = [];
    for (const s of [1, -1]) {
      const arm = joint(g, s * 0.22, 1.39, 0),
        elbow = joint(arm, 0, -0.3, 0);
      const leg = joint(g, s * 0.1, 0.9, 0);
      part(arm, 0, -0.145, 0, 0.145, 0.38, 0.15, shirt);
      part(elbow, 0, -0.136, 0, 0.1, 0.36, 0.11, skin);
      part(leg, 0, -0.4, 0, 0.206, 0.94, 0.22, pants);
      part(leg, 0, -0.835, 0.044, 0.16, 0.1, 0.29, 0x2e221c);
      legs.push(leg);
      arms.push(arm);
      elbows.push(elbow);
    }
    rigs.push({
      g,
      head,
      legs,
      arm: arms[0],
      other: arms[1],
      el: elbows[0],
      otherElbow: elbows[1],
      ph: i * 0.75,
      route,
    });
  }
  const bodies = new T.InstancedMesh(
    new T.SphereGeometry(0.5, 7, 5),
    new T.MeshLambertMaterial(),
    parts.length,
  );
  const tint = new T.Color();
  colors.forEach((c, i) => bodies.setColorAt(i, tint.setHex(c)));
  bodies.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sc.add(bodies);
  const group = createCommunity(rigs, canWalk);
  return (dt, day, camera, t) => {
    group.update(dt, day, camera);
    bodies.visible = camera.y < 120;
    if (!bodies.visible) return;
    for (const a of group.locals) {
      gesture(a, t, dt);
      a.p.g.updateMatrixWorld();
    }
    for (let i = 0; i < parts.length; i++) bodies.setMatrixAt(i, parts[i].matrixWorld);
    bodies.instanceMatrix.needsUpdate = true;
  };
}
