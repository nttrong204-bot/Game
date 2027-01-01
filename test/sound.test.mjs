import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { SOUNDS, cues } from '../public/sound.js';

async function table(n) {
  const time = { now: 1e12 }, s = createService(memoryStore(), { clock: () => time.now });
  const seats = [await s.create({ name: 'P0' })], code = seats[0].view.code;
  for (let i = 1; i < n; i++) seats.push(await s.join({ code, name: 'P' + i }));
  const see = async (i) => (await s.view({ code, token: seats[i].token })).view, all = () => Promise.all(seats.map((_, i) => see(i)));
  return { time, all, go: (i, action) => s.act({ code, token: seats[i].token, action }), join: (name) => s.join({ code, name }) };
}

test('sounds give no role away: in secret games every guest hears the same, only the host hears the room', async () => {
  for (const id of ['ma-soi', 'gian-diep']) {
    const t = await table(6);
    await t.go(0, { type: 'startGame', id, step: 0 }); t.time.now += 4000;
    let was = await t.all(), heard = 0;
    for (let k = 0; k < 60 && was[0].current.live; k++) {
      t.time.now += 10000;
      const now = await t.all(); if (!now[0].current.live) break; // the result is no secret
      const guests = now.slice(1).map((v, i) => cues(was[i + 1], v));
      assert.ok(guests.every((c) => c.length === 0), id);
      heard += cues(was[0], now[0]).length; was = now;
    }
    assert.ok(heard > 2, id);
  }
});

test('sounds: joining, start, right and wrong, winning and losing', async () => {
  const t = await table(2); let was = await t.all();
  const next = async () => { const now = await t.all(), c = now.map((v, i) => cues(was[i], v)); c.flat().forEach((x) => assert.ok(SOUNDS[x], x)); was = now; return c; };
  const late = await t.join('P2'); was = was.slice(0, 2);
  assert.deepEqual(await next(), [['join'], []]);
  await t.go(0, { type: 'kick', id: late.view.me });
  await t.go(0, { type: 'startGame', id: 'so-doc-nhat', step: 0, who: 'last', target: 1 }); await next();
  t.time.now += 4000;
  assert.deepEqual(await next(), [['go'], []]);
  await t.go(0, { type: 'input', n: 1, value: 5 }); await t.go(1, { type: 'input', n: 1, value: 2 });
  assert.deepEqual(await next(), [['win'], ['lose']]);
  assert.deepEqual(await next(), [[], []]);
});
