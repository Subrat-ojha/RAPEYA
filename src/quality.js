const performance = { grass: .35, poses: 25, shadow: 512, sunStep: .00064, range: .7 };
const balanced = { grass: .7, poses: 45, shadow: 1024, sunStep: .00016, range: .86 };
const ultra = { grass: 1, poses: 65, shadow: 2048, sunStep: .00004, range: 1 };

export let detail = balanced;

// Three.js visits hidden descendants during world-matrix updates.
export function syncVisibility(scene, group) {
  if (!group.visible) group.removeFromParent();
  else if (!group.parent) scene.add(group);
}

// Keep the cheaper scene until resolution has recovered, avoiding repeated shadow reallocations.
export function selectDetail(mode, scale) {
  if (mode === 'detail') detail = ultra;
  else if (mode === 'eco' || scale <= .8) detail = performance;
  else if (scale >= .96 || detail === ultra) detail = balanced;
}
