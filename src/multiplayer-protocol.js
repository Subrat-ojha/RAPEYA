export const roomPath = '/__rapeya/room';
export const roomCode = /^[0-9A-F]{12}$/;

// Only called with URL.hostname or a socket address, never a forwarded header.
export function localAddress(host) {
  if (host === 'localhost' || host === '::1' || host === '[::1]') return true;
  if (/^\[?(?:f[cd][\da-f]{2}|fe[89ab][\da-f]):/i.test(host)) return true;
  const ip = host.replace(/^::ffff:/, '');
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) return false;
  const [a, b] = ip.split('.').map(Number);
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 169 && b === 254);
}

// Construct a fresh allowlist on both sides. null is an observer; undefined is invalid.
export function movement(player) {
  if (player === null) return null;
  if (!player) return;
  const { x, z, yaw, riding, speed } = player;
  if (!Number.isFinite(x) || Math.abs(x) > 1024 || !Number.isFinite(z) || Math.abs(z) > 1024 ||
      !Number.isFinite(yaw) || typeof riding !== 'boolean' || !Number.isFinite(speed) || Math.abs(speed) > 100) return;
  const pose = { x, z, yaw: yaw % (2 * Math.PI), riding, speed };
  if (player.level !== undefined) {
    if (!Number.isFinite(player.level) || player.level < 0 || player.level > 3.75) return;
    pose.level = player.level;
  }
  const { swimming, swimY, swimPitch, wadeY } = player;
  if (swimming !== undefined && typeof swimming !== 'boolean') return;
  if (swimming) {
    if (riding || pose.level || !Number.isFinite(swimY) || swimY < -5 || swimY > 0.35 ||
        !Number.isFinite(swimPitch) || Math.abs(swimPitch) > 1.2) return;
    pose.swimming = true;
    pose.swimY = swimY;
    pose.swimPitch = swimPitch;
  } else if (wadeY !== undefined && wadeY !== 0) {
    if (riding || pose.level || !Number.isFinite(wadeY) || wadeY < -5 || wadeY > 0) return;
    pose.wadeY = wadeY;
  }
  return pose;
}
