// World X of the front door. Furniture coordinates are local to the house.
export const homeX = 16.8;
export const drivewayX = 6.6;

export const roofHeight = 3.67;
export const stepRise = (roofHeight - .6) / 16;

// House-local coordinates. Only the return flight opens onto the terrace.
export function upperFloor(x, z, level, doorOpen) {
  if (x >= 3.24 && x <= 5.42 && z >= .32 && z <= 2.2) {
    if (x > 5.23 || z < .48 || z > 2.03) return null;
    if (x >= 4.84) return .6 + 8 * stepRise;
    if (Math.abs(z - 1.26) < .1) return null;
    const i = Math.floor((x - 3.24) / .2);
    return .6 + (z < 1.26 ? i + 1 : 16 - i) * stepRise;
  }
  if (level < roofHeight - .01) return;
  if (x > 2.75 && x < 5.8 && z > -.05 && z < 2.57) {
    if (!doorOpen || x >= 3.24 || z < 1.39 || z > 2.03) return null;
  }
  const u = Math.abs(x);
  if (u > 7.25 || z < -9.35 || z > (u < 2 ? 4.1 : 2.4)) return null;
  if ((x - 4.6) ** 2 + (z + 2) ** 2 < .8 ** 2) return null;
  return u < 2.15 ? 3.75 : roofHeight;
}
export const beds = {
  maa: { name: 'Maa’s bed', x: -6, z: .45, width: 1.68, yaw: 0 },
  family: { name: 'Debabrata, Suchismita & Debasmita’s bed', x: 1.37, z: -6.05, width: 2.5, yaw: Math.PI },
  satya: { name: 'Satyabrata’s bed', x: 6.18, z: -5.5, width: 1.62, yaw: 0 },
};
