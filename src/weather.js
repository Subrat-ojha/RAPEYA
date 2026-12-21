import * as T from 'three';
import { cam, sc } from './rendering.js';
import { thunder } from './audio.js';
import { homeX } from './housePlan.js';
import { roads } from './roads.js';
import { settings } from './fieldPanel.js';

function forecast({hour, day, climate}) {
  if (climate === 'winter') return hour >= 4 && hour < 10 ? 'mist' : 'clear';
  if (climate === 'summer') return hour >= 7 && hour < 18 ? 'summer' : 'clear';
  if (climate === 'autumn') return hour >= 5 && hour < 7 ? 'mist' : 'clear';
  if (climate === 'spring') return hour >= 14 && hour < 15 ? 'light' : 'clear';
  // Shift the monsoon front between days without tying the weather to wall time.
  const onset = 12 + (day * 5) % 4;
  if (hour < onset) return hour < 5 ? 'cloud' : 'light';
  if (hour < onset + 1) return 'light';
  if (hour < onset + 2) return 'rain';
  if (hour < onset + 3) return 'storm';
  if (hour < onset + 3.6) return 'light';
  if (hour < onset + 5.3) return 'after';
  return 'clear';
}

function particles(positions, map, size, color) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  const points = new T.Points(geo, new T.PointsMaterial({
    map, size, color, transparent: true, depthWrite: false,
  }));
  sc.add(points);
  return points;
}

function lines(capacity, color) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(capacity * 6), 3)
    .setUsage(T.DynamicDrawUsage));
  const mesh = new T.LineSegments(geo, new T.LineBasicMaterial({
    color, transparent: true, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  sc.add(mesh);
  return mesh;
}

function lightning() {
  const bolt = lines(36, 0xecf6ff), position = bolt.geometry.attributes.position;
  bolt.material.fog = false;
  bolt.material.toneMapped = false;
  const forward = new T.Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let next = 0, flash = 0, outage = 0;
  return (dt, storm) => {
    next -= dt;
    if (!storm) next = flash = outage = 0;
    else if (next <= 0) {
      next = 10 + Math.random() * 15;
      outage = 2 + Math.random() * 4;
      flash = 0.36;
      thunder();
      cam.getWorldDirection(forward);
      const a = Math.atan2(forward.x, forward.z) + (Math.random() - 0.5) * 0.56;
      bolt.position.set(cam.position.x + Math.sin(a) * 65, 0, cam.position.z + Math.cos(a) * 65);
      bolt.rotation.y = a;
      let x = 0;
      for (let i = 0; i < 36; i++) {
        position.setXYZ(i * 2, x, i * 1.25, 0);
        x += Math.random() * 3 - 1.4;
        position.setXYZ(i * 2 + 1, x, (i + 1) * 1.25, 0);
      }
      position.needsUpdate = true;
    }
    outage = Math.max(0, outage - dt);
    flash = Math.max(0, flash - dt);
    bolt.visible = flash > 0 && !reduced;
    bolt.material.opacity = flash * 3;
    return [outage > 0 ? 0 : 1, flash * (reduced ? 0.35 : 2.7)];
  };
}

export function createWeather(BL, RP, glow) {
  const strikes = lightning();
  const dewPositions = [], dustPositions = [];
  for (const road of [RP, ...roads]) {
    for (let i = 1; i < road.length; i++) {
      const [x, z] = road[i - 1], [a, b] = road[i];
      const n = Math.ceil(Math.hypot(a - x, b - z) * 0.6);
      for (let k = 0; k < n; k++) {
        const u = (k + Math.random()) / n;
        dustPositions.push(x + (a - x) * u, 0.22 + Math.random() * 0.6, z + (b - z) * u + Math.random() * 2 - 1);
        dewPositions.push(x + (a - x) * u, 0.16, z + (b - z) * u + (k % 2 ? 3 : -3));
      }
    }
  }
  const dust = particles(dustPositions, glow, 3.2, 0xffc887);
  const dew = particles(dewPositions, glow, 0.07, 0xbeedff);
  dew.material.blending = T.AdditiveBlending;

  // Eaves are in world space: water remains outside the front door even from inside.
  const eaves = [
    [homeX, 4.53, 4.5, 3.5], [homeX - 4.9, 2.83, 5.6, 3.4], [homeX + 4.9, 2.83, 5.6, 3.4],
    [-20, 4.04, 6.7, 2.45], [-11, 7.02, 6, 2.55],
  ];
  for (const [x, z, w, d, h] of BL) eaves.push([x, z + (z > 9.5 ? -1 : 1) * (d / 2 + 0.2), w, h]);
  const runoff = lines((eaves.length + 3) * 12, 0xd9f5ff);
  const drip = runoff.geometry.attributes.position;
  const count = 1800, rain = lines(count * 3, 0xc2dcf7);
  const drops = rain.geometry.attributes.position;
  const seeds = Float32Array.from({ length: count * 3 }, () => Math.random());
  let previous, drift = 0, fall = 0, wet = 0;
  return (t, dt, sim, choice) => {
    const weather = choice === 'auto' ? forecast(sim) : choice;
    const storm = weather === 'storm', summer = weather === 'summer';
    const intensity = storm || weather === 'rain' ? 1 : weather === 'light' ? 0.6 : 0;
    const canopy = intensity > 0 || summer;
    if (weather === 'after' && previous !== weather) wet = 1;
    previous = weather;
    if (intensity) wet = Math.min(1, wet + dt * intensity * 0.32);
    else wet = Math.max(0, wet - dt * (summer ? 0.09 : 0.012));
    sim.weather = weather;
    sim.mist = weather === 'mist' ? 1 : choice !== 'auto' ? 0 :
      T.MathUtils.smoothstep(sim.hour,4.25,5) * (1 - T.MathUtils.smoothstep(sim.hour,5.25,7));
    sim.rain = intensity;
    sim.wet = settings.wetness < 0 ? wet : settings.wetness / 100;
    sim.drought = settings.drought < 0 ? (1-sim.wet) * (summer ? .78 : sim.climate === 'summer' ? .33 : .04) : settings.drought / 100;
    sim.wind = (storm ? 1.71 : 0.34 + intensity * 0.68 + (summer ? 0.25 : 0)) *
      (1 + .0015 * settings.gusts * Math.sin(t * 1.3)) * settings.breeze / 100;
    dust.visible = summer && sim.daylight > 0;
    if (dust.visible) {
      dust.position.set(Math.sin(t * 0.5) * 1.9, Math.sin(t * 1.3) * 0.15, Math.cos(t * 0.67));
      dust.material.opacity = sim.daylight * (0.083 + 0.038 * Math.sin(t * 0.88));
    }
    dew.visible = weather === 'mist' || (sim.wet > 0 && !intensity);
    if (dew.visible) dew.material.opacity = (weather === 'mist' ? 1 : sim.wet) * (0.58 + 0.22 * Math.sin(t * 2));

    rain.visible = intensity > 0 && cam.position.y < 110;
    if (rain.visible) {
      const size = Math.max(25, cam.position.y * 1.35), height = Math.max(14, cam.position.y + 5);
      const speed = 8 + 8 * intensity, lean = 0.12 * sim.wind;
      const length = intensity * 0.46;
      fall = (fall + dt * speed) % height;
      drift = (drift + dt * speed * lean) % size;
      let n = 0;
      for (let i = 0; i < count * intensity * intensity * 3; i += 3) {
        const y = (height * (1 + seeds[i]) - fall) % height;
        // Wrap the volume, not the drops, around a moving observer.
        const x = seeds[i + 1] * size + drift, z = seeds[i + 2] * size;
        const px = x + size * Math.round((cam.position.x - x) / size);
        const pz = z + size * Math.round((cam.position.z - z) / size);
        if (y < 6.34 && Math.abs(px - homeX - 4.33) < 1.46 && Math.abs(pz - 1.26) < 1.31) continue;
        if (y < 3.8 && (
          (Math.abs(px - homeX) < 7.7 && pz > -9.8 && pz < (Math.abs(px - homeX) < 2.3 ? 4.55 : 2.83)) ||
          (Math.abs(px) < 4 && pz > -2.73 && pz < 3.12) ||
          (Math.abs(px) < 3.5 && pz > 2.4 && pz < 6.68 && y < 2.9) ||
          (px > -14 && px < -8 && pz > 3 && pz < 7 && y < 2.9) ||
          (Math.abs(px + 20) < 3.4 && pz > -1.2 && pz < 4.04)
        )) continue;
        if (y > 0.28) {
          drops.setXYZ(n++, px, y, pz);
          drops.setXYZ(n++, px + length * lean, Math.max(0.05, y - length), pz);
        } else {
          const r = (0.28 - y) * 0.34, h = 0.05 + y * 0.28;
          drops.setXYZ(n++, px - r, h, pz);
          drops.setXYZ(n++, px - r * 0.6, 0.05, pz);
          drops.setXYZ(n++, px + r, h, pz);
          drops.setXYZ(n++, px + r * 0.6, 0.05, pz);
        }
      }
      rain.geometry.setDrawRange(0, n);
      rain.material.opacity = 0.16 + intensity * 0.23;
      drops.needsUpdate = true;
    }
    runoff.visible = wet > 0.12;
    if (runoff.visible) {
      let n = 0;
      for (let i = 0; i < eaves.length + 3; i++) {
        const side = i >= eaves.length + 1;
        const edge = eaves[i];
        const x = edge ? edge[0] : side ? (i === eaves.length + 1 ? -4 : 4) : 0;
        const z = edge ? edge[1] : side ? 0.2 : canopy ? 6.68 : 3.14;
        if (Math.abs(x - cam.position.x) > 32 || Math.abs(z - cam.position.z) > 32) continue;
        const width = edge ? edge[2] : side ? 5.8 : 6.8;
        for (let j = 0; j < 12; j++) {
          const offset = (seeds[i * 12 + j] - 0.5) * width;
          const height = edge ? edge[3] : side ? 3.12 : canopy ? 2.55 : 4.75 - 0.4 * Math.abs(offset);
          const u = (t * (0.63 + seeds[j] * 0.61) + j * 0.78 + i * 0.32) % 1;
          if (u >= wet) continue;
          const y = height * (1 - (u / wet) ** 2);
          const px = side ? x : x + offset, pz = side ? z + offset : z;
          drip.setXYZ(n++, px, y, pz);
          drip.setXYZ(n++, px, y - 0.06 - u * 0.16, pz);
        }
      }
      runoff.geometry.setDrawRange(0, n);
      runoff.material.opacity = 0.55 * Math.sqrt(wet);
      drip.needsUpdate = true;
    }
    return strikes(dt, storm);
  };
}
