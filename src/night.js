import * as T from 'three';
import { cam, sc } from './rendering.js';
import { updateSound, thunder } from './audio.js';
import { preference } from './save.js';

export function createNight({
  fill,
  moonL,
  moon,
  halo,
  dome,
  skyT,
  stars,
  gr,
  waters,
  nearRoad,
  home,
  community,
}) {
  const direction = moonL.position.clone().normalize(),
    horizon = new T.Color(0x293e68).convertSRGBToLinear();
  dome.material = new T.MeshBasicMaterial({
    map: skyT,
    side: T.BackSide,
    depthWrite: false,
    fog: false,
  });
  const rainGeo = new T.BufferGeometry(),
    points = new Float32Array(900 * 6);
  for (let i = 0; i < points.length; i += 6) {
    points[i] = Math.random() * 32 - 16;
    points[i + 1] = Math.random() * 16 - 7;
    points[i + 2] = Math.random() * 32 - 16;
    points[i + 3] = points[i] + 0.045;
    points[i + 4] = points[i + 1] - 0.45;
    points[i + 5] = points[i + 2];
  }
  const drops = new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage);
  rainGeo.setAttribute('position', drops);
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({ color: 0xc9deff, transparent: true, depthWrite: false }),
  );
  sc.add(rain);
  const lanterns = new T.InstancedMesh(
    new T.SphereGeometry(0.075, 6, 5),
    new T.MeshBasicMaterial({ toneMapped: false }),
    200,
  );
  const matrix = new T.Matrix4(),
    color = new T.Color();
  sc.add(lanterns);
  const season = preference('weather', () => {});
  const palettes = {
    diwali: [0xffb12a, 0xff6800],
    raja: [0xff5588, 0x54ffab],
    durga: [0xff2626, 0xffd16d],
    wedding: [0xffedb8, 0xffacda],
  };
  const festival = preference('festival', (kind) => {
    lanterns.visible = kind !== 'off';
    if (!lanterns.visible) return;
    for (let i = 0; i < 200; i++) {
      const row = Math.floor(i / 40),
        u = (i % 40) / 39;
      const [x, y, z, width] = [
        [12, 3.52, 4.65, 12],
        [0, 3.24, 2.5, 7],
        [12, 1.1, 6.6, 12],
        [41, 3.6, 29, 7],
        [-13, 3.1, 11, 9],
      ][row];
      lanterns.setMatrixAt(
        i,
        matrix.makeTranslation(
          x + (row === 3 ? 0 : (u - 0.5) * width),
          y - 0.24 * Math.abs(Math.sin(u * Math.PI * 3)),
          z + (row === 3 ? (u - 0.5) * width : 0),
        ),
      );
      lanterns.setColorAt(i, color.setHex(palettes[kind][i % 2]));
    }
    lanterns.instanceMatrix.needsUpdate = lanterns.instanceColor.needsUpdate = true;
  });
  let strike = 0,
    flash = 0,
    outage = 0,
    wet = 0;
  const lamps = [];
  sc.traverse((o) => {
    if (o.isPointLight && o.parent === sc && o.position.y > 1.6) lamps.push([o, o.intensity]);
  });
  return (t, dt, player) => {
    dome.position.copy(cam.position);
    stars.position.copy(cam.position);
    moon.position.copy(cam.position).addScaledVector(direction, 150);
    halo.position.copy(cam.position).addScaledVector(direction, 146);
    for (const w of waters) w.update(t, 0, direction, horizon);
    const inside = home.inside(cam.position.x, cam.position.z);
    const weather =
      season.value === 'auto'
        ? ['clear', 'mist', 'rain', 'storm', 'rain'][Math.floor(Date.now() / 60000) % 5]
        : season.value;
    const storm = weather === 'storm';
    wet += ((storm ? 1 : weather === 'rain' ? 0.7 : 0) - wet) * Math.min(1, dt * 2);
    community.rain = wet;
    rain.visible = wet > 0.01 && !inside && cam.position.y < 22;
    if (rain.visible) {
      rain.position.copy(cam.position);
      rain.material.opacity = wet * 0.3;
      for (let i = 1; i < points.length; i += 6) {
        points[i] -= dt * 14;
        if (points[i] < -7) points[i] += 16;
        points[i + 3] = points[i] - 0.45;
      }
      drops.needsUpdate = true;
    }
    if (storm && t >= strike) {
      flash = 0.32;
      strike = t + 7 + Math.random() * 10;
      outage = 3;
      thunder();
    }
    flash = Math.max(0, flash - dt);
    outage = Math.max(0, outage - dt);
    fill.intensity = 0.58 + flash * 3;
    const power = storm && outage > 0 ? 0.12 : 1;
    for (const [lamp, intensity] of lamps) lamp.intensity = intensity * power;
    sc.fog.color.setHex(0x233653);
    sc.fog.density =
      (weather === 'mist' ? 0.038 : 0.012 + wet * 0.008) / Math.max(1, cam.position.y / 24);
    stars.visible = wet < 0.5;
    halo.material.opacity = 0.7 - wet * 0.6;
    gr.material.roughness = 0.9 - 0.73 * wet;
    updateSound(dt, player, inside, wet, power, nearRoad);
    community.celebration = festival.value;
    return power;
  };
}
