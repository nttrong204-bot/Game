import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { SOUNDS, cues, ticks } from '../public/sound.js';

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
      // Whoever is the host: the sound must not depend on that person's role.
      const asHost = now.map((v, i) => JSON.stringify(cues({ ...was[i], hostId: v.me }, { ...v, hostId: v.me })));
      assert.equal(new Set(asHost).size, 1, `${id} ${asHost}`);
      heard += cues(was[0], now[0]).length; was = now;
    }
    assert.ok(heard > 2, id);
  }
});

test('sounds: joining, start, right and wrong, winning and losing', async () => {
  const t = await table(2); let was = await t.all();
  const next = async () => { const now = await t.all(), c = now.map((v, i) => cues(was[i], v)); c.flat().map((x) => [x].flat()[0]).forEach((x) => assert.ok(SOUNDS[x], x)); was = now; return c; };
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

test('sounds: the last round of a longer game has its own fanfare for the winner', async () => {
  const t = await table(2);
  await t.go(0, { type: 'startGame', id: 'so-doc-nhat', step: 0, who: 'last', target: 2 });
  const heard = [];
  for (let n = 1; n < 3; n++) {
    t.time.now += 4000; const was = await t.all();
    await t.go(0, { type: 'input', n, value: 5 }); await t.go(1, { type: 'input', n, value: 2 });
    const now = await t.all(); heard.push(now.map((v, i) => cues(was[i], v).join()));
    if (n < 2) await t.go(0, { type: 'nextRound', step: now[0].step });
  }
  assert.deepEqual(heard, [['win', 'lose'], ['champion', 'lose']]);
});

test('sounds: an all-in, and a drum roll before every card that follows', async () => {
  const t = await table(2); await t.go(0, { type: 'startGame', id: 'poker', step: 0, target: 1 }); t.time.now += 4000;
  let was = await t.all(); const heard = [];
  const look = async () => { const now = await t.all(); heard.push(cues(was[0], now[0]).map((c) => [c].flat()[0]).filter((c) => c !== 'turn').join('+')); was = now; };
  for (let k = 0; k < 2; k++) {
    const i = was.findIndex((v) => v.current.live.data.can), d = was[i].current.live.data;
    await t.go(i, { type: 'input', n: 1, value: k ? { move: d.move, go: 'call' } : { move: d.move, go: 'raise', to: d.can.max } }); await look();
  }
  for (let k = 0; k < 3; k++) { t.time.now += 2200; await look(); }
  assert.deepEqual(heard, ['allin', 'allin+roll', 'hit+roll', 'hit+roll', 'hit']);
});

test('sounds: chopping in Tiến Lên is an explosion, a normal card is not', () => {
  const view = (top, move) => ({ code: 'A', me: 'p1', hostId: 'p1', players: [], current: { gameId: 'tien-len', live: { n: 1, phase: 'play', data: { stage: 'play', turn: 'p2', move, top } } } });
  const two = { by: 'p1', cards: [51], bomb: false };
  assert.deepEqual(cues(view(null, 1), view(two, 2)), ['card']);
  assert.deepEqual(cues(view(two, 2), view({ by: 'p2', cards: [0, 1, 2, 3], bomb: true }, 3)), ['bomb']);
  assert.deepEqual(cues(view(two, 2), view(two, 3)), ['pass']);
  assert.deepEqual(cues(view(two, 2), view(null, 3)), ['sweep']);
});

test('sounds: the last seconds speed up, but never where they would help or tell', () => {
  const at = (id, data, length) => [11, 10, 5, 3, 0].map((sec) => ticks(id, data, length, sec));
  assert.deepEqual(at('nhin-hinh', {}, 25000), [null, 'beat', 'tick', 'tock', null]);
  assert.deepEqual(at('poker', {}, 30000), [null, null, 'tick', 'tock', null]);
  for (const [id, data] of [['phan-xa', {}], ['dung-giay', {}], ['guessing', { show: true }], ['ma-soi', { stage: 'night' }], ['ma-soi', { stage: 'witch' }]]) assert.ok(at(id, data, 30000).every((x) => x === null), id);
});
