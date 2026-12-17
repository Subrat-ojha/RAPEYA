import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SkeletonUtils } from 'three/examples/jsm/utils/SkeletonUtils.js';
import villagerUrl from './assets/villager.glb?url&inline';
import altUrl from './assets/villager-alt.glb?url&inline';
import womanUrl from './assets/villager-woman.glb?url&inline';
import clipsUrl from './assets/villager-clips.glb?url&inline';
import { R } from './rendering.js';
import { retargetClips, poseClip } from './retarget.js';

// Realistic skinned villagers replace the blocky procedural pedestrians and
// scene people. Meshy/Mixamo-style rigs share joint names, so the CC0 animation
// set is retargeted onto each character skeleton at load time (see retarget.js).
const TARGET_HEIGHT = 1.74;
const ANISOTROPY = Math.min(8, R.capabilities.getMaxAnisotropy());

const CLIPS = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  retreat: 'Run',
  wave: 'Big_Wave_Hello',
  chat: 'Talk_with_Hands_Open',
  dance: 'Jazz_Hands',
  fight: 'Finger_Wag_No',
  sell: 'Talk_Passionately',
  eat: 'Scheming_Hand_Rub',
  rest: 'Idle',
  fish: 'Idle',
  watch: 'Idle',
};

// Shirt recolors keep skin, hair and trousers untouched so the two CC0
// character meshes read as a diverse crowd around the village.
const RECOLOR = {
  camper: {
    fast: (r, g, b) => r > 40 && r > g * 1.3 && r > b * 1.3 && g < 140,
    match: (h, s, l) => s > 0.32 && l < 0.78 && (h < 0.06 || h > 0.94),
    variants: [
      [0, 1, 1], // original red flannel
      [0.58, 0.95, 1.05], // blue
      [0.36, 0.9, 0.95], // green
      [0.1, 1.05, 1.08], // mustard/orange
      [0.78, 0.9, 1.0], // purple
      [0.48, 0.9, 1.0], // teal
      [0.02, 0.85, 1.05], // maroon
      [0.62, 0.75, 1.15], // indigo
    ],
  },
  alt: {
    fast: (r, g, b) => b > r + 10 && b > g + 3 && r + g + b < 330,
    match: (h, s, l) => s > 0.22 && l < 0.34 && h > 0.52 && h < 0.72,
    variants: [
      [0, 1, 1], // original navy
      [0.02, 0.85, 1.1], // maroon
      [0.34, 0.8, 1.1], // forest green
      [0.1, 0.85, 1.12], // ochre
      [0.76, 0.8, 1.05], // violet
      [0.5, 0.8, 1.05], // teal
      [0.22, 0.8, 1.08], // olive
      [0.92, 0.85, 1.1], // crimson
    ],
  },
  woman: {
    applyAll: true,
    fast: (r, g, b) => r > 110 && g > 90 && b < 140 && r > b * 1.6 && g > b * 1.3,
    match: (h, s, l) => s > 0.42 && l > 0.28 && h > 0.09 && h < 0.24,
    variants: [
      [0.16, 0.55, 0.72], // muted olive
      [0.03, 0.6, 0.78], // rust
      [0.58, 0.5, 0.65], // indigo
      [0.08, 0.45, 0.62], // earth brown
      [0.45, 0.4, 0.62], // teal grey
    ],
  },
};

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h, s, l) {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
    p = 2 * l - q;
  const hue = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)];
}

function makeVariantTexture(source, rule, [hue, satMul, lightMul]) {
  const img = source.image;
  if (!img || typeof document === 'undefined' || !img.width) return source;
  try {
    const w = Math.min(1024, img.width),
      h = Math.min(1024, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      if (!rule.fast(r, g, b)) continue;
      const [oh, os, ol] = rgbToHsl(r / 255, g / 255, b / 255);
      if (!rule.match(oh, os, ol)) continue;
      const [nr, ng, nb] = hslToRgb(hue, Math.min(1, os * satMul), Math.min(1, ol * lightMul));
      data[i] = nr * 255;
      data[i + 1] = ng * 255;
      data[i + 2] = nb * 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const tex = new T.CanvasTexture(canvas);
    tex.flipY = source.flipY;
    tex.encoding = T.sRGBEncoding;
    tex.wrapS = source.wrapS;
    tex.wrapT = source.wrapT;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.anisotropy = ANISOTROPY;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return source;
  }
}

function cleanMaterial(material) {
  if (!material || !material.isMeshStandardMaterial) return material;
  // The alt model ships with its albedo also bound as an emissive map, which
  // makes it glow flat like an unlit sticker. Keep the lighting physical.
  if (material.emissiveMap) material.emissiveMap = null;
  if (material.emissive) material.emissive.setRGB(0, 0, 0);
  material.emissiveIntensity = 0;
  // The auto-rigged meshes contain inverted patches; keep both sides so the
  // outer skin stays closed instead of showing interior faces.
  material.side = T.DoubleSide;
  material.metalness = 0;
  material.roughness = material.roughnessMap ? 1 : 0.78;
  material.flatShading = false;
  for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
    const texture = material[key];
    if (!texture) continue;
    texture.anisotropy = ANISOTROPY;
    texture.minFilter = texture.minFilter || T.LinearMipmapLinearFilter;
    texture.magFilter = texture.magFilter || T.LinearFilter;
    if (key === 'map') texture.encoding = T.sRGBEncoding;
    texture.needsUpdate = true;
  }
  material.needsUpdate = true;
  return material;
}

let blobTexture;
function getBlobTexture() {
  if (blobTexture) return blobTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.33)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  blobTexture = new T.CanvasTexture(canvas);
  blobTexture.needsUpdate = true;
  return blobTexture;
}

function loadGLB(url) {
  return new Promise((resolve, reject) => new GLTFLoader().load(url, resolve, undefined, reject));
}

const axisX = (a) => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a);
const axisZ = (a) => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a);

function makeSitClip(model) {
  // Seated on a verandah bench: thighs forward, shins down, forearms on lap.
  const thigh = axisX(-Math.PI / 2).toArray();
  const rest = [0, 0, 0, 1];
  const arm = (side) =>
    axisX(-0.3)
      .multiply(axisZ(side * 1.25))
      .toArray();
  const fore = (side) =>
    axisX(-1.15)
      .multiply(axisZ(side * 1.25))
      .toArray();
  return poseClip(model.scene, 'Sit', {
    rotations: {
      LeftUpLeg: thigh,
      RightUpLeg: thigh,
      LeftLeg: rest,
      RightLeg: rest,
      LeftArm: arm(-1),
      RightArm: arm(1),
      LeftForeArm: fore(-1),
      RightForeArm: fore(1),
      Head: axisX(-0.08).toArray(),
    },
    hipsOffset: [0, -0.44, 0],
  });
}

function buildCharacter(gltf, clipSources, rule) {
  const baseMaterials = new Set();
  let height = 1.78,
    minY = 0;
  gltf.scene.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = false;
      o.receiveShadow = true;
      o.frustumCulled = false;
      if (o.material) {
        if (Array.isArray(o.material)) o.material = o.material.map(cleanMaterial);
        else o.material = cleanMaterial(o.material);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) baseMaterials.add(m);
      }
    }
    if (o.isSkinnedMesh && o.geometry) {
      o.geometry.computeBoundingBox();
      const box = o.geometry.boundingBox;
      if (box) {
        const h = box.max.y - box.min.y;
        if (h > 0.5 && h < 3) height = h;
        minY = box.min.y;
      }
    }
  });

  const clips = new Map();
  // Character's own clips (Walk/Run on the camper, SambaDance on the woman)
  // keep native quality.
  for (const clip of gltf.animations || [])
    if (clip.duration > 0.1) clips.set(clip.name, clip);
  // Retarget shared CC0 locomotion and gesture clips onto this skeleton.
  for (const source of Array.isArray(clipSources) ? clipSources : [clipSources]) {
    const retargeted = retargetClips(source.scene, source.animations || [], gltf.scene);
    for (const clip of retargeted) clips.set(clip.name, clip);
  }
  if (!clips.has('Idle')) {
    const fallback = clips.get('Walk') || clips.get('Run') || (gltf.animations || [])[0] || null;
    if (fallback) clips.set('Idle', fallback);
  }
  if (!clips.has('Sit')) clips.set('Sit', makeSitClip(gltf));

  const variantMaps = (rule?.variants || [[0, 1, 1]]).map((variant, index) => {
    const map = new Map();
    for (const material of baseMaterials) {
      const clone = material.clone();
      if (material.map) {
        clone.map =
          rule?.applyAll || index > 0
            ? makeVariantTexture(material.map, rule, variant)
            : material.map;
        clone.map.anisotropy = ANISOTROPY;
      }
      map.set(material, clone);
    }
    return map;
  });

  return { scene: gltf.scene, clips, variantMaps, height, minY };
}

function staticClip(person, index) {
  if (person.path) return 'Walk';
  if (person.sit || person.act === 'rest') return 'Sit';
  if (person.cook) return index % 2 ? 'Scheming_Hand_Rub' : 'Talk_with_Right_Hand_Open';
  if (person.act === 'sweep') return 'Talk_with_Right_Hand_Open';
  if (person.act === 'water') return 'Scheming_Hand_Rub';
  if (person.act === 'pray') return 'Idle';
  return index % 4 === 1 ? 'Talk_with_Right_Hand_Open' : 'Idle';
}

function createRig(person, model, variantIndex, index) {
  const root = SkeletonUtils.clone(model.scene);
  root.traverse((o) => {
    if (!(o.isMesh || o.isSkinnedMesh)) return;
    o.castShadow = false;
    o.receiveShadow = true;
    o.frustumCulled = false;
    const swap = model.variantMaps[variantIndex % model.variantMaps.length];
    if (o.material && swap) {
      if (Array.isArray(o.material)) o.material = o.material.map((m) => swap.get(m) || cleanMaterial(m));
      else o.material = swap.get(o.material) || cleanMaterial(o.material);
    }
  });
  const heightScale = 0.94 + ((index * 37) % 9) * 0.012;
  const scale = ((model.targetHeight || TARGET_HEIGHT) * heightScale) / model.height;
  root.scale.setScalar(scale);
  root.position.y = -model.minY * scale;

  // Hide the old procedural body (including the merged batch mesh built just
  // before the skinned models load) behind the skinned model.
  for (const child of person.g.children) child.visible = false;
  person.g.add(root);

  // Cheap grounded blob shadow (static cached shadow maps can't follow skinning).
  if (!person.blob) {
    const blob = new T.Mesh(
      new T.PlaneGeometry(0.95 * scale, 0.78 * scale),
      new T.MeshBasicMaterial({
        map: getBlobTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
        fog: false,
      }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.028;
    blob.renderOrder = -1;
    person.g.add(blob);
    person.blob = blob;
  }

  const mixer = new T.AnimationMixer(root);
  const actions = new Map();
  const phase = (index * 0.6180339887) % 1;
  const rig = {
    model,
    root,
    mixer,
    actions,
    phase,
    current: null,
    currentName: '',
    action(clipName) {
      if (actions.has(clipName)) return actions.get(clipName);
      const clip = model.clips.get(clipName) || model.clips.get('Idle');
      if (!clip) return null;
      const a = mixer.clipAction(clip);
      a.setLoop(T.LoopRepeat, Infinity);
      actions.set(clipName, a);
      return a;
    },
    update(dt, a) {
      // Fishing gear is a world-anchored prop; drive it like gesture() did.
      if (person.bank) {
        person.gear.visible = a.action === 'fish' && person.g.visible;
        person.gear.position.set(a.pos.x - person.bank.x, 0, a.pos.z - person.bank.z);
      }
      const turn = a.heading - person.g.rotation.y;
      person.g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 9));
      person.g.rotation.z = 0;
      person.g.position.y = 0;

      let clipName = CLIPS[a.action] || 'Idle';
      let timeScale = 1;
      if (a.action === 'walk') {
        // Camper Walk is a 1.07s in-place cycle covering roughly 1.35m.
        timeScale = Math.max(0.55, Math.min(1.9, a.speed / 1.32));
        if (a.speed > 1.9) {
          clipName = 'Run';
          timeScale = Math.max(0.85, Math.min(1.7, a.speed / 2.4));
        }
      } else if (a.action === 'retreat') {
        // Retreats keep facing the opponent while stepping backwards.
        clipName = 'Walk';
        timeScale = -0.9;
      } else if (a.action === 'dance') {
        const options = rig.model.clips.has('SambaDance')
          ? ['SambaDance', 'Motivational_Cheer', 'Jazz_Hands']
          : ['Motivational_Cheer', 'Jazz_Hands'];
        clipName = options[a.id % options.length];
      } else if (a.action === 'chat') {
        clipName = ['Talk_with_Hands_Open', 'Talk_Passionately', 'Talk_with_Right_Hand_Open'][
          a.id % 3
        ];
      } else if (a.action === 'eat') {
        clipName = 'Scheming_Hand_Rub';
      } else if (a.action === 'sell') {
        clipName = 'Talk_Passionately';
      } else if (a.action === 'rest' || a.action === 'fish' || a.action === 'watch') {
        clipName = 'Idle';
        timeScale = 0.75;
      }
      if (['chat', 'dance', 'fight', 'wave', 'sell', 'eat'].includes(a.action))
        timeScale = 0.86;

      if (rig.currentName !== clipName) {
        const next = rig.action(clipName);
        if (next) {
          if (rig.current) rig.current.fadeOut(0.3);
          next.reset();
          next.time = clipName === 'Big_Wave_Hello' ? 0 : rig.phase * next.getClip().duration;
          next.setEffectiveTimeScale(timeScale).setEffectiveWeight(1).fadeIn(0.3).play();
          rig.current = next;
          rig.currentName = clipName;
        }
      } else if (rig.current) {
        rig.current.setEffectiveTimeScale(timeScale);
      }
      rig.mixer.update(dt);
    },
    updateStatic(dt) {
      rig.mixer.update(dt);
    },
  };
  const cleanName = (n) => n.replace(/^mixamorig[:_]?/i, '');
  let head = null;
  root.traverse((o) => {
    if (!head && cleanName(o.name) === 'Head') head = o;
  });
  if (head) person.head = head;
  person.rig = rig;
  person.g.userData.rig = rig;
  return rig;
}

function attachSocial(person, model, variantIndex, index) {
  const rig = createRig(person, model, variantIndex, index);
  const action = rig.action('Idle');
  if (action) {
    action.reset().time = rig.phase * action.getClip().duration;
    action.setEffectiveWeight(1).play();
    rig.current = action;
    rig.currentName = 'Idle';
  }
}

function attachStatic(person, model, variantIndex, index) {
  const rig = createRig(person, model, variantIndex, index);
  const clipName = staticClip(person, index);
  const action = rig.action(clipName);
  if (action) {
    action.reset().setEffectiveWeight(1);
    if (clipName === 'Walk') action.setEffectiveTimeScale(0.85);
    else if (clipName === 'Sit') action.setEffectiveTimeScale(1);
    else if (clipName === 'Idle') action.setEffectiveTimeScale(0.82 + ((index * 7) % 5) * 0.025);
    else action.setEffectiveTimeScale(0.6 + ((index * 5) % 5) * 0.025);
    action.time = rig.phase * action.getClip().duration;
    action.play();
    rig.current = action;
    rig.currentName = clipName;
  }
}

function createSkinnedCrowd({ scene, roads, canWalk }, models, used) {
  const segments = [];
  for (const road of roads)
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) segments.push([a, b]);
    }
  const walkers = [];
  const count = Math.min(20, segments.length);
  let index = 100;
  for (let i = 0; i < count; i++) {
    const [a, b] = segments[Math.floor(((i + 0.5) * segments.length) / count)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!length) continue;
    let u = 0.3 + ((i * 37) % 30) / 100;
    const x = a[0] + (b[0] - a[0]) * u,
      z = a[1] + (b[1] - a[1]) * u;
    if (!canWalk(x, z)) continue;
    const mi = i % 9 === 3 ? 2 : i % 2;
    const model = models[mi];
    const variant = used[mi]++ % model.variantMaps.length;
    const group = new T.Group();
    group.position.set(x, 0, z);
    const rig = createRig({ g: group, proc: [], id: index }, model, variant, index);
    const walk = rig.action('Walk');
    const idle = rig.action('Idle');
    if (!walk) continue;
    walk.reset().setEffectiveTimeScale(0.9).setEffectiveWeight(1).play();
    rig.current = walk;
    rig.currentName = 'Walk';
    scene.add(group);
    walkers.push({
      group,
      rig,
      idle,
      a,
      b,
      length,
      u,
      dir: i % 2 ? 1 : -1,
      speed: 0.95 + ((i * 17) % 9) * 0.04,
      heading: Math.atan2((i % 2 ? 1 : -1) * (b[0] - a[0]), (i % 2 ? 1 : -1) * (b[1] - a[1])),
      pauseUntil: 0,
      moving: true,
      phase: rig.phase,
      index: index++,
    });
  }
  function switchTo(w, name) {
    if (w.rig.currentName === name) return;
    const next = w.rig.action(name);
    if (!next) return;
    if (w.rig.current) w.rig.current.fadeOut(0.35);
    next.reset();
    next.time = w.phase * next.getClip().duration;
    next.setEffectiveTimeScale(name === 'Walk' ? 0.9 : 0.85).setEffectiveWeight(1).fadeIn(0.35).play();
    w.rig.current = next;
    w.rig.currentName = name;
  }
  return (dt, camPos, now) => {
    for (const w of walkers) {
      const dx = camPos.x - w.group.position.x,
        dz = camPos.z - w.group.position.z;
      const visible = camPos.y < 120 && dx * dx + dz * dz < 80 * 80;
      w.group.visible = visible;
      if (!visible) continue;
      if (now < w.pauseUntil) {
        if (w.moving) {
          w.moving = false;
          switchTo(w, 'Idle');
        }
      } else {
        if (!w.moving) {
          w.moving = true;
          switchTo(w, 'Walk');
        }
        w.u += (w.dir * w.speed * dt) / w.length;
        if (w.u >= 1) {
          w.u = 1;
          w.dir = -1;
          w.pauseUntil = now + 1.4 + (w.index % 3) * 0.8;
        } else if (w.u <= 0) {
          w.u = 0;
          w.dir = 1;
          w.pauseUntil = now + 1.4 + (w.index % 3) * 0.8;
        }
        const x = w.a[0] + (w.b[0] - w.a[0]) * w.u;
        const z = w.a[1] + (w.b[1] - w.a[1]) * w.u;
        if (canWalk(x, z)) w.group.position.set(x, 0, z);
        else {
          w.u -= (w.dir * w.speed * dt) / w.length;
          w.dir *= -1;
          w.pauseUntil = now + 1 + (w.index % 2) * 0.6;
        }
        if (w.dir > 0) w.heading = Math.atan2(w.b[0] - w.a[0], w.b[1] - w.a[1]);
        else w.heading = Math.atan2(w.a[0] - w.b[0], w.a[1] - w.b[1]);
      }
      const turn = w.heading - w.group.rotation.y;
      w.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 8));
      w.rig.mixer.update(dt);
    }
  };
}

export async function setupCharacters(socialPeople, scenePeople, options = {}) {
  if (!socialPeople?.length && !scenePeople?.length) return;
  const [camper, alt, woman, clipLib] = await Promise.all([
    loadGLB(villagerUrl),
    loadGLB(altUrl),
    loadGLB(womanUrl),
    loadGLB(clipsUrl),
  ]);
  const locomotion = {
    scene: camper.scene,
    animations: (camper.animations || []).filter((c) => c.duration > 0.1),
  };
  const camperModel = buildCharacter(camper, clipLib, RECOLOR.camper);
  const altModel = buildCharacter(alt, [clipLib, locomotion], RECOLOR.alt);
  const womanModel = buildCharacter(woman, [clipLib, locomotion], RECOLOR.woman);
  womanModel.targetHeight = 1.64;
  const models = [camperModel, altModel, womanModel];
  const used = [0, 0, 0];
  let index = 0;
  const women = new Set(['Priya', 'Anita', 'Lata', 'Mina']);
  for (const person of socialPeople || []) {
    let mi;
    if (women.has(person.g.name)) mi = 2;
    else mi = index % 3 === 1 ? 1 : 0;
    if (mi === 2 && !women.has(person.g.name)) mi = 0;
    const model = models[mi];
    const variant = used[mi]++ % model.variantMaps.length;
    attachSocial(person, model, variant, index++);
  }
  for (const person of scenePeople || []) {
    const mi = index % 8 === 2 ? 2 : index % 2 ? 1 : 0;
    const model = models[mi];
    const variant = used[mi]++ % model.variantMaps.length;
    attachStatic(person, model, variant, index++);
  }
  let updateCrowd = null;
  if (options.scene && options.roads && options.canWalk)
    updateCrowd = createSkinnedCrowd(options, models, used);
  // Drop the old procedural bodies from the cached moon shadow map.
  R.shadowMap.needsUpdate = true;
  return updateCrowd;
}
