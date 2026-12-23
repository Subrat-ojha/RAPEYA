import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import rear from './assets/vehicles/scorpio-back.jpg';
import side from './assets/vehicles/scorpio-side.jpg';
import alloy from './assets/vehicles/alloy.jpg';

export function createScorpio() {
  const car = new T.Group();
  const wheels = [];
  car.name = 'Mahindra Scorpio · Susama Niwas parking';
  const loader = new T.TextureLoader();
  function photo(url) {
    const map = loader.load(url);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshStandardMaterial({
      map, roughness: 0.46, side: T.DoubleSide, emissiveMap: map, emissive: 0x393227,
    });
  }
  const paint = new T.MeshStandardMaterial({ color: 0xe8e3d5, roughness: .29, metalness: .12 });
  const dark = new T.MeshStandardMaterial({ color: 0x050608 });
  const chrome = new T.MeshStandardMaterial({ color: 0xc0cad0, metalness: 0.45, roughness: 0.22 });
  const glass = new T.MeshStandardMaterial({ color: 0x233643, roughness: .13, metalness: .28 });
  const lens = new T.MeshStandardMaterial({ color: 0x96a8b5, emissive: 0x20252b, roughness: .12 });
  const seat = new T.MeshStandardMaterial({ color: 0x433c35, roughness: .86 });
  const windscreen = new T.MeshStandardMaterial({
    color: 0x628095, transparent: true, opacity: .38, roughness: .17, depthWrite: false,
  });
  const amber = new T.MeshStandardMaterial({ color: 0xe49535, emissive: 0x763600 });
  function add(geometry, material, x = 0, y = 0, z = 0) {
    const part = new T.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = part.receiveShadow = true;
    car.add(part);
    return part;
  }
  const panel = (mat, x, y, z, w, h, d, r) =>
    add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);

  // Height, half-width, nose and tail. Keep the photographed panels on the body as it tapers.
  const rows = [
    [0.36, 0.83, -2.12, 2.13], [0.47, 0.91, -2.18, 2.19],
    [0.69, 0.92, -2.19, 2.18], [0.8, 0.9, -2.17, 2.14],
    [1.08, 0.92, -2.14, 2.14], [1.17, 0.88, -2.06, 2.13],
    [1.22, 0.86, -1.19, 2.12], [1.76, 0.78, -0.73, 2.01],
    [1.87, 0.75, -0.63, 1.98], [1.91, 0.68, -0.55, 1.95],
  ];
  function skin(material, edge) {
    const positions = [], uv = [], faces = [];
    for (const row of rows) {
      const [y] = row, start = positions.length / 3;
      const points = edge(...row);
      for (const [x, z, u] of points) {
        const n = positions.length / 3;
        positions.push(x, y, z);
        uv.push(u, (y - 0.36) / 1.55);
        if (start && n > start) {
          const below = n - points.length;
          faces.push(below - 1, below, n, below - 1, n, n - 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    g.computeVertexNormals();
    add(g, material);
  }
  skin(photo(rear), (y, w, nose, tail) => [
    [-w, tail - 0.09, 0], [-w * 0.88, tail, 0.065], [0, tail + 0.015, 0.5],
    [w * 0.88, tail, 0.935], [w, tail - 0.09, 1],
  ]);
  const doors = photo(side), rims = photo(alloy);
  const wheel = new T.CylinderGeometry(0.385, 0.385, 0.23, 40);
  const rim = new T.CircleGeometry(0.244, 32);
  const tail = add(new T.BoxGeometry(.84, .034, .04), new T.MeshBasicMaterial({color: 0x75130a}), 0, 1.81, 2.105);
  const badge = new T.SphereGeometry(1, 20, 12);
  function oval(mat, x, y, z, w, h, d) {
    const part = add(badge, mat, x, y, z);
    part.scale.set(w, h, d);
    return part;
  }
  for (const s of [-1, 1]) {
    skin(doors, (y, w, nose, tail) => [
      [s * w, nose, Math.max(0, (nose + 2.19) / 4.28)], [s * w, tail - 0.09, 1],
    ]);
    panel(dark, s * 0.67, 1.955, 0.69, 0.055, 0.065, 2.6, 0.025);
    for (const z of [-0.45, 0.74, 1.82]) panel(dark, s * 0.67, 1.92, z, 0.07, 0.09, 0.17, 0.025);
    panel(paint, s * 0.94, 1.31, -1.03, 0.22, 0.15, 0.14, 0.05);
    panel(dark, s * 0.89, 0.31, -0.1, 0.16, 0.08, 1.86, 0.03);
    for (const z of [-1.42, 1.31]) {
      const hub = new T.Group(), spin = new T.Group();
      hub.position.set(s * .845, .385, z);
      car.add(hub);
      hub.add(spin);
      const tyre = new T.Mesh(wheel, dark), alloyFace = new T.Mesh(rim, rims);
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = tyre.receiveShadow = true;
      alloyFace.position.x = s * .119;
      alloyFace.rotation.y = s * Math.PI / 2;
      spin.add(tyre, alloyFace);
      wheels.push({ hub, spin, front: z < 0, r: .385 });
      const arch = new T.TorusGeometry(0.43, 0.052, 8, 28, Math.PI);
      add(arch, paint, s * 0.92, 0.38, z).rotation.y = Math.PI / 2;
    }
    panel(dark, s*.69, .946, -2.155, .425, .254, .125, .055);
    panel(chrome, s*.686, .95, -2.21, .397, .215, .045, .022);
    for (const x of [.59, .757]) {
      oval(glass, s*x, .95, -2.234, .084, .088, .018);
      oval(lens, s*x, .95, -2.245, .073, .068, .025);
      if (x < .7) oval(glass, s*x, .95, -2.266, .037, .037, .011);
      oval(chrome, s*x-.018, .975, -2.275, .023, .009, .006);
    }
    panel(amber, s*.859, .95, -2.228, .033, .151, .028, .012);
    panel(dark, s*.694, .577, -2.213, .31, .185, .081, .04);
    oval(chrome, s*.705, .577, -2.257, .082, .082, .018);
    oval(lens, s*.705, .577, -2.27, .06, .06, .016);
    panel(paint, s*.795, 1.51, -.945, .088, .852, .115, .036).rotation.x = .7;
    panel(seat, s*.402, 1.084, -.035, .54, .72, .17, .08).rotation.x = .1;
    panel(seat, s*.402, 1.55, .012, .304, .234, .166, .074);
    panel(dark, s*.441, 1.799, -.652, .451, .104, .039, .019);
    panel(paint, s*.615, 1.202, -1.662, .115, .034, .862, .016);
    panel(dark, s*.346, 1.254, -1.223, .594, .017, .02, .007).rotation.z = .045;
    panel(chrome, s*.955, .283, -.064, .053, .039, 1.824, .019);
    panel(tail.material, s*.86, .955, 2.129, .084, .318, .085, .034);
  }
  panel(paint, 0, 1.865, 0.68, 1.5, 0.1, 2.68, 0.05);
  panel(paint, 0, 1.89, 2.005, 1.55, 0.085, 0.22, 0.04);
  panel(chrome, 0, 0.345, 2.225, 1.79, 0.074, 0.076, 0.036);
  panel(dark, 0, 0.38, 0, 1.64, 0.18, 4.19, 0.06);
  panel(paint, 0, 0.76, -1.69, 1.76, 0.87, 0.96, 0.09);
  panel(dark, 0, 1.18, -.963, 1.62, .146, .49, .061);
  panel(dark, 0, 1.45, 1.88, 1.59, .788, .065, .03);
  panel(dark, 0, 1.681, -.713, .235, .068, .056, .022);
  add(new T.TorusGeometry(.176, .018, 8, 32), dark, -.405, 1.302, -.69).rotation.x = -.38;
  panel(windscreen, 0, 1.51, -.95, 1.59, .82, .022, .01).rotation.x = .7;
  panel(paint, 0, 1.158, -1.674, 1.755, .102, .985, .05);
  panel(paint, 0, 1.217, -1.663, .777, .113, .585, .055).rotation.x = -.072;
  panel(dark, 0, 1.243, -1.949, .655, .056, .049, .023);
  panel(paint, 0, .594, -2.114, 1.825, .391, .245, .094);
  panel(dark, 0, .557, -2.228, .996, .211, .059, .029);
  for (const y of [.49,.543,.596]) panel(chrome, 0, y, -2.26, .937, .009, .012, .004);
  panel(chrome, 0, .931, -2.2, 1.012, .361, .089, .044);
  panel(dark, 0, .926, -2.244, .96, .301, .049, .024);
  for (let i = -3; i <= 3; i++) {
    panel(chrome, i*.133, .946, -2.275, .064, .259, .038, .018);
    panel(dark, i*.133, .918, -2.294, .029, .204, .012, .006);
  }
  oval(chrome, 0, .98, -2.303, .119, .067, .022);
  oval(dark, 0, .98, -2.321, .099, .052, .009);
  for (let i = -1; i <= 1; i++)
    panel(chrome, i*.045, .98, -2.332, .02, .085, .012, .006).rotation.z = -.5;
  panel(dark, 0, .706, -2.252, .553, .138, .044, .012);
  panel(paint, 0, .706, -2.277, .518, .11, .016, .007);
  return { root: car, wheels, tail };
}
