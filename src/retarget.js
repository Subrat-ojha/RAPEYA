import * as T from 'three';

// World-space rotation retargeting between humanoid rigs that share bone names
// but not necessarily bone rolls or rest proportions (e.g. Meshy/Mixamo rigs).
// For every sampled frame we compute the source bone's world rotation delta
// from its rest pose, apply it to the target bone's rest orientation and then
// convert back to target-local space. Hips translation is scaled by leg height.
export function retargetClips(sourceRoot, sourceClips, targetRoot, fps = 30) {
  sourceRoot.updateMatrixWorld(true);
  targetRoot.updateMatrixWorld(true);

  // The source rig is only used for sampling; keep its rest transforms so it
  // can be reused to retarget the same clip library onto several characters.
  const sourceRestLocal = [];
  sourceRoot.traverse((o) => {
    sourceRestLocal.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  });
  const restoreSource = () => {
    for (const [o, p, q, s] of sourceRestLocal) {
      o.position.copy(p);
      o.quaternion.copy(q);
      o.scale.copy(s);
    }
    sourceRoot.updateMatrixWorld(true);
  };

  const cleanName = (name) => name.replace(/^mixamorig[:_]?/i, '');
  const sourceNodes = new Map();
  sourceRoot.traverse((o) => {
    const key = cleanName(o.name);
    if (key && !sourceNodes.has(key)) sourceNodes.set(key, o);
  });
  const targetNodes = [];
  targetRoot.traverse((o) => targetNodes.push(o));
  const targetByName = new Map();
  for (const o of targetNodes) {
    const key = cleanName(o.name);
    if (key && !targetByName.has(key)) targetByName.set(key, o);
  }

  const pairs = [];
  for (const [key, tgt] of targetByName) {
    const src = sourceNodes.get(key);
    if (src && tgt !== targetRoot && src !== sourceRoot)
      pairs.push({ name: tgt.name, src, tgt });
  }
  if (!targetByName.has('Hips') || !sourceNodes.has('Hips')) return [];

  const sourceHips = sourceNodes.get('Hips');
  const targetHips = targetByName.get('Hips');

  const worldQ = (o) => {
    const q = new T.Quaternion();
    o.getWorldQuaternion(q);
    return q;
  };
  const worldP = (o) => {
    const v = new T.Vector3();
    o.getWorldPosition(v);
    return v;
  };

  const sourceRestQ = new Map();
  const targetRestQ = new Map();
  const targetRestQAll = new Map();
  for (const o of targetNodes) targetRestQAll.set(o, worldQ(o));
  for (const { src, tgt } of pairs) {
    sourceRestQ.set(src, worldQ(src));
    targetRestQ.set(tgt, targetRestQAll.get(tgt));
  }
  const sourceHipsRest = worldP(sourceHips);
  const targetHipsRest = worldP(targetHips);
  // Scale hip sway/bounce by the relative rig height.
  const ratio = targetHipsRest.y / (sourceHipsRest.y || 1);
  targetHips.parent.updateWorldMatrix(true, false);
  const parentInverse = new T.Matrix4().copy(targetHips.parent.matrixWorld).invert();
  const matchedTargets = new Map(pairs.map((pair) => [pair.tgt, pair]));

  const mixer = new T.AnimationMixer(sourceRoot);
  const out = [];
  const q = new T.Quaternion();
  const delta = new T.Quaternion();
  const inv = new T.Quaternion();
  const pos = new T.Vector3();
  const localPos = new T.Vector3();

  for (const clip of sourceClips) {
    if (!clip || !(clip.duration > 0.1)) continue; // skip static/T-pose placeholder clips
    const action = mixer.clipAction(clip);
    action.reset().play();

    const steps = Math.max(2, Math.ceil(clip.duration * fps));
    const samples = steps + 1;
    const times = new Float32Array(samples);
    const rotations = new Map();
    for (const { tgt } of pairs) rotations.set(tgt, new Float32Array(samples * 4));
    const hips = new Float32Array(samples * 3);

    const desiredWorld = new Map();
    for (const o of targetNodes) desiredWorld.set(o, targetRestQAll.get(o).clone());
    const localQ = new T.Quaternion();

    for (let f = 0; f < samples; f++) {
      const t = (clip.duration * f) / steps;
      times[f] = t;
      mixer.setTime(t);
      sourceRoot.updateMatrixWorld(true);

      for (const { src, tgt } of pairs) {
        src.getWorldQuaternion(q);
        inv.copy(sourceRestQ.get(src)).invert();
        delta.copy(q).multiply(inv); // world-space rotation from rest
        desiredWorld.get(tgt).copy(delta).multiply(targetRestQ.get(tgt));
      }

      for (const node of targetNodes) {
        const pair = matchedTargets.get(node);
        if (!pair) continue;
        const parent = node.parent;
        const parentWorld = parent && desiredWorld.has(parent) ? desiredWorld.get(parent) : null;
        if (parentWorld) localQ.copy(parentWorld).invert().multiply(desiredWorld.get(node));
        else localQ.copy(desiredWorld.get(node));
        const target = rotations.get(node);
        const at = f * 4;
        target[at] = localQ.x;
        target[at + 1] = localQ.y;
        target[at + 2] = localQ.z;
        target[at + 3] = localQ.w;
      }

      sourceHips.getWorldPosition(pos);
      pos.sub(sourceHipsRest).multiplyScalar(ratio);
      // Gameplay steering owns horizontal position; keep only the vertical
      // weight shift/bounce from the clip to avoid root drift while playing.
      pos.x = 0;
      pos.z = 0;
      localPos.copy(targetHipsRest).add(pos).applyMatrix4(parentInverse);
      hips[f * 3] = localPos.x;
      hips[f * 3 + 1] = localPos.y;
      hips[f * 3 + 2] = localPos.z;
    }

    action.stop();
    mixer.uncacheClip(clip);

    const tracks = [];
    for (const { tgt, name } of pairs)
      tracks.push(new T.QuaternionKeyframeTrack(`${name}.quaternion`, times, rotations.get(tgt)));
    tracks.push(new T.VectorKeyframeTrack(`${targetHips.name}.position`, times, hips));
    out.push(new T.AnimationClip(clip.name, clip.duration, tracks));
  }
  restoreSource();
  return out;
}

// Build a short looping pose clip from world-space rotation deltas. Used for
// poses the animation library does not ship (e.g. sitting on a verandah bench).
export function poseClip(root, name, { rotations = {}, hipsOffset = [0, 0, 0], duration = 1 } = {}) {
  root.updateMatrixWorld(true);
  const nodes = [];
  root.traverse((o) => nodes.push(o));
  const restQ = new Map();
  const desired = new Map();
  for (const o of nodes) {
    const q = new T.Quaternion();
    o.getWorldQuaternion(q);
    restQ.set(o, q);
    desired.set(o, q.clone());
  }
  const included = new Set();
  const cleanName = (name) => name.replace(/^mixamorig[:_]?/i, '');
  for (const [bone, array] of Object.entries(rotations)) {
    const node = nodes.find((o) => cleanName(o.name) === bone);
    if (!node) continue;
    const delta = new T.Quaternion().fromArray(array);
    desired.get(node).copy(delta).multiply(restQ.get(node));
    included.add(node);
  }
  const times = [0, duration];
  const tracks = [];
  for (const node of nodes) {
    if (!included.has(node)) continue;
    const parent = node.parent;
    const parentWorld =
      parent && desired.has(parent) ? desired.get(parent) : parent ? restQ.get(parent) : new T.Quaternion();
    const local = parentWorld.clone().invert().multiply(desired.get(node));
    const values = new Float32Array([
      local.x,
      local.y,
      local.z,
      local.w,
      local.x,
      local.y,
      local.z,
      local.w,
    ]);
    tracks.push(new T.QuaternionKeyframeTrack(`${node.name}.quaternion`, times, values));
  }
  const offset = new T.Vector3().fromArray(hipsOffset);
  if (offset.lengthSq() > 0) {
    const hips = nodes.find((o) => cleanName(o.name) === 'Hips');
    if (hips && hips.parent) {
      const rest = new T.Vector3();
      hips.getWorldPosition(rest);
      rest.add(offset);
      hips.parent.updateWorldMatrix(true, false);
      const local = rest.applyMatrix4(new T.Matrix4().copy(hips.parent.matrixWorld).invert());
      const values = new Float32Array([local.x, local.y, local.z, local.x, local.y, local.z]);
      tracks.push(new T.VectorKeyframeTrack(`${hips.name}.position`, times, values));
    }
  }
  return new T.AnimationClip(name, duration, tracks);
}
