import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Scene } from 'three/webgpu';
import { createGrass } from 'weedsjs';
import { detail, selectDetail, syncVisibility } from '../src/quality.js';

test('hidden vegetation skips matrix updates and returns at its current position', () => {
  const scene = new Scene(), field = new Group(), leaf = new Group();
  scene.add(field);
  field.add(leaf);
  field.position.x = 12;
  scene.updateMatrixWorld();
  field.visible = false;
  syncVisibility(scene, field);
  field.position.x = 24;
  scene.updateMatrixWorld();
  assert.equal(leaf.matrixWorld.elements[12], 12);
  field.visible = true;
  syncVisibility(scene, field);
  scene.updateMatrixWorld();
  assert.equal(leaf.matrixWorld.elements[12], 24);
});

test('adaptive detail recovers without oscillating at the downgrade threshold', () => {
  selectDetail('auto', 1);
  const normal = detail;
  selectDetail('auto', .76);
  const low = detail;
  assert.ok(low.shadow < normal.shadow);
  selectDetail('auto', .84);
  assert.equal(detail, low);
  selectDetail('auto', 1);
  assert.equal(detail, normal);
});

test('changing graphics while stationary thins distant grass and restores the same tiles', () => {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 1.7, 0);
  camera.updateMatrixWorld();
  const meadow = createGrass({ extent: 15, distance: 11, quality: 0 });
  function counts(mode) {
    selectDetail(mode, 1);
    meadow.update(camera, 0, .65, null, false, detail.grass);
    return meadow.group.children.map(m => m.visible ? m.geometry.instanceCount : 0);
  }
  try {
    const full = counts('detail'), low = counts('eco');
    assert.ok(low.some((n, i) => n < full[i]));
    assert.ok(low.some((n, i) => n > 0 && n === full[i]));
    assert.deepEqual(counts('detail'), full);
  } finally {
    meadow.dispose();
    selectDetail('auto', 1);
  }
});
