import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRoomHandler } from '../multiplayer-server.js';

test('only room members can exchange movement, without identity data', async (t) => {
  const server = createServer(createRoomHandler());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (body, origin = url) =>
    fetch(url, {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  assert.equal((await post({ action: 'create' }, 'https://example.org')).status, 403);
  const a = await (await post({ action: 'create' })).json();
  const b = await (await post({ action: 'join', code: a.code })).json();
  const player = { x: 1, z: 2, yaw: 0, speed: 2, riding: true };
  assert.equal((await post({ ...a, action: 'sync', token: 'invalid', player })).status, 403);
  assert.equal((await post({ ...a, action: 'sync', player: { ...player, x: 10000 } })).status, 400);
  await post({ ...a, action: 'sync', player: { ...player, name: 'private' } });
  const sync = () => post({ ...b, action: 'sync', player: null }).then((r) => r.json());
  assert.deepEqual((await sync()).peers, [{ ...player, id: a.id }]);
  await post({ ...a, action: 'leave' });
  assert.deepEqual(await sync(), { count: 1, peers: [] });
  await post({ ...b, action: 'leave' });
});
