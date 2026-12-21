import { test } from 'node:test';
import assert from 'node:assert/strict';

const m = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) },
});
const { openRoom, myUid, newRoomCode, online } = await import('../js/store.js');

test('local mode basics', async () => {
  assert.equal(online, false);
  assert.match(newRoomCode(), /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
  assert.equal(myUid(), myUid());

  const room = await openRoom('ABCDE');
  const a = [], b = [];
  const offA = room.subscribe(s => a.push(s));
  room.subscribe(s => b.push(s));
  assert.deepEqual(a, [null]);

  assert.equal(await room.update(cur => (assert.equal(cur, null), { v: 0, hands: [] })), true);
  assert.equal(await room.update(cur => ({ ...cur, v: cur.v + 1 })), true);
  assert.equal(await room.update(() => undefined), false);
  assert.deepEqual(a, [null, { v: 0, hands: [] }, { v: 1, hands: [] }]);
  assert.deepEqual(b, a);

  offA();
  await room.update(cur => ({ ...cur, v: 2 }));
  assert.equal(a.length, 3);
  assert.equal(b.at(-1).v, 2);
  assert.equal(JSON.parse(m.get('belot:room:ABCDE')).v, 2);
});
