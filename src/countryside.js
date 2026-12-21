import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import rockUrl from './assets/rock.glb?url&inline';
import fenceUrl from './assets/wire_fence.glb?url&inline';

// CC0 models: https://github.com/kayquer/nature-countryside-low-poly-3d-models
export async function addCountryside(scene, bank, obstacles) {
  const loader = new GLTFLoader();
  const [rock, fence] = await Promise.all([loader.loadAsync(rockUrl), loader.loadAsync(fenceUrl)]);
  const stone = rock.scene.getObjectByName('rock_liso');
  const rocks = new T.InstancedMesh(stone.geometry, stone.material, bank.length * 4);
  rocks.name = 'Pond bank · laterite';
  rocks.receiveShadow = true;
  const part = new T.Object3D(), tint = new T.Color();
  for (let i = 0; i < rocks.count; i++) {
    const edge = Math.floor(i / 4), [x, z] = bank[edge], [u, v] = bank[(edge + 1) % bank.length];
    const t = .18 + .16 * (i % 4) + .09 * Math.cos(i * 7);
    part.position.set(x + (u - x) * t, .075, z + (v - z) * t);
    part.rotation.y = i * 2.4;
    const size = .23 + .26 * Math.sin(i * 15) ** 2;
    part.scale.set(size, size * .68, size * .85);
    part.updateMatrix();
    rocks.setMatrixAt(i, part.matrix);
    rocks.setColorAt(i, tint.setHex(i % 3 ? 0xc38d70 : 0xb1a38c));
  }
  scene.add(rocks);
  // Leave both ends and the central path between the two rice parcels open.
  for (const x of [46, 54]) {
    const rail = fence.scene.clone();
    rail.name = 'Rice field · wire fence';
    rail.position.set(x, 0, -1.98);
    rail.scale.set(.94, .72, .94);
    scene.add(rail);
    obstacles.push([x, -1.98, 5.8, .22]);
  }
}
