import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import rear from './assets/vehicles/scorpio-back.jpg';
import side from './assets/vehicles/scorpio-side.jpg';
import alloy from './assets/vehicles/alloy.jpg';

export function createScorpio() {
  const car = new T.Group();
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
  const paint = new T.MeshStandardMaterial({ color: 0xddd4bc, roughness: 0.38 });
  const dark = new T.MeshStandardMaterial({ color: 0x050608 });
  const chrome = new T.MeshStandardMaterial({ color: 0xc0cad0, metalness: 0.45, roughness: 0.22 });
  const glass = new T.MeshStandardMaterial({ color: 0x0a1820, roughness: 0.13 });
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
  for (const s of [-1, 1]) {
    skin(doors, (y, w, nose, tail) => [
      [s * w, nose, Math.max(0, (nose + 2.19) / 4.28)], [s * w, tail - 0.09, 1],
    ]);
    panel(dark, s * 0.67, 1.955, 0.69, 0.055, 0.065, 2.6, 0.025);
    for (const z of [-0.45, 0.74, 1.82]) panel(dark, s * 0.67, 1.92, z, 0.07, 0.09, 0.17, 0.025);
    panel(paint, s * 0.94, 1.31, -1.03, 0.22, 0.15, 0.14, 0.05);
    panel(dark, s * 0.89, 0.31, -0.1, 0.16, 0.08, 1.86, 0.03);
    for (const z of [-1.42, 1.31]) {
      add(wheel, dark, s * 0.845, 0.385, z).rotation.z = Math.PI / 2;
      add(rim, rims, s * 0.964, 0.385, z).rotation.y = s * Math.PI / 2;
      const arch = new T.TorusGeometry(0.43, 0.048, 8, 28, Math.PI);
      add(arch, paint, s * 0.92, 0.38, z).rotation.y = Math.PI / 2;
    }
    panel(chrome, s * 0.64, 0.96, -2.16, 0.4, 0.19, 0.1, 0.04);
  }
  panel(paint, 0, 1.865, 0.68, 1.5, 0.1, 2.68, 0.05);
  panel(paint, 0, 1.89, 2.005, 1.55, 0.085, 0.22, 0.04);
  panel(chrome, 0, 0.345, 2.225, 1.79, 0.074, 0.076, 0.036);
  panel(dark, 0, 0.38, 0, 1.64, 0.18, 4.19, 0.06);
  panel(paint, 0, 0.76, -1.69, 1.76, 0.87, 0.96, 0.09);
  panel(glass, 0, 1.51, -0.95, 1.59, 0.82, 0.065, 0.03).rotation.x = 0.7;
  panel(dark, 0, 0.91, -2.18, 0.9, 0.34, 0.035, 0.015);
  for (let i = -3; i <= 3; i++) panel(chrome, i * 0.12, 0.91, -2.21, 0.038, 0.31, 0.03, 0.012);
  return car;
}
