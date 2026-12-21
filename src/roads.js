import * as T from 'three';
import { radha, world } from './geography.js';

const lane = (...pixels) => pixels.map(([u, v]) => world(u, v));

// Repeated points are shared junctions. The three world-space anchors meet the shop road.
export const roads = [
  // Western approach and the lanes between the two rows of houses.
  [
    [40, 9.5],
    ...lane(
      [323, 480],
      [300, 468],
      [269, 457],
      [234, 447],
      [201, 435],
      [158, 417],
      [126, 403],
      [101, 386],
      [67, 374],
      [38, 354],
      [4, 341],
    ),
  ],
  lane([158, 417], [151, 447], [137, 474], [129, 509], [115, 540], [96, 571], [79, 618], [49, 650]),
  lane(
    [7, 493],
    [39, 507],
    [75, 519],
    [115, 540],
    [149, 556],
    [175, 565],
    [207, 554],
    [235, 548],
    [262, 532],
  ),
  lane([175, 565], [182, 595], [213, 613], [230, 620], [247, 655], [279, 679], [310, 688]),
  lane([300, 468], [286, 482], [273, 510], [262, 532], [246, 557], [238, 588], [230, 620]),

  // Around the back of Shiv Mandir, clear of the courtyard and the narrow pond bank.
  lane(
    [300, 468],
    [308, 454],
    [315, 438],
    [321, 418],
    [333, 400],
    [347, 397],
    [363, 408],
    [365, 423],
    [362, 441],
  ),
  // The lane passes south of Basudeb Gadi and Padmabati Niwas.
  [
    ...lane([363, 408], [360, 393], [375, 366], [390, 359]),
    [34, 70], [24, 69], [15, 70], [0, 70],
    ...lane([542, 390], [558, 408]),
  ],

  // Basudeb Gadi Mandira, Ratnakar Hati and the northern bend.
  [[15, 70], ...lane(
    [469, 330],
    [484, 304],
    [502, 278],
    [512, 254],
    [530, 215],
    [537, 194],
    [539, 166],
    [534, 148],
    [523, 131],
    [499, 116],
    [467, 94],
    [451, 70],
    [436, 43],
    [429, 9],
  )],
  [[34, 70], [35, 75], ...lane(
    [398, 326],
    [387, 313],
    [397, 286],
    [409, 264],
    [414, 221],
    [440, 229],
    [456, 232],
    [489, 245],
    [512, 254],
  )],
  lane([456, 232], [459, 210], [467, 192], [492, 198], [513, 205], [530, 215]),
  lane(
    [530, 215],
    [558, 225],
    [578, 233],
    [609, 221],
    [630, 219],
    [653, 234],
    [684, 242],
    [712, 238],
    [730, 226],
    [740, 198],
    [750, 171],
    [787, 171],
    [829, 170],
    [858, 163],
  ),

  // Eastern loop.
  [
    [-25, 6.6], ...lane([518, 531], [530, 505]),
    [-30, 32.5], [-24, 36], [-24, 42], [-26.4, 46], [-26.4, 55],
    ...lane([555, 429], [558, 408]),
  ],
  // Follow the bank to the Radhakrishna forecourt.
  [[5, 9.4], [3.5, 16], [3.45, 22], [5.65, 25.6], [9, 27.6], [radha[0], radha[1] - 4.7]],
  lane(
    [558, 408],
    [586, 375],
    [607, 380],
    [649, 399],
    [675, 416],
    [675, 440],
    [669, 470],
    [655, 511],
    [649, 536],
  ),
  [[-30, 32.5], ...lane(
    [561, 495],
    [581, 515],
    [609, 530],
    [649, 536],
    [644, 559],
    [616, 579],
    [597, 586],
    [581, 591],
    [575, 611],
  )],

  // Narendra Nivas and the southern cross-village lane.
  [
    [-38, 2.4],
    ...lane(
      [540, 588],
      [556, 603],
      [575, 611],
      [573, 637],
      [590, 649],
      [605, 658],
      [617, 681],
      [636, 701],
      [657, 717],
      [675, 732],
    ),
  ],
  lane(
    [262, 532],
    [284, 550],
    [305, 565],
    [332, 577],
    [354, 588],
    [372, 604],
    [389, 623],
    [412, 630],
    [462, 620],
    [492, 634],
    [514, 645],
    [542, 651],
    [573, 637],
  ),
];

function dust() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const g = canvas.getContext('2d');
  const soil = g.createLinearGradient(0, 0, 256, 0);
  for (const [u, color] of [
    [0, '#423c29'],
    [0.08, '#6b573f'],
    [0.18, '#836b51'],
    [0.32, '#927b61'],
  ]) {
    soil.addColorStop(u, color);
    soil.addColorStop(1 - u, color);
  }
  soil.addColorStop(0.5, '#80684e');
  g.fillStyle = soil;
  g.fillRect(0, 0, 256, 512);
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6500; i++) {
    const size = 1 + random() ** 5 * 4;
    g.fillStyle = random() < 0.5 ? '#f6d69a35' : '#2b221a38';
    g.fillRect(random() * 256, random() * 512, size, size * (0.6 + random()));
  }
  // Wheel ruts and loose grit are baked into the road, not drawn as extra meshes.
  for (let y = 0; y < 512; y++) {
    const bend = 3 * Math.sin(y * Math.PI / 128) + Math.sin(y * Math.PI / 32);
    for (const x of [78,178]) {
      const centre = x + bend + random()*2;
      const width = 10 + random()*6;
      g.fillStyle = '#321e1226';
      g.fillRect(centre-width/2,y,width,1);
      g.fillStyle = '#f9dfae32';
      g.fillRect(centre+width/2,y,2+random()*3,1);
    }
    for (let i=0;i<22;i++) {
      g.fillStyle = random() < .45 ? '#37271749' : '#fee3b43d';
      g.fillRect(random()*256,y,random()*2,1);
    }
  }
  // Ragged, tileable margins let the ground show through the shoulders.
  for (let y = 0; y < 512; y++) {
    const a = (y * Math.PI) / 256;
    g.clearRect(0, y, 6 + 4 * Math.sin(3 * a) + random() * 7, 1);
    g.clearRect(256, y, -6 - 4 * Math.cos(5 * a) - random() * 7, 1);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function addRoads({ sc, roads }) {
  const positions = [],
    uv = [],
    indices = [];
  for (const path of roads) {
    let distance = 0;
    for (let i = 0; i < path.length; i++) {
      const [x, z] = path[i];
      const [ax, az] = path[i - 1] || path[i];
      const [bx, bz] = path[i + 1] || path[i];
      const dx = bx - ax,
        dz = bz - az;
      const scale = 2.25 / Math.hypot(dx, dz);
      distance += Math.hypot(x - ax, z - az);
      const n = positions.length / 3;
      // One crowned ribbon per path, so the verges slope under crossing lanes.
      positions.push(
        x + dz * scale,
        0.012,
        z - dx * scale,
        x,
        0.038,
        z,
        x - dz * scale,
        0.012,
        z + dx * scale,
      );
      const v = distance / 9;
      uv.push(0, v, 0.5, v, 1, v);
      if (i) {
        indices.push(n - 3, n - 2, n, n - 2, n + 1, n);
        indices.push(n - 2, n - 1, n + 1, n - 1, n + 2, n + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const lanes = new T.Mesh(g, new T.MeshStandardMaterial({ map: dust(), roughness: 1, alphaTest: 0.5 }));
  lanes.receiveShadow = true;
  sc.add(lanes);
  return lanes.material;
}
