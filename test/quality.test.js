import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three/webgpu';
import { createGrass } from 'weedsjs';
import { detail, selectDetail } from '../src/quality.js';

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
