import { bankDistance, waterLevel } from './pond.js';
export { waterLevel };

export const bank = [
  [38.9,25.7], [33.7,30.9], [28.2,36.9], [23.2,34.5], [18.4,29], [12.5,25], [5.8,22.6],
  [6,17.6], [10.8,13.8], [18.9,13.3], [27,12.4], [33,13.3], [31.8,18.5], [35.3,22.4],
];

export function inPond(x, z) {
  if (x < 5.8 || x > 38.9 || z < 12.4 || z > 36.9) return false;
  let inside = false;
  for (let i = 0, j = bank.length - 1; i < bank.length; j = i++) {
    const a = bank[j], b = bank[i];
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (b[0]-a[0]) * (z-a[1]) / (b[1]-a[1])) inside = !inside;
  }
  return inside;
}

export function bedAt(x, z) {
  const u = Math.min(1, Math.max(0, -bankDistance(bank, x, z) / 7));
  return -5 * u * u * (3 - 2 * u);
}

export const breathSeconds = 40;

export function leaveWater(p) {
  p.swimming = false;
  p.wadeY = undefined;
  p.swimY = p.swimPitch = p.rise = 0;
  p.air = breathSeconds;
  p.recovering = false;
}

// Eye height is the reference for breathing, independent of the chase camera.
export function swim(p, bed, surface, dt, vertical, forward, pitch) {
  if (surface - bed < 1.48) {
    leaveWater(p);
    p.wadeY = bed;
    return;
  }
  if (!p.swimming) {
    p.swimming = true;
    p.wadeY = undefined;
    p.swimY = surface + .17;
  }
  const below = p.swimY < surface;
  p.air = Math.min(breathSeconds, Math.max(0, p.air + dt * (below ? -1 : 5)));
  if (!p.air) p.recovering = true;
  if (p.air >= 8) p.recovering = false;
  // Treading drifts upward; a deliberate stroke can overcome buoyancy.
  const thrust = p.recovering ? 1 : vertical || forward * Math.sin(pitch);
  const target = thrust * 1.45 + (below ? .14 : .32);
  p.rise += (target - p.rise) * (1 - Math.exp(-4 * dt));
  const y = p.swimY + p.rise * dt;
  p.swimY = Math.max(bed + .68, Math.min(surface + .17, y));
  if (p.swimY !== y) p.rise = 0;
  const angle = Math.atan2(p.rise, Math.max(.75, p.speed));
  p.swimPitch += (angle - p.swimPitch) * (1 - Math.exp(-5 * dt));
}
