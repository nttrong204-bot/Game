// Hot Potato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { TOPICS } from '../data/topics.js';

async function table(n) {
  const time = { now: 1e12 }, store = memoryStore(), s = createService(store, { clock: () => time.now });
  const seats = [await s.create({ name: 'P0' })], code = seats[0].view.code;
  for (let i = 1; i < n; i++) seats.push(await s.join({ code, name: 'P' + i }));
  const ids = seats.map((x) => x.view.me), go = (i, action) => s.act({ code, token: seats[i].token, action });
  const see = async (i) => (await s.view({ code, token: seats[i].token })).view, data = async () => (await store.get(code)).state.current.live.data;
  await go(0, { type: 'startGame', id: 'khoai-nong', option: 'food', target: 3, step: 0 }); time.now += 4000;
  return { go, see, data, ids, time, put: (i, value) => go(i, { type: 'input', n: 1, value }), at: async () => ids.indexOf((await data()).holder) };
}

test('Hot Potato: topics are well formed', () => {
  const all = Object.values(TOPICS).flat();
  assert.equal(new Set(all).size, all.length);
  for (const [k, l] of Object.entries(TOPICS)) { assert.ok(l.length >= 20, k); assert.ok(l.every((t) => t.length <= 45), k); }
});

test('Hot Potato: pass it on, the fuse stays secret, whoever holds it loses', async () => {
  for (const n of [2, 3, 6]) {
    const t = await table(n), d = await t.data(), [a, b] = d.ring.map((id) => t.ids.indexOf(id));
    assert.ok(d.fuse >= 15000 && d.fuse <= 60000 && TOPICS.food.includes(d.topic));
    for (let i = 0; i < n; i++) assert.ok(!('fuse' in (await t.see(i)).current.live.data));
    await assert.rejects(t.put(b, { k: 0 }), { code: 'bad_action' });
    await assert.rejects(t.put(a, { k: 0, back: true }), { code: 'bad_action' });
    await t.put(a, { k: 0 });
    await assert.rejects(t.put(a, { k: 0 }), { code: 'too_late' });
    assert.equal(await t.at(), b);
    // The word did not count: back it goes, once.
    const judge = n === 2 ? b : t.ids.indexOf(d.ring[2]);
    await assert.rejects(t.put(a, { k: 1, back: true }), { code: 'bad_action' });
    await t.put(judge, { k: 1, back: true });
    assert.equal(await t.at(), a);
    await t.put(a, { k: 2 });
    for (let w = 0; w < d.fuse; w += 5000) { t.time.now += 5000; for (const i of t.ids.keys()) await t.see(i); }
    const { rows, shown } = (await t.see(0)).current.last;
    assert.equal(shown.lost, t.ids[b]); assert.equal(shown.answers[t.ids[a]].words, 1);
    assert.deepEqual(rows.map((r) => [r.place === 1, r.id === t.ids[b]]), rows.map((_, i) => (i < n - 1 ? [true, false] : [false, true])));
  }
});

test('Hot Potato: a holder who leaves hands it on', async () => {
  const t = await table(3), { ring } = await t.data(), [a, b, c] = ring.map((id) => t.ids.indexOf(id));
  await t.go(a, { type: 'leave' }); await t.see(c);
  assert.equal(await t.at(), b);
  await t.put(b, { k: 1 }); await t.put(c, { k: 2 }); await t.see(c);
  assert.equal(await t.at(), b); // past the one who left
});
