import * as T from 'three/webgpu';
import { mix, positionGeometry, positionLocal, sin, smoothstep, texture, uniform, varying, vec3 } from 'three/tsl';
import noiseUrl from './assets/sky-noise.webp';
import { cam, sc, trackShadows } from './rendering.js';
import { updateSound } from './audio.js';
import { createWeather } from './weather.js';
import { preference } from './save.js';

// The lab's noon palette in spring, with a higher sun in the hot months.
const skies = {
  spring:  { zenith: 0x4777ac, horizon: 0xcceaf6, tilt: 0.38, density: 0.009 },
  summer:  { zenith: 0x437bb4, horizon: 0xffebcc, tilt: 0.12, density: 0.011 },
  monsoon: { zenith: 0x567eaa, horizon: 0xd5e7ea, tilt: 0.22, density: 0.012 },
  autumn:  { zenith: 0x3d72a9, horizon: 0xf8e6cb, tilt: 0.49, density: 0.008 },
  winter:  { zenith: 0x5075a1, horizon: 0xdce7f2, tilt: 0.72, density: 0.013 },
};

function createSky(skyT, moon, stars) {
  const sun = uniform(new T.Vector3()), radiance = uniform(new T.Color());
  const shoulder = uniform(new T.Color()), zenith = uniform(new T.Color()), daylight = uniform(0);
  const drift = uniform(new T.Vector2()), cover = uniform(0), twilight = uniform(0), clock = uniform(0);
  // Bake the noise octaves once, then scroll two scales with the village wind.
  const noise = new T.TextureLoader().load(noiseUrl);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  const lunar = new T.MeshBasicNodeMaterial({ fog: false });
  lunar.colorNode = texture(noise).r.mul(.46).add(.69).mul(vec3(.96, .95, .84));
  moon.material = lunar;
  const points = new T.PointsNodeMaterial({ size: 1.7, sizeAttenuation: false, fog: false, transparent: true });
  const phase = positionGeometry.x.add(positionGeometry.z);
  points.colorNode = varying(vec3(.88, .93, 1).mul(sin(clock.mul(sin(phase).add(2.3)).add(phase)).mul(.26).add(.74)));
  stars.material = points;
  const ray = positionLocal.normalize();
  const blue = mix(shoulder, zenith, smoothstep(0.24, 0.94, ray.y));
  const upper = mix(texture(skyT).rgb, blue, daylight);
  const sky = mix(uniform(sc.fog.color), upper, smoothstep(0, 0.38, ray.y));

  // Squared chord distance gives a round disc and two scales of forward scattering.
  const offset = ray.sub(sun), d2 = offset.dot(offset);
  const disc = smoothstep(0.00016, 0.00026, d2).oneMinus();
  const corona = d2.mul(1100).add(1).reciprocal();
  const glow = d2.mul(18).add(1).reciprocal().mul(0.32);
  const material = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false });
  const warmth = ray.dot(sun).max(0).pow(4).mul(twilight).mul(smoothstep(0, .65, ray.y).oneMinus());
  const sunset = vec3(.85, .19, .055).mul(warmth);
  const clear = sky.add(sunset).add(radiance.mul(disc.mul(2).add(corona).add(glow)));
  const plane = ray.xz.div(ray.y.max(.055)).mul(.16);
  const shape = texture(noise, plane.add(drift)).r.mul(.76)
    .add(texture(noise, plane.mul(2.7).add(drift.mul(1.56))).r.mul(.24));
  const cloud = smoothstep(.51, .71, shape.add(cover.mul(.41))).mul(smoothstep(.025, .19, ray.y));
  const shade = mix(vec3(.026, .039, .083), vec3(.99, .97, .93), daylight)
    .mul(cover.mul(-.69).add(1)).mul(shape.mul(-.72).add(1.22)).add(sunset.mul(.7));
  material.colorNode = mix(clear, shade, cloud);
  const dome = new T.Mesh(new T.SphereGeometry(1100, 32, 16), material);
  dome.renderOrder = 1000; // Let opaque terrain reject hidden sky fragments.
  sc.add(dome);
  return { dome, sun, radiance, shoulder, zenith, daylight, drift, cover, twilight, clock };
}

export function createNight({
  fill,
  moonL,
  moon,
  halo,
  skyT,
  stars,
  gr,
  waters,
  nearRoad,
  home,
  community,
  BL, RP, glowT,
}) {
  const sky = createSky(skyT, moon, stars);
  stars.material.depthWrite = false;
  const weather = createWeather(BL, RP, glowT);
  const shadows = trackShadows(moonL);
  const lanterns = new T.InstancedMesh(
    new T.SphereGeometry(0.075, 6, 5),
    new T.MeshBasicMaterial({ toneMapped: false }),
    200,
  );
  const matrix = new T.Matrix4(),
    color = new T.Color();
  sc.add(lanterns);
  const forecast = preference('weather', () => {});
  const visit = document.getElementById('visitEvent');
  const palettes = {
    diwali: [0xffb12a, 0xff6800],
    raja: [0xff5588, 0x54ffab],
    durga: [0xff2626, 0xffd16d],
    wedding: [0xffedb8, 0xffacda],
    rath: [0xfb4024, 0xffbc16],
    kumar: [0xffeabb, 0xcfc6ff],
    market: [0xffb341, 0x7cdb94],
    harvest: [0xffd66b, 0xf08c43],
  };
  const festival = preference('festival', (kind) => {
    if (kind === 'auto') kind = 'market';
    lanterns.visible = kind !== 'off';
    if (!lanterns.visible) return;
    for (let i = 0; i < 200; i++) {
      const row = Math.floor(i / 40),
        u = (i % 40) / 39;
      const [x, y, z, width] = [
        [home.origin, 3.52, 4.65, 14.8],
        [0, 3.24, 2.5, 7],
        [home.origin, 1.1, 6.6, 14.8],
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
  const lamps = [];
  sc.traverse((o) => {
    if (o.isPointLight && o.parent === sc && o.position.y > 1.6) lamps.push([o, o.intensity]);
  });
  const grey = new T.Color(0x83929e), dusk = new T.Color(0xff9954);
  const twilight = new T.Color(0x956f86), twilightBlue = new T.Color(0x34466a);
  const overcast = new T.Color(0x677784), cloudBase = new T.Color(0xb9c6ca);
  const sunlight = new T.Color(0xfff0ce), skylight = new T.Color(0xdce9ff), soil = new T.Color(0xe5ccab);
  const nightFog = new T.Color(0x233653);
  const orbit = new T.Vector3();
  return (t, dt, player, sim) => {
    const angle = (sim.hour - 6) * Math.PI / 12;
    const altitude = Math.sin(angle);
    const day = sim.daylight = T.MathUtils.smoothstep(altitude, -0.42, 0.19);
    const [power, flash] = weather(t, dt, sim, forecast.value);
    const climate = skies[sim.climate];
    const haze = Math.max(.81 * sim.mist, sim.weather === 'storm' ? .97 : sim.weather === 'cloud' ? .68 : sim.rain * .77);
    const sunset = 1 - T.MathUtils.smoothstep(altitude, 0, 0.44);
    orbit.set(Math.cos(angle), altitude, -climate.tilt).normalize();
    sky.dome.position.copy(cam.position);
    sky.sun.value.copy(orbit);
    sky.radiance.value.copy(sunlight).lerp(dusk, sunset)
      .multiplyScalar(T.MathUtils.smoothstep(altitude, -0.14, 0.02) * (1 - haze) ** 2);
    sky.daylight.value = day;
    sky.clock.value = t;
    sky.drift.value.x += dt * sim.wind * .008;
    sky.drift.value.y += dt * sim.wind * .003;
    sky.cover.value = Math.max(haze, sim.climate === 'monsoon' ? .32 : .07);
    sky.twilight.value = sunset * day * (1 - haze);
    sky.zenith.value.setHex(climate.zenith).lerp(twilightBlue, sunset).lerp(overcast, haze);
    sky.shoulder.value.setHex(0x83bcdf).lerp(twilight, sunset).lerp(grey, haze);
    sc.fog.color.setHex(climate.horizon).lerp(dusk, sunset).lerp(cloudBase, haze).lerp(nightFog, 1 - day);
    stars.position.copy(cam.position);
    stars.visible = day < 1 && !sim.rain;
    stars.material.opacity = (1 - day) * (1 - haze);
    moon.position.copy(cam.position).addScaledVector(orbit, -150);
    halo.position.copy(cam.position).addScaledVector(orbit, -146);
    halo.material.opacity = (1 - day) * (1 - haze);
    moon.visible = day < 0.7 && haze < 0.8;
    if (altitude < 0) orbit.negate();
    orbit.y = Math.max(0.16, orbit.y);
    orbit.normalize();
    shadows(orbit, sim.rain > 0 || sim.weather === 'summer');
    moonL.color.setHex(0x8fa8ff).lerp(sunlight, day).lerp(dusk, sunset * day);
    moonL.intensity = (0.67 + day * 3.43) * (1 - haze) * Math.min(1, Math.abs(altitude) * 5);
    fill.color.setHex(0x3a4f8a).lerp(skylight, day).lerp(twilight, sunset * day * 0.32);
    fill.groundColor.setHex(0x21190e).lerp(soil, day).lerp(dusk, sunset * day * 0.36);
    fill.intensity = 0.57 + day * (0.65 - haze * 0.22) + flash;
    sc.fog.density = T.MathUtils.lerp(climate.density + haze * .012, .045, sim.mist) / Math.max(1, cam.position.y / 24);
    gr.material.roughness = 0.94 - 0.68 * sim.wet;
    for (const w of waters) w.update(t, day, orbit, sc.fog.color, sim);
    for (const [lamp, intensity] of lamps) lamp.intensity = intensity * power * (1 - day);
    const event = festival.value === 'auto'
      ? (sim.day % 7 === 1 && sim.hour >= 7 && sim.hour < 17 ? 'market' : 'off')
      : festival.value;
    const closed = event === 'off' || (event !== 'diwali' && event !== 'harvest' && (sim.hour < 5 || sim.hour >= 22));
    if (visit.hidden !== closed) visit.hidden = closed;
    sim.festival = event;
    lanterns.visible = sim.festival !== 'off' && sim.festival !== 'harvest' && !!power && day < .8;
    community.rain = sim.rain;
    updateSound(player, sim, power, nearRoad);
    return power;
  };
}
