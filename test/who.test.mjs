// Who Am I.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { NAMES } from '../data/who-names.js';

async function table(n, option) {
  const time = { now: 1e12 }, store = memoryStore(), s = createService(store, { clock: () => time.now });
  const seats = [await s.create({ name: 'P0' })], code = seats[0].view.code;
  for (let i = 1; i < n; i++) seats.push(await s.join({ code, name: 'P' + i }));
  const go = (i, action) => s.act({ code, token: seats[i].token, action }), ids = seats.map((x) => x.view.me);
  const see = async (i) => (await s.view({ code, token: seats[i].token })).view;
  const data = async () => (await store.get(code)).state.current.live.data;
  const put = async (i, more, n = 1) => go(i, { type: 'input', n, value: { step: (await data()).step, ...more } });
  const pass = async (ms) => { for (; ms > 0; ms -= 10000) { time.now += Math.min(ms, 10000); for (const i of ids.keys()) await see(i).catch(() => {}); } };
  await go(0, { type: 'startGame', id: 'toi-la-ai', option, target: 3, step: 0 }); time.now += 4000;
  return { go, see, data, put, pass, ids, time, holder: async () => ids.indexOf((await data()).who) };
}

test('Who Am I: names are well formed', () => {
  const all = Object.values(NAMES).flat();
  assert.equal(new Set(all).size, all.length);
  for (const [k, l] of Object.entries(NAMES)) { assert.ok(l.length >= 50, k); assert.ok(l.every((n) => n.length <= 26), k); }
});

test('Who Am I: tilting, only the holder gets the names, most right wins', async () => {
  for (const n of [2, 3]) {
    const t = await table(n, 'animal'), first = await t.holder(), other = (first + 1) % n;
    await assert.rejects(t.put(other, { go: true }), { code: 'bad_action' });
    await t.put(first, { go: true, tilt: true });
    const { deck } = await t.data();
    assert.equal(new Set(deck).size, 40); assert.ok(deck.every((x) => NAMES.animal.includes(x)));
    assert.deepEqual((await t.see(first)).current.live.data.deck, deck);
    const seen = JSON.stringify(await t.see(other)); assert.ok(!deck.some((x) => seen.includes(`"${x}"`)));
    await assert.rejects(t.put(first, { log: [1] }), { code: 'too_late' }); // still lifting
    await t.pass(5000);
    await t.put(first, { log: [1, 0, 1] }); await t.put(first, { log: [1] }); // an old message changes nothing
    await assert.rejects(t.put(other, { log: [1, 1, 1, 1] }), { code: 'bad_action' });
    await assert.rejects(t.put(other, { k: 3, hit: true }), { code: 'bad_action' });
    assert.equal((await t.see(other)).current.live.data.hits, 2);
    await t.pass(59200); await t.put(first, { log: [1, 0, 1, 1] }); // within the grace
    await t.pass(2000);
    let d = (await t.see(other)).current.live.data;
    assert.equal(d.last.cards.filter((c) => c.hit).length, 3); assert.equal(d.last.cards[1].hit, false); assert.equal(d.on, false);
    for (let k = 1; k < n; k++) { const i = await t.holder(); assert.notEqual(i, first); await t.put(i, { go: true, tilt: true }); await t.pass(5000); await t.put(i, { log: [0, 1] }); await t.pass(61000); }
    const last = (await t.see(0)).current.last;
    assert.equal(last.rows[0].id, t.ids[first]); assert.equal(last.rows.length, n); assert.ok(last.rows.slice(1).every((r) => r.place === 2));
  }
});

test('Who Am I: without a sensor the others tap, also those who had their turn, and one name counts once', async () => {
  const t = await table(3); let i = await t.holder();
  await t.put(i, { go: true, tilt: false }); await t.pass(4000);
  const [a, b] = [0, 1, 2].filter((x) => x !== i);
  await assert.rejects(t.put(i, { k: 0, hit: true }), { code: 'bad_action' });
  await t.put(a, { k: 0, hit: true }); await assert.rejects(t.put(b, { k: 0, hit: true }), { code: 'too_late' });
  await t.put(b, { k: 1, hit: false }); await t.put(i, { log: [1, 1, 1, 1] });
  assert.deepEqual((await t.data()).log, [1, 0]);
  await t.pass(62000);
  const done = i; i = await t.holder(); await t.put(i, { go: true, tilt: true }); await t.pass(4000);
  await t.put(i, { log: [1] }); await t.put(done, { tilt: false }); await t.put(done, { k: 1, hit: true });
  assert.deepEqual((await t.data()).log, [1, 1]);
});

test('Who Am I: idle people and people who leave do not hold up the round, and a new round has new names', async () => {
  const t = await table(4); const i = await t.holder();
  await t.put(i, { go: true, tilt: true }); await t.pass(4000); await t.put(i, { log: [1, 1] });
  const shown = (await t.data()).deck.slice(0, 3); await t.pass(62000);
  const gone = await t.holder(); await t.go(gone, { type: 'leave' });
  assert.notEqual(await t.holder(), gone);
  await t.pass(125000);
  const stay = [0, 1, 2, 3].find((x) => x !== gone), v = await t.see(stay);
  assert.equal(v.current.live, null); assert.equal(v.current.last.rows[0].id, t.ids[i]); assert.equal(v.current.last.rows.length, 3);
  const host = t.ids.indexOf(v.hostId); await t.go(host, { type: 'nextRound', step: v.step }); t.time.now += 4000;
  const j = await t.holder(); await t.put(j, { go: true, tilt: true }, 2);
  assert.ok(!(await t.data()).deck.some((x) => shown.includes(x)));
});
