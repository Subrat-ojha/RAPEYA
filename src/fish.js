import { Vector3 } from 'three';
import { animalLibrary, makeAnimalGroup, makeAnimalMotion, makeAnimalView } from 'animajs';
import { bedAt } from './swim.js';

export function createFish(scene, gltf, splash) {
  const library = animalLibrary(gltf);
  const view = makeAnimalView({ maxDistance: 24 });
  const frame = { seconds: 0 };
  const roach = library.get('roach');
  const leap = makeAnimalMotion({ model: roach, path: (t, out) => out.set(18 + t * 1.6, 19) });
  const jumper = makeAnimalGroup(scene, roach, 1);
  const schools = [[18,19,3,1.9], [25,21,4,3], [27,28,3,2], [13,19,2.4,1.6]].map(([x,z,w,h], i) => {
    const model = i % 2 ? library.get('stickleback') : roach;
    const group = makeAnimalGroup(scene, model, 9, { batchFar: true });
    for (const { mesh } of group.parts) mesh.layers.set(2);
    const swimmers = Array.from({ length: 9 }, (_, j) => {
      const phase = i * 2 + .19 * j;
      return makeAnimalMotion({ model, phase, path(t, out) {
        const a = t * (.26 + i * .032) + phase;
        return out.set(x + w * Math.cos(a) + .43 * Math.sin(j * 12), z + h * Math.sin(a) + .46 * Math.cos(j * 8));
      }});
    });
    return { center: new Vector3(x,-1.6,z), radius: w + 1.4, group, swimmers, scale: (i % 2 ? .25 : .47) / model.span };
  });
  return (t, camera, submerged, surface) => {
    const u = t % 5;
    splash.visible = !submerged && u >= 1 && u < 2.5;
    if (splash.visible) {
      splash.position.set(19.6, surface + .015, 19);
      splash.scale.setScalar(.2 + (u - 1) * 1.2);
      splash.material.opacity = (2.5 - u) * .4;
    }
    jumper.root.visible = false;
    if (!submerged && u >= 1) return;
    view.update(camera);
    if (!submerged) {
      frame.seconds = u;
      const pose = leap(frame);
      pose.position.y = surface + 3.6 * u * (1 - u);
      pose.pitch = Math.atan2(3.6 * (1 - 2 * u), 1.6);
      pose.scale = .55 / roach.span;
      jumper.reset(view);
      jumper.place(pose);
      jumper.finish();
      return;
    }
    frame.seconds = t;
    for (const { center, radius, group, swimmers, scale } of schools) {
      group.reset(view);
      if (view.visible(center, radius)) for (let j = 0; j < swimmers.length; j++) {
        const pose = swimmers[j](frame);
        const p = pose.position, floor = bedAt(p.x, p.z);
        p.y = Math.max(floor + Math.min(.78, -floor * .55), -1.55 + .5 * Math.sin(j * 9 + t));
        pose.scale = scale * (.9 + .03 * j);
        group.place(pose);
      }
      group.finish();
    }
  };
}
