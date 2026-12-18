import * as T from 'three';
export const R = new T.WebGLRenderer({ powerPreference: 'high-performance' });
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
// The shop light stays cached; the celestial light refreshes as its angle changes.
R.shadowMap.autoUpdate = false;
R.shadowMap.needsUpdate = true;
R.domElement.addEventListener('webglcontextrestored', () => {
  R.shadowMap.needsUpdate = true;
  sc.traverse((o) => {
    if (o.castShadow && o.shadow) o.shadow.needsUpdate = true;
  });
});
R.toneMapping = T.ACESFilmicToneMapping;
R.toneMappingExposure = 1.2;
R.outputEncoding = T.sRGBEncoding;
document.body.appendChild(R.domElement);
export const sc = new T.Scene();
sc.background = new T.Color(0x070d1f);
sc.fog = new T.FogExp2(0x0a1226, 0.013);
export const cam = new T.PerspectiveCamera(55, 1, 0.1, 1200);
let quality = 1,
  sampleStart = 0,
  frames = 0;
function rs() {
  const ratio =
    Math.min(devicePixelRatio, 1.5, Math.sqrt(1920000 / (innerWidth * innerHeight))) * quality;
  R.setDrawingBufferSize(innerWidth, innerHeight, ratio);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = innerWidth < innerHeight ? 72 : 55;
  cam.updateProjectionMatrix();
  sampleStart = frames = 0;
}
export function adapt(ms) {
  if (!sampleStart) {
    sampleStart = ms;
    return;
  }
  const elapsed = ms - sampleStart;
  frames++;
  if (elapsed < 1500) return;
  const frameTime = elapsed / frames;
  const next =
    frameTime > 23
      ? Math.max(0.6, quality - 0.2)
      : frameTime < 17.5
        ? Math.min(1, quality + 0.1)
        : quality;
  sampleStart = ms;
  frames = 0;
  if (next !== quality) {
    quality = next;
    rs();
  }
}
addEventListener('resize', rs);
rs();
document.addEventListener('visibilitychange', () => {
  sampleStart = frames = 0;
});
export function trackShadows(light) {
  const { shadow, target } = light;
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = 0.035;
  sc.add(target);
  const focus = new T.Vector3(), lastDirection = new T.Vector3();
  return (direction, canopy) => {
    // Snap the cache to neighbourhoods, not to each footstep.
    cam.getWorldDirection(focus);
    focus.multiplyScalar(Math.min(90, cam.position.y / Math.max(0.3, -focus.y))).add(cam.position);
    focus.set(Math.round(focus.x / 20) * 20, 0, Math.round(focus.z / 20) * 20);
    if (!target.position.equals(focus) || lastDirection.distanceToSquared(direction) > 0.00004 ||
        canopy !== lastCanopy) {
      lastDirection.copy(direction);
      lastCanopy = canopy;
      target.position.copy(focus);
      R.shadowMap.needsUpdate = true;
    }
    light.position.copy(target.position).addScaledVector(direction, 94);
  };
}
let lastCanopy;
const cl = T.MathUtils.clamp;
export const patches = [],
  foliage = [];
const frustum = new T.Frustum(),
  viewProjection = new T.Matrix4();
export function updateVegetation() {
  cam.updateMatrixWorld();
  frustum.setFromProjectionMatrix(
    viewProjection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  );
  for (const { grass, bounds, total } of patches) {
    grass.visible = frustum.intersectsSphere(bounds);
    if (!grass.visible) continue;
    const distance = cam.position.distanceTo(bounds.center);
    grass.count = Math.ceil(total * cl((14 * quality) / distance, 0.08, 1));
  }
  for (const { im, bounds, total } of foliage) {
    // Include off-camera trees when populating the cached shadow maps.
    im.visible = R.shadowMap.needsUpdate || frustum.intersectsSphere(bounds);
    if (im.visible)
      im.count = Math.ceil(total * cl(22 / cam.position.distanceTo(bounds.center), 0.35, 1));
  }
}
// Merge rigid parts in parent space, preserving moving joints and local culling.
export function batch(parent, moving) {
  const groups = new Map();
  for (const o of parent.children) {
    if (o.children.length) batch(o, moving);
    const m = o.material;
    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      o.children.length ||
      moving.has(o) ||
      !o.visible ||
      !m.isMeshStandardMaterial ||
      m.map ||
      m.transparent ||
      m.vertexColors
    )
      continue;
    const key = [
      Math.round(o.position.x / 12),
      Math.round(o.position.z / 12),
      m.flatShading,
      m.roughness,
      m.metalness,
      m.emissive.getHex(),
      m.emissiveIntensity,
      m.side,
      o.castShadow,
      o.receiveShadow,
    ].join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  }
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    let vertices = 0,
      indices = 0;
    for (const { geometry: g } of parts) {
      vertices += g.attributes.position.count;
      indices += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(vertices * 3),
      norm = new Float32Array(vertices * 3),
      color = new Float32Array(vertices * 3);
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let base = 0,
      offset = 0;
    for (const o of parts) {
      o.updateMatrix();
      const g = o.geometry,
        { position, normal } = g.attributes;
      pos.set(position.array, base * 3);
      norm.set(normal.array, base * 3);
      const end = (base + position.count) * 3;
      new T.BufferAttribute(pos.subarray(base * 3, end), 3).applyMatrix4(o.matrix);
      new T.BufferAttribute(norm.subarray(base * 3, end), 3).applyNormalMatrix(
        new T.Matrix3().getNormalMatrix(o.matrix),
      );
      for (let j = base * 3; j < end; j += 3) o.material.color.toArray(color, j);
      const count = g.index ? g.index.count : position.count;
      for (let j = 0; j < count; j++) index[offset++] = base + (g.index ? g.index.array[j] : j);
      base += position.count;
      parent.remove(o);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(norm, 3));
    g.setAttribute('color', new T.BufferAttribute(color, 3));
    g.setIndex(new T.BufferAttribute(index, 1));
    const first = parts[0],
      m = first.material.clone();
    m.color.setHex(0xffffff);
    m.vertexColors = true;
    const merged = new T.Mesh(g, m);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    parent.add(merged);
  }
}
