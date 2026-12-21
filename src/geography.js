import * as T from 'three';
import { homeX } from './housePlan.js';

// Similarity transform from the 997 x 733 reference, anchored on Susama Niwas
// and Rapeya Shiv Mandir. The outlying footprints are estimates, not parcel data.
export function world(u, v) {
  return [12 - 0.3656 * (u - 401) - 0.1366 * (v - 535), 0.1366 * (u - 401) - 0.3656 * (v - 535)];
}
// The closer 937 × 727 map uses different pixels. Match the home pin (344,487)
// and the tip of the Shiv Mandir marker (232,298) without stretching either axis.
export const shiv = [47, 29];
const dx = 232 - 344, dy = 298 - 487, span = dx*dx + dy*dy;
const a = ((shiv[0] - homeX)*dx + shiv[1]*dy) / span;
const b = (shiv[1]*dx - (shiv[0] - homeX)*dy) / span;
function localPin(u, v) {
  return [homeX + a*(u-344) - b*(v-487), b*(u-344) + a*(v-487)];
}
// Looking out of Susama Niwas, +Z is forward and -X is right.
export const radha = [homeX - 4.5, 32.5];
export const gramadebati = localPin(235, 354);
export const basudeb = localPin(409, 80);
export const padmabati = localPin(499, 105);
export const neighbourhood = localPin(468, 363);
export const northAngle = Math.atan2(-b, a);
export const north = world(445, 169);
export const south = world(625, 669);
export const mapCenter = world(498, 366);

export const roofs = [
  [428, 24],
  [463, 41],
  [516, 79],
  [547, 91],
  [594, 100],
  [615, 96],
  [453, 83],
  [417, 126],
  [472, 193],
  [498, 206],
  [400, 210],
  [409, 244],
  [434, 251],
  [465, 263],
  [539, 244],
  [562, 267],
  [522, 290],
  [480, 301],
  [493, 327],
  [514, 335],
  [560, 322],
  [593, 341],
  [629, 365],
  [652, 394],
  [674, 420],
  [620, 483],
  [615, 517],
  [567, 530],
  [566, 570],
  [548, 603],
  [563, 642],
  [605, 660],
  [643, 695],
  [680, 710],
  [528, 692],
  [455, 596],
  [325, 641],
  [245, 690],
  [288, 610],
  [195, 613],
  [145, 588],
  [110, 549],
  [76, 578],
  [44, 540],
  [30, 475],
  [85, 480],
  [130, 473],
  [161, 450],
  [191, 415],
  [125, 393],
  [72, 361],
  [29, 350],
  [55, 409],
  [268, 412],
  [305, 365],
  [186, 298],
];

export function addSettlements(sc, obstacles, nearRoad, containsWater) {
  const parts = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), roofs.length * 12);
  const transform = new T.Object3D(),
    tint = new T.Color();
  let count = 0;
  function block(x, y, z, w, h, d, color, tilt = 0) {
    transform.position.set(x, y, z);
    transform.rotation.x = tilt;
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    parts.setMatrixAt(count, transform.matrix);
    parts.setColorAt(count++, tint.setHex(color));
  }
  for (const [i, uv] of roofs.entries()) {
    const [x, z] = world(...uv),
      w = 5 + (i % 4),
      d = 4.8 + ((i * 7) % 3),
      h = 2.8 + (i % 3) * 0.45;
    if (
      containsWater(x, z) ||
      obstacles.some(
        ([a, b, c, e]) => Math.abs(a - x) < (w + c) / 2 + 0.4 && Math.abs(b - z) < (d + e) / 2 + 0.4,
      )
    )
      continue;
    if (nearRoad(x, z, Math.max(w, d) / 2 + 1.4)) continue;
    obstacles.push([x, z, w, d]);
    const roof = [0x933f29, 0x6a716b, 0x9d7552, 0x56677b][i % 4];
    const wall = [0xe8c69c, 0x9ab4b4, 0xce9164, 0xdac698, 0xb7a49a][i % 5];
    block(x, h / 2, z, w, h, d, wall);
    block(x, 0.18, z, w + 0.55, 0.36, d + 0.6, 0x665446);
    if (i % 3) {
      for (const side of [-1, 1])
        block(x, h + d * 0.09, z + side * d * 0.25, w + 0.65, 0.22, d * 0.54 + 0.55, roof, side * 0.36);
    } else block(x, h, z, w + 0.6, 0.26, d + 0.6, roof);
    const face = z > 45 ? -1 : 1;
    block(x, 1.15, z + face * d * 0.5, 1.05, 2, 0.12, 0x452e21);
    block(x, 0.18, z + face * (d * 0.5 + 0.4), 1.65, 0.36, 1.1, 0x95816a);
    for (const side of [-1, 1]) {
      block(x + side * w * 0.32, 1.65, z + face * d * 0.5, 1.1, 1.05, 0.14, 0x202b2b);
      block(x + side * w * 0.32, 2.25, z + face * (d * 0.5 + 0.16), 1.42, 0.12, 0.55, roof);
      block(x + side * w * 0.5, 1.65, z, 0.12, 1.12, 1.4, 0x293536);
    }
  }
  parts.count = count;
  parts.userData.pickable = true;
  sc.add(parts);
}
