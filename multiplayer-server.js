import { randomBytes } from 'node:crypto';
import { localAddress, movement, roomCode } from './src/multiplayer-protocol.js';

function sameLocalOrigin({ socket, headers }) {
  if (!localAddress(socket.remoteAddress)) return false;
  const protocol = socket.encrypted ? 'https:' : 'http:';
  if (headers.origin !== `${protocol}//${headers.host}`) return false;
  try {
    const origin = new URL(headers.origin);
    return origin.host === headers.host && localAddress(origin.hostname);
  } catch {
    return false;
  }
}

export function createRoomHandler() {
  const rooms = new Map();
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    function reply(status, data = null) {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    }
    if (req.method !== 'POST') return reply(405);
    if (!sameLocalOrigin(req)) return reply(403);
    if (req.headers['content-type'] !== 'application/json') return reply(415);
    // Browser fetch sends a fixed length for a string body. Don't buffer arbitrary streams.
    const length = Number(req.headers['content-length']);
    if (!(length > 0 && length <= 512)) return reply(413);
    let body;
    try {
      let text = '';
      for await (const chunk of req) text += chunk;
      body = JSON.parse(text);
    } catch {
      return reply(400);
    }
    if (!body || typeof body !== 'object') return reply(400);
    const { action, token } = body;
    let { code } = body;
    if (action === 'create') {
      if (rooms.size >= 32) return reply(503);
      do code = randomBytes(6).toString('hex').toUpperCase(); while (rooms.has(code));
      rooms.set(code, new Map());
    }
    if (typeof code !== 'string' || !roomCode.test(code)) return reply(400);
    const room = rooms.get(code);
    if (!room) return reply(404);
    function remove(key) {
      room.delete(key);
      if (!room.size) rooms.delete(code);
    }
    if (action === 'create' || action === 'join') {
      if (room.size >= 8) return reply(409);
      const key = randomBytes(16).toString('hex');
      let id = 0;
      while (Array.from(room.values()).some((peer) => peer.id === id)) id++;
      // Keep background tabs alive across timer throttling, but expire crashed clients.
      const expiry = setTimeout(() => remove(key), 90000).unref();
      room.set(key, { id, player: null, expiry });
      return reply(200, { code, token: key, id });
    }
    const member = room.get(token);
    if (!member) return reply(403);
    if (action === 'leave') {
      clearTimeout(member.expiry);
      remove(token);
      return reply(200);
    }
    if (action !== 'sync') return reply(400);
    const player = movement(body.player);
    if (player === undefined) return reply(400);
    member.expiry.refresh();
    member.player = player;
    const peers = [];
    for (const peer of room.values()) {
      if (peer !== member && peer.player) peers.push({ id: peer.id, ...peer.player });
    }
    reply(200, { count: room.size, peers });
  };
}
