import * as T from 'three';

// Bake tileable wave slopes and height in RGB, signed distance to the actual bank in A.
function waterField(geometry) {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const sine = Float32Array.from({ length: size }, (_, i) => Math.sin((i * 2 * Math.PI) / size));
  const waves = [
    [1, 5],
    [-5, 4],
    [6, -2],
    [-2, 7],
    [4, 7],
    [-8, 5],
    [9, 3],
    [4, -10],
    [7, -7],
    [-1, 11],
    [12, 3],
    [-11, -6],
  ];
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const bounds = new T.Vector3(min.x - 4, -max.y - 4, Math.max(max.x - min.x, max.y - min.y) + 8);
  const p = geometry.attributes.position;
  for (let y = 0; y < size; y++) {
    const z = bounds.y + ((y + 0.5) * bounds.z) / size;
    for (let x = 0; x < size; x++) {
      const u = bounds.x + ((x + 0.5) * bounds.z) / size;
      let inside = false,
        distanceSq = Infinity;
      for (let i = 0, j = p.count - 1; i < p.count; j = i++) {
        const ax = p.getX(j),
          az = -p.getY(j),
          bz = -p.getY(i);
        const dx = p.getX(i) - ax,
          dz = bz - az;
        if (az > z !== bz > z && u < ax + ((z - az) * dx) / dz) inside = !inside;
        const t = T.MathUtils.clamp(((u - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        distanceSq = Math.min(distanceSq, (u - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
      }
      let sx = 0,
        sz = 0,
        height = 0;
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
      data[offset + 3] = T.MathUtils.clamp(128 + (inside ? 50 : -50) * Math.sqrt(distanceSq), 0, 255);
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return { texture, bounds };
}

export function createWater(geometry) {
  const { texture, bounds } = waterField(geometry);
  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    field: { value: texture },
    bounds: { value: bounds },
    time: { value: 0 },
    daylight: { value: 0 },
    sunDir: { value: new T.Vector3(0, 1, 0) },
    horizon: { value: new T.Color() },
  };
  const material = new T.ShaderMaterial({
    fog: true,
    uniforms,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D field;
      uniform vec3 bounds, sunDir, horizon;
      uniform float time, daylight;
      varying vec3 world;

      float waterAt(vec2 p) {
        return texture2D(field, clamp((p - bounds.xy) / bounds.z, 0.02, 0.98)).a;
      }

      void main() {
        vec2 p = world.xz;
        vec2 uv = p * vec2(0.068, 0.14);
        vec3 swell = texture2D(field, uv + time * vec2(0.009, -0.037)).rgb - 0.5;
        vec2 chop = texture2D(field, uv.yx * vec2(2.2, 2.9) + time * vec2(0.061, 0.014) + swell.xy * 0.016).gr - 0.5;
        vec2 fine = texture2D(field, uv * 6.3 - time * vec2(0.046, 0.095)).rg - 0.5;
        vec2 tilt = (swell.xy + chop * 0.74 + fine * 0.41) * vec2(0.19, 0.34);
        vec3 normal = normalize(vec3(tilt.x, 1.0, tilt.y));
        vec3 eye = normalize(cameraPosition - world);
        vec3 ray = reflect(-eye, normal);
        float fresnel = 0.055 + 0.945 * pow(1.0 - clamp(dot(eye, normal), 0.0, 1.0), 5.0);

        // Project the reflected ray through the reed line and a taller, uneven tree line.
        vec2 slope = ray.xz / max(0.065, ray.y);
        float crown = texture2D(field, (p + slope * 3.0) * 0.036).b;
        float openSky = smoothstep(0.30, 0.65, waterAt(p + slope * (1.0 + 4.5 * crown)));
        float reeds = 1.0 - smoothstep(0.43, 0.57, waterAt(p + slope * 0.55));
        vec3 sky = mix(horizon, mix(vec3(0.012, 0.028, 0.083), vec3(0.15, 0.42, 0.82), daylight),
                       smoothstep(0.0, 0.85, ray.y));
        vec3 trees = mix(vec3(0.004, 0.011, 0.026), vec3(0.036, 0.092, 0.048), daylight);
        vec3 reflected = mix(trees * (0.4 + crown), sky, openSky) * (1.0 - 0.65 * reeds);

        float depth = smoothstep(0.5, 0.98, waterAt(p));
        vec3 bed = mix(vec3(0.085, 0.105, 0.052), vec3(0.012, 0.082, 0.092), depth);
        vec3 water = mix(vec3(0.004, 0.015, 0.036), bed, daylight);
        water *= (0.48 + 0.52 * depth) * (1.0 + 0.55 * swell.z);
        vec3 color = mix(water, reflected, fresnel);

        float alignment = clamp(dot(ray, sunDir), 0.0, 1.0);
        float sparkle = pow(alignment, 310.0);
        float light = 0.07 * pow(alignment, 28.0) + sparkle * (0.23 + 3.0 * pow(sparkle, 6.0));
        vec3 tint = mix(vec3(0.42, 0.65, 1.0), vec3(1.0, 0.84, 0.57), daylight);
        color += tint * light * (0.12 + 0.88 * openSky) * (1.0 - reeds);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        #include <fog_fragment>
      }`,
  });
  const pond = new T.Mesh(geometry, material);
  pond.rotation.x = -Math.PI / 2;
  pond.position.y = 0.04;
  function update(t, day, sunDirection, skyColor) {
    uniforms.time.value = t;
    uniforms.daylight.value = day;
    uniforms.sunDir.value = sunDirection;
    uniforms.horizon.value = skyColor;
  }
  return { pond, update };
}
