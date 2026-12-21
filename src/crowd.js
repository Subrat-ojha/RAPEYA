import { human } from './human.js';
import { createCommunity } from './social.js';
import { gesture } from './gestures.js';

const names = [
  'Dilip', 'Nandini', 'Soumya', 'Mamata', 'Prakash', 'Asha', 'Sarat',
  'Smita', 'Deepak', 'Puja', 'Rabi', 'Sasmita', 'Bikash', 'Barsha',
  'Tapan', 'Sangeeta', 'Nirmal', 'Anjali', 'Satya', 'Bina', 'Ashok',
  'Lipi', 'Chandan', 'Kabita', 'Ajit', 'Rina', 'Ranjan', 'Jyoti',
  'Deba', 'Supriya', 'Prabir', 'Rashmi', 'Madan', 'Sunita', 'Nikhil',
  'Nisha', 'Rajesh', 'Meera', 'Sanjay', 'Geeta', 'Kuna', 'Ipsita',
];
const jobs = ['farmer', 'vendor', 'student', 'teacher', 'farmer', 'tailor', 'student'];

// Share wardrobe geometry, but give each pedestrian independent joints.
export function createCrowd(sc, roads, canWalk) {
  const segments = [];
  for (const road of roads)
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) segments.push([a, b]);
    }
  const rigs = [];
  const outfits = [0xb84c24, 0x208979, 0xcfa62e, 0x46789f, 0xc1556d, 0xe6d9bf, 0x8561a8].map(
    (sh, i) => ({
      sh,
      sk: [0x914d30, 0x723b21, 0x9b603c, 0x60341e][i % 4],
      lg: [0x3e302a, 0xd6c8b3, 0x1b3852, 0x7a293b][i % 4],
      w: i % 2,
    }),
  );
  const households = Math.min(names.length / 3, segments.length);
  for (let i = 0; i < households * 3; i++) {
    const route = segments[Math.floor(((Math.floor(i / 3) + 0.5) * segments.length) / households)];
    const [a, b] = route;
    const u = 0.5 + ((i % 3) - 1) * Math.min(0.21, 1.3 / Math.hypot(b[0] - a[0], b[1] - a[1]));
    const x = a[0] + (b[0] - a[0]) * u,
      z = a[1] + (b[1] - a[1]) * u;
    if (!canWalk(x, z)) continue;
    const job = jobs[i % jobs.length], child = job === 'student';
    const p = human({ ...outfits[i % outfits.length], variant: i, child });
    p.g.name = names[i];
    p.g.position.set(x, 0, z);
    p.g.scale.setScalar((child ? 0.74 : 0.91) + (i % 5) * 0.034);
    p.job = job;
    p.slot = i % 3;
    p.route = route;
    p.ph = i * 0.75;
    sc.add(p.g);
    rigs.push(p);
  }
  const group = createCommunity(rigs, canWalk);
  function updateCrowd(dt, sim, camera, t, inView) {
    group.update(dt, sim, camera);
    for (const a of group.locals) {
      const distanceSq = a.pos.distanceToSquared(camera);
      a.p.g.visible = a.action !== 'sleep' && distanceSq < 65 * 65;
      // Keep routines running, but don't traverse distant skeletons every frame.
      if (!a.p.g.visible || !inView(a.p)) {
        a.p.g.removeFromParent();
        continue;
      }
      if (!a.p.g.parent) sc.add(a.p.g);
      gesture(a, t, dt, distanceSq);
    }
  }
  updateCrowd.locals = group.locals;
  return updateCrowd;
}
