import * as T from 'three/webgpu';
import { cameraPosition, mix, positionWorld, reflect, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';

// The bund tops are at .11–.12 m. Keep the surface below the fishing floats.
export const waterLevel = (wet = 0) => 0.08 + 0.019 * wet;

// Negative on the water side, in metres. Reflections and planting use the same bank.
export function bankDistance(bank, x, z) {
  let inside = false, distanceSq = Infinity;
  for (let i = 0, j = bank.length - 1; i < bank.length; j = i++) {
    const [ax, az] = bank[j], [bx, bz] = bank[i];
    const dx = bx - ax, dz = bz - az;
    if (az > z !== bz > z && x < ax + ((z - az) * dx) / dz) inside = !inside;
    const lengthSq = dx * dx + dz * dz;
    if (!lengthSq) continue;
    const t = T.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1);
    distanceSq = Math.min(distanceSq, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
  }
  return (inside ? -1 : 1) * Math.sqrt(distanceSq);
}

// Bake the original tileable wave slopes and heights once. Each pond owns its alpha mask.
const size = 128;
function waveTile() {
  const data = new Uint8Array(size * size * 4);
  const sine = Float32Array.from({ length: size }, (_, i) => Math.sin((i * 2 * Math.PI) / size));
  const waves = [[1,5],[-5,4],[6,-2],[-2,7],[4,7],[-8,5],[9,3],[4,-10],[7,-7],[-1,11],[12,3],[-11,-6]];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sx = 0, sz = 0, height = 0;
      for (let i = 0; i < waves.length; i++) {
        const [kx, kz] = waves[i];
        const phase = (kx * x + kz * y + i * i * 17) & (size - 1);
        const slope = sine[(phase + size / 4) & (size - 1)];
        sx += kx * slope;
        sz += kz * slope;
        height += sine[phase];
      }
      const offset = 4 * (y * size + x);
      data[offset] = 128 + sx * 1.7;
      data[offset + 1] = 128 + sz * 1.7;
      data[offset + 2] = 128 + height * 10;
    }
  }
  return data;
}
const waves = waveTile();

function waterField(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const bounds = new T.Vector3(min.x - 4, -max.y - 4, Math.max(max.x - min.x, max.y - min.y) + 8);
  const p = geometry.attributes.position;
  const bank = Array.from({ length: p.count }, (_, i) => [p.getX(i), -p.getY(i)]);
  const data = waves.slice();
  for (let y = 0; y < size; y++) {
    const z = bounds.y + ((y + 0.5) * bounds.z) / size;
    for (let x = 0; x < size; x++) {
      const u = bounds.x + ((x + 0.5) * bounds.z) / size;
      data[4 * (y * size + x) + 3] = T.MathUtils.clamp(128 - 50 * bankDistance(bank, u, z), 0, 255);
    }
  }
  const map = new T.DataTexture(data, size, size, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return { field: texture(map), bounds: uniform(bounds) };
}

export default function createWater(geometry) {
  const { field, bounds } = waterField(geometry);
  const time = uniform(0), daylight = uniform(0), rain = uniform(0);
  const sun = uniform(new T.Vector3(0, 1, 0)), horizon = uniform(new T.Color());
  const waterAt = (point) => field.sample(point.sub(bounds.xy).div(bounds.z).clamp(0.02, 0.98)).a;
  const p = positionWorld.xz, uv = p.mul(vec2(0.068, 0.14));
  const swell = field.sample(uv.add(vec2(0.009, -0.037).mul(time))).rgb.sub(0.5);
  const chop = field.sample(uv.yx.mul(vec2(2.2, 2.9)).add(vec2(0.061, 0.014).mul(time)).add(swell.xy.mul(0.016))).gr.sub(0.5);
  const fine = field.sample(uv.mul(6.3).sub(vec2(0.046, 0.095).mul(time))).rg.sub(0.5);
  const tilt = swell.xy.add(chop.mul(0.74)).add(fine.mul(rain.mul(0.75).add(0.41))).mul(vec2(0.19, 0.34));
  const normal = vec3(tilt.x, 1, tilt.y).normalize();
  const eye = cameraPosition.sub(positionWorld).normalize();
  const ray = reflect(eye.negate(), normal);
  const fresnel = eye.dot(normal).clamp().oneMinus().pow(5).mul(0.945).add(0.055);

  // Trace the reflected ray through the low reed line and the irregular tree canopy.
  const slope = ray.xz.div(ray.y.max(0.065));
  const crown = field.sample(p.add(slope.mul(3)).mul(0.036)).b;
  const openSky = smoothstep(0.3, 0.65, waterAt(p.add(slope.mul(crown.mul(4.5).add(1)))));
  const reeds = smoothstep(0.43, 0.57, waterAt(p.add(slope.mul(0.55)))).oneMinus();
  const zenith = mix(vec3(0.012, 0.028, 0.083), vec3(0.15, 0.42, 0.82), daylight);
  const sky = mix(horizon, zenith, smoothstep(0, 0.85, ray.y).mul(rain.mul(0.8).oneMinus()));
  const trees = mix(vec3(0.004, 0.011, 0.026), vec3(0.036, 0.092, 0.048), daylight);
  const reflected = mix(trees.mul(crown.add(0.4)), sky, openSky).mul(reeds.mul(0.65).oneMinus());
  const depth = smoothstep(0.5, 0.98, waterAt(p));
  const bed = mix(vec3(0.085, 0.105, 0.052), vec3(0.012, 0.082, 0.092), depth);
  const water = mix(vec3(0.004, 0.015, 0.036), bed, daylight)
    .mul(depth.mul(0.52).add(0.48)).mul(swell.z.mul(0.55).add(1));
  const alignment = ray.dot(sun).clamp();
  const sparkle = alignment.pow(310);
  const light = alignment.pow(28).mul(0.07).add(sparkle.mul(sparkle.pow(6).mul(3).add(0.23)));
  const tint = mix(vec3(0.42, 0.65, 1), vec3(1, 0.84, 0.57), daylight);
  const glint = tint.mul(light).mul(openSky.mul(0.88).add(0.12)).mul(reeds.oneMinus()).mul(rain.oneMinus());

  // Stagger rain impacts by sampling one phase and centre per half-metre cell.
  const cell = p.mul(2), drop = field.sample(cell.floor().mul(0.097)).rgb;
  const age = time.mul(1.6).add(drop.b.mul(12)).fract();
  const radius = cell.fract().sub(drop.rg.mul(0.5).add(0.25)).length();
  const ring = smoothstep(0, 0.035, radius.sub(age.mul(0.25)).abs()).oneMinus().mul(age.oneMinus());
  const material = new T.MeshBasicNodeMaterial();
  material.colorNode = mix(water, reflected, fresnel).add(glint).add(tint.mul(ring).mul(rain).mul(0.14));
  const pond = new T.Mesh(geometry, material);
  pond.rotation.x = -Math.PI / 2;
  pond.position.y = waterLevel();
  function update(t, day, sunDirection, skyColor, sim) {
    time.value = t;
    daylight.value = day;
    sun.value = sunDirection;
    horizon.value = skyColor;
    rain.value = sim?.rain ?? 0;
    pond.position.y = waterLevel(sim?.wet);
  }
  return { pond, update };
}
