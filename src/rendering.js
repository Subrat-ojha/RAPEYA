import * as T from 'three/webgpu';
import { settings } from './fieldPanel.js';
import { loading } from './loading.js';
import { detail, selectDetail } from './quality.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
export const R = new T.WebGPURenderer({
  powerPreference: 'high-performance', forceWebGL: new URLSearchParams(location.search).has('gl'),
});
loading(1, 'Starting graphics…');
await R.init();
const textures = new KTX2Loader().detectSupport(R).setWorkerLimit(2);
export const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(textures);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFShadowMap;
R.domElement.addEventListener('webglcontextrestored', () => {
  sc.traverse((o) => {
    if (o.castShadow && o.shadow) o.shadow.needsUpdate = true;
  });
});
R.outputColorSpace = T.SRGBColorSpace;
document.body.appendChild(R.domElement);
export const sc = new T.Scene();
// The world origin never moves. Don't force every static descendant dirty each frame.
sc.matrixAutoUpdate = false;
sc.background = new T.Color(0x070d1f);
sc.fog = new T.FogExp2(0x0a1226, 0.013);
export const cam = new T.PerspectiveCamera(55, 1, 0.1, 1200);
const frameRate = document.getElementById('frameRate');
let quality = 1, mode = settings.graphics, slowSamples = 0,
  sampleStart = 0,
  frames = 0;
function rs() {
  selectDetail(mode, quality);
  const budget = mode === 'eco' ? 810000 : mode === 'detail' ? 2073600 : 1440000;
  const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(budget/(innerWidth*innerHeight))) * quality;
  if (R.domElement.width !== Math.floor(innerWidth*ratio) || R.domElement.height !== Math.floor(innerHeight*ratio))
    R.setDrawingBufferSize(innerWidth,innerHeight,ratio);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = innerWidth < innerHeight ? 72 : 55;
  cam.updateProjectionMatrix();
  sampleStart = frames = 0;
}
export function adapt(ms) {
  if (mode !== settings.graphics) {
    mode = settings.graphics;
    quality = mode === 'eco' ? .8 : 1;
    slowSamples = 0;
    rs();
  }
  if (!sampleStart) {
    sampleStart = ms;
    return;
  }
  const elapsed = ms - sampleStart;
  frames++;
  if (elapsed < 900) return;
  const frameTime = elapsed / frames;
  frameRate.textContent = `${Math.round(1000/frameTime)} FPS · ${R.domElement.width} × ${R.domElement.height}`;
  sampleStart = ms;
  frames = 0;
  if (mode === 'detail') return;
  // A single shader compile during a camera jump shouldn't blur a stationary scene.
  const slow = frameTime > (mode === 'eco' ? 19 : 22);
  slowSamples = slow ? Math.max(0, slowSamples) + 1 :
    frameTime < 17.5 ? Math.min(0, slowSamples) - 1 : 0;
  const floor = mode === 'eco' ? .55 : .67;
  const next = slowSamples >= 2 ? Math.max(floor,quality-.12) :
    slowSamples <= -4 ? Math.min(1,quality+.08) : quality;
  if (next !== quality) {
    quality = next;
    slowSamples = 0;
    rs();
  }
}
addEventListener('resize', rs);
rs();
document.addEventListener('visibilitychange', () => {
  sampleStart = frames = slowSamples = 0;
});
export function trackShadows(light) {
  const { shadow, target } = light;
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = 0.035;
  shadow.autoUpdate = false;
  sc.add(target);
  const focus = new T.Vector3(), lastDirection = new T.Vector3();
  return (direction, canopy) => {
    // Snap the cache to neighbourhoods, not to each footstep.
    cam.getWorldDirection(focus);
    focus.multiplyScalar(Math.min(90, cam.position.y / Math.max(0.3, -focus.y))).add(cam.position);
    focus.set(Math.round(focus.x / 20) * 20, 0, Math.round(focus.z / 20) * 20);
    if (shadow.mapSize.x !== detail.shadow || !target.position.equals(focus) ||
        lastDirection.distanceToSquared(direction) > detail.sunStep || canopy !== lastCanopy) {
      shadow.mapSize.setScalar(detail.shadow);
      lastDirection.copy(direction);
      lastCanopy = canopy;
      target.position.copy(focus);
      shadow.needsUpdate = true;
    }
    light.position.copy(target.position).addScaledVector(direction, 94);
  };
}
let lastCanopy;
// Merge rigid parts in parent space, preserving moving joints and local culling.
export function batch(parent, moving, cellSize = 12) {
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
      ((m.map || m.bumpMap) && !o.geometry.attributes.uv) ||
      m.transparent ||
      m.vertexColors
    )
      continue;
    const key = [
      Math.round(o.position.x / cellSize),
      Math.round(o.position.z / cellSize),
      m.map || m.bumpMap ? m.id : '',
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
    const first = parts[0], material = first.material;
    const textured = material.map || material.bumpMap;
    const pos = new Float32Array(vertices * 3),
      norm = new Float32Array(vertices * 3),
      uv = textured ? new Float32Array(vertices * 2) : null,
      color = textured ? null : new Float32Array(vertices * 3);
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
      if (uv) uv.set(g.attributes.uv.array, base * 2);
      else for (let j = base * 3; j < end; j += 3) o.material.color.toArray(color, j);
      const count = g.index ? g.index.count : position.count;
      for (let j = 0; j < count; j++) index[offset++] = base + (g.index ? g.index.array[j] : j);
      base += position.count;
      parent.remove(o);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(norm, 3));
    g.setIndex(new T.BufferAttribute(index, 1));
    const m = textured ? material : material.clone();
    if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    else {
      g.setAttribute('color', new T.BufferAttribute(color, 3));
      m.color.setHex(0xffffff);
      m.vertexColors = true;
    }
    const merged = new T.Mesh(g, m);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    // Parts were baked in parent space. Their parent may still animate.
    merged.matrixAutoUpdate = false;
    // Static bindings would keep the old WebGPU depth texture after a shadow resize.
    merged.static = parent === sc && !textured && !merged.receiveShadow;
    parent.add(merged);
  }
}
