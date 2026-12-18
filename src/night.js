import * as T from 'three';
import { cam, sc, trackShadows } from './rendering.js';
import { updateSound } from './audio.js';
import { createWeather } from './weather.js';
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
  BL, RP, glowT,
}) {
  const direction = moonL.position.clone().normalize(),
    horizon = new T.Color(0x293e68).convertSRGBToLinear();
  const weather = createWeather(BL, RP, glowT);
  const shadows = trackShadows(moonL);
  const sky = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: {
      zenith: { value: new T.Color() }, horizon: { value: horizon }, sun: { value: direction },
      day: { value: 1 }, haze: { value: 0 }, night: { value: skyT },
    },
    vertexShader: `varying vec3 ray; varying vec2 tex;
      void main(){ray=position;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray; varying vec2 tex;
      uniform vec3 zenith, horizon, sun; uniform float day,haze; uniform sampler2D night;
      void main(){
        vec3 r=normalize(ray);
        float d=max(0.,dot(r,sun));
        vec3 c=mix(horizon,zenith,pow(max(0.,r.y),.48));
        c+=vec3(1.,.67,.34)*(pow(d,35.)*.48+pow(d,520.)*1.5+smoothstep(.99972,.9999,d)*5.)*(1.-haze)*day;
        gl_FragColor=vec4(mix(texture2D(night,tex).rgb*.32,c,day),1.);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  });
  dome.material = sky;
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
  const lamps = [];
  sc.traverse((o) => {
    if (o.isPointLight && o.parent === sc && o.position.y > 1.6) lamps.push([o, o.intensity]);
  });
  const grey = new T.Color(0x83929e).convertSRGBToLinear();
  const dusk = new T.Color(0xff9552).convertSRGBToLinear();
  const sunlight = new T.Color(0xfff3dc);
  const nightFog = new T.Color(0x233653);
  const orbit = new T.Vector3();
  return (t, dt, player, sim) => {
    const angle = (sim.hour - 6) * Math.PI / 12;
    const altitude = Math.sin(angle);
    const day = sim.daylight = T.MathUtils.smoothstep(altitude, -0.42, 0.19);
    const [power, flash] = weather(t, dt, sim, season.value);
    const fog = sim.weather === 'mist';
    const haze = fog ? 0.81 : sim.weather === 'storm' ? 0.97 : sim.rain * 0.77;
    const sunset = 1 - T.MathUtils.smoothstep(altitude, 0, 0.44);
    orbit.set(Math.cos(angle), altitude, -0.38).normalize();
    direction.copy(orbit);
    horizon.setHex(0xa9d6f3).convertSRGBToLinear().lerp(dusk, sunset).lerp(grey, haze);
    sky.uniforms.zenith.value.setHex(0x397fc4).convertSRGBToLinear().lerp(grey, haze);
    sky.uniforms.day.value = day;
    sky.uniforms.haze.value = haze;
    dome.position.copy(cam.position);
    stars.position.copy(cam.position);
    stars.visible = day < 0.85 && !sim.rain;
    stars.material.opacity = 1 - day;
    moon.position.copy(cam.position).addScaledVector(orbit, -150);
    halo.position.copy(cam.position).addScaledVector(orbit, -146);
    halo.material.opacity = (1 - day) * (1 - haze);
    moon.visible = day < 0.7 && haze < 0.8;
    if (altitude < 0) orbit.negate();
    orbit.y = Math.max(0.16, orbit.y);
    orbit.normalize();
    shadows(orbit, sim.rain > 0 || sim.weather === 'summer');
    moonL.color.setHex(0x8fa8ff).lerp(sunlight, day).lerp(dusk, sunset * day);
    moonL.intensity = (0.67 + day * 1.64) * (1 - haze) * Math.min(1, Math.abs(altitude) * 5);
    fill.color.setHex(0x3a4f8a).lerp(sunlight, day);
    fill.groundColor.setHex(0x21190e).lerp(grey, day * 0.65);
    fill.intensity = 0.57 + day * (0.42 - haze * 0.32) + flash;
    sc.fog.color.copy(nightFog).lerp(horizon, day);
    sc.fog.density = (fog ? 0.045 : 0.009 + haze * 0.012) / Math.max(1, cam.position.y / 24);
    gr.material.roughness = 0.94 - 0.68 * sim.wet;
    for (const w of waters) w.update(t, day, orbit, horizon);
    for (const [lamp, intensity] of lamps) lamp.intensity = intensity * power * (1 - day);
    lanterns.visible = festival.value !== 'off' && !!power;
    sim.festival = community.celebration = festival.value;
    community.rain = sim.rain;
    updateSound(dt, player, home.inside(cam.position.x, cam.position.z), sim.rain, power, nearRoad);
    return power;
  };
}
