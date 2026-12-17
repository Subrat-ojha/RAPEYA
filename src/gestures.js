// Blend joint targets instead of snapping between poses when someone changes their mind.
export function gesture(a, t, dt) {
  const { p, action, speed, partner } = a;
  const beat = Math.sin(t * 6.8),
    stride = Math.sin(t * 5 + p.ph) * speed;
  const sway = Math.sin(t * 2 + p.ph),
    k = 1 - Math.exp(-dt * 12);
  const root = p.g,
    turn = a.heading - root.rotation.y;
  let left = -0.18 - stride * 0.48,
    right = -0.18 + stride * 0.48;
  let spread = 0.1,
    elbow = -0.22,
    leg = stride * 0.48,
    lean = 0.015 * sway;
  let bounce = Math.abs(stride) * 0.033,
    nod = 0;
  if (p.bank) {
    const fishing = action === 'fish';
    p.gear.visible = fishing && root.visible;
    p.gear.position.set(a.pos.x - p.bank.x, 0, a.pos.z - p.bank.z);
    for (const thigh of p.legs)
      thigh.knee.rotation.x += ((fishing ? 1.57 : 0) - thigh.knee.rotation.x) * k;
  }
  switch (action) {
    case 'fish':
      left = -1.15 + sway * 0.06;
      right = -1;
      bounce = -0.37;
      nod = 0.17;
      break;
    case 'eat':
      left = -0.9;
      elbow = -1.55 + 0.45 * sway;
      nod = 0.17 + 0.1 * sway;
      break;
    case 'sell':
      left = -0.8 + 0.25 * sway;
      right = -0.65;
      elbow = -0.75;
      break;
    case 'dance':
      left = -1.8 + beat * 0.85;
      right = -1.8 - beat * 0.85;
      spread = 0.6 + 0.4 * sway;
      elbow = -0.7;
      lean = Math.sin(t * 3.4 + p.ph) * 0.14;
      leg = beat * 0.34;
      bounce = Math.abs(beat) * 0.105;
      break;
    case 'fight': {
      // Partners trade turns. Keep the movement guarded until they are close.
      const pulse = Math.sin(t * 7) * (p.ph > partner.p.ph ? 1 : -1);
      const reach = root.position.distanceToSquared(partner.pos) < 1.25 ? Math.max(0, pulse) : 0;
      left = -0.72 - reach * 0.84;
      right = -0.86;
      elbow = -1.68 + reach * 1.64;
      spread = 0.25;
      lean = pulse * 0.105;
      nod = -0.16 * Math.max(0, -pulse);
      leg = 0.28;
      bounce += 0.045 * Math.abs(pulse);
      break;
    }
    case 'wave':
      left = -2.65;
      spread = 0.36 + 0.27 * beat;
      break;
    case 'chat':
      left = -0.55 + 0.32 * sway;
      elbow = -0.95;
      nod = 0.12 * Math.sin(t * 4 + p.ph);
      break;
    case 'watch':
      left = right = -0.95;
      elbow = -1.45;
      spread = 0.28;
      break;
    case 'rest':
      nod = 0.43;
      spread = 0.4;
      elbow = -1.2;
      break;
  }
  root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
  root.rotation.z += (lean - root.rotation.z) * k;
  root.position.y += (bounce - root.position.y) * k;
  p.head.rotation.x += (nod - p.head.rotation.x) * k;
  p.head.rotation.y = 0.12 * sway;
  p.arm.rotation.x += (left - p.arm.rotation.x) * k;
  p.other.rotation.x += (right - p.other.rotation.x) * k;
  p.arm.rotation.z += (spread - p.arm.rotation.z) * k;
  p.other.rotation.z += (-spread - p.other.rotation.z) * k;
  p.el.rotation.x += (elbow - p.el.rotation.x) * k;
  p.otherElbow.rotation.x += ((action === 'fight' ? -1.65 : elbow) - p.otherElbow.rotation.x) * k;
  const seat = action === 'fish' ? -1.57 : 0;
  p.legs[0].rotation.x += (seat + leg - p.legs[0].rotation.x) * k;
  p.legs[1].rotation.x += (seat - leg - p.legs[1].rotation.x) * k;
}
