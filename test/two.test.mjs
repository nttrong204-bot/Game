// Every game with two people, and the newer games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { alike } from '../lib/color.js';
import { GAMES } from '../lib/games/index.js';
import { COLORS } from '../data/colors.js';
import { NUMBERS } from '../data/numbers.js';
import { PAIRS } from '../data/pairs.js';
import { PROMPTS } from '../data/prompts.js';
import { TALK } from '../data/talk-cards.js';
import { SPY_WORDS } from '../data/spy-words.js';

async function table(n = 2) {
  const time = { now: 1e12 }, store = memoryStore(), s = createService(store, { clock: () => time.now });
  const seats = [await s.create({ name: 'P0' })], code = seats[0].view.code;
  for (let i = 1; i < n; i++) seats.push(await s.join({ code, name: 'P' + i }));
  const go = (i, action) => s.act({ code, token: seats[i].token, action });
  const see = async (i) => (await s.view({ code, token: seats[i].token })).view;
  const data = async () => (await store.get(code)).state.current.live.data;
  const start = async (id) => { await go(0, { type: 'startGame', id, target: 2, step: 0, who: 'last' }); time.now += 4000; };
  return { go, see, data, start, time, s, code, ids: seats.map((x) => x.view.me), send: (i, value, r = 1) => go(i, { type: 'input', n: r, value }) };
}
const places = (v) => v.current.last.rows.map((r) => [r.id, r.place]);

test('every game starts and ends with two people', async () => {
  for (const [id, game] of Object.entries(GAMES)) {
    assert.equal(game.min, 2, id);
    if (['ma-soi', 'doan-chu', 'gian-diep', 'that-thach', 'tam-su', 'tien-len', 'blackjack', 'poker', 'toi-la-ai'].includes(id)) continue; // below, cards.test.mjs and who.test.mjs
    const t = await table();
    await t.start(id);
    assert.ok((await t.see(0)).current.live.data, id);
    let v;
    for (let i = 0; i < 6 && (v = await t.see(1)).current.live; i++) t.time.now += 245000;
    assert.equal(v.current.last.rows.length, 2, id);
    await t.go(0, { type: 'nextRound', step: 1 });
    assert.ok((await t.see(1)).current.live, id);
  }
});

test('two people: teams of one, and a fourth person makes real teams', async () => {
  const t = await table(3);
  await t.start('that-bia');
  let v = await t.see(0);
  assert.deepEqual(Object.values(v.current.live.teams).map((x) => x.length), [1, 1, 1]);
  await t.go(0, { type: 'endGame', step: 1 });
  await t.s.join({ code: t.code, name: 'P3' });
  await t.go(0, { type: 'startGame', id: 'that-bia', step: 2 });
  v = await t.see(0);
  assert.deepEqual(Object.values(v.current.live.teams).map((x) => x.length), [2, 2]);
});

test('two people: guess the word', async () => {
  const t = await table();
  await t.start('doan-chu');
  const d = await t.data(), [g1, g2] = d.queue.map((x) => t.ids.indexOf(d.guessers[x]));
  await t.send(g1, { go: true });
  const guess = (await t.see(g1)).current.live.data, clue = (await t.see(g2)).current.live.data;
  assert.equal(guess.word, undefined); assert.equal(guess.judge, false);
  assert.ok(clue.word); assert.equal(clue.judge, true);
  await assert.rejects(t.send(g1, { k: 0, hit: true }), { code: 'too_late' });
  await t.send(g2, { k: 0, hit: true });
  await t.send(g1, { k: 1, hit: false }); // the guesser may pass, for no point
  assert.deepEqual([(await t.data()).at, (await t.data()).hits], [2, 1]);
  t.time.now += 30000; await t.see(0);
  await t.send(g2, { go: true });
  t.time.now += 30000;
  const v = await t.see(0);
  assert.equal(v.current.last.rows[0].id, d.queue[0]);
  await t.go(0, { type: 'endGame', step: 1 });
  assert.deepEqual((await t.see(0)).history[0].winners, [t.ids[g1]]);
});

test('two people: draw at the same time, then guess the other drawing', async () => {
  const t = await table();
  await t.start('ve-doan');
  const { words } = await t.data();
  assert.notEqual(words.t0, words.t1);
  const v0 = await t.see(0);
  assert.equal(v0.current.live.data.word, words.t0);
  assert.ok(!JSON.stringify(v0).includes(words.t1));
  await t.send(0, { lines: [[0, 1, 2, 3, 4]] });
  await t.send(0, { ready: true }); await t.send(1, { ready: true });
  const v = await t.see(1);
  assert.equal(v.current.live.data.stage, 'guess');
  assert.equal(v.current.live.data.lines.length, 1);
  assert.ok(!JSON.stringify(v).includes(words.t0));
  await assert.rejects(t.send(1, words.t1), { code: 'guess_wrong' });
  t.time.now += 500; await t.send(1, words.t0);
  t.time.now += 500; await t.send(0, words.t1);
  assert.deepEqual(places(await t.see(0)), [['t1', 1], ['t0', 2]]);
});

test('two people: truths and lies ask for new ones when used up, no bonus for the obvious name', async () => {
  const t = await table();
  await t.start('that-bia');
  const facts = { yes: ['a', 'b', 'c'], no: ['d', 'e'] };
  await t.send(0, facts); await t.send(1, facts);
  await t.send(0, { i: 0, who: t.ids[1] });
  await t.send(0, { done: true }); await t.send(1, { done: true });
  assert.equal((await t.see(0)).current.last.shown.scores.t0, 0);
  await t.go(0, { type: 'nextRound', step: 1 }); t.time.now += 4000;
  assert.deepEqual((await t.see(0)).current.live.data.wrote, []);
});

test('two people: higher number wins unless the other is one lower', async () => {
  for (const [a, b, first] of [[5, 2, 0], [5, 4, 1], [1, 2, 0], [3, 3, null]]) {
    const t = await table();
    await t.start('so-doc-nhat'); await t.send(0, a); await t.send(1, b);
    const { rows } = (await t.see(0)).current.last;
    if (first === null) assert.ok(rows.every((r) => r.place === 1)); else assert.equal(rows[0].id, t.ids[first], `${a} ${b}`);
  }
});

test('Ma Sói with two people: the app plays three villagers and every game ends', async () => {
  for (let k = 0; k < 15; k++) {
    const t = await table();
    await t.start('ma-soi');
    const { roles } = await t.data();
    assert.equal(Object.keys(roles).length, 5);
    let v = await t.see(0);
    assert.ok(!JSON.stringify(v.current.live.data).includes('"roles":{'));
    for (let i = 0; i < 400 && v.current.live; i++) { t.time.now += 20000; v = await t.see(i % 2); }
    assert.ok(['village', 'wolves'].includes(v.current.last.shown.winner));
    assert.deepEqual(v.current.last.rows.map((r) => r.id).sort(), [...t.ids].sort());
  }
});

test('Truth or Dare: own prompts are private, drawn by others only, and last over rounds', async () => {
  assert.ok(Object.values(PROMPTS).every((l) => l.length >= 15 && new Set(l).size === l.length && l.every((t) => t.length <= 120)));
  for (const n of [2, 4]) {
    const t = await table(n); await t.start('that-thach');
    let r = 1, d; const put = async (i, more) => t.send(i, { step: (await t.data()).step, ...more }, r);
    const author = new Map();
    for (const i of t.ids.keys()) for (const kind of ['truth', 'dare']) { const text = `${kind} của ${i} số một`; author.set(text, t.ids[i]); await put(i, { kind, add: text }); }
    await assert.rejects(put(0, { kind: 'truth', add: 'truth của 0 số một' }), { code: 'prompt_twice' });
    await assert.rejects(put(0, { kind: 'truth', add: '  ' }), { code: 'prompt' });
    await assert.rejects(put(0, { kind: 'x', add: 'a' }), { code: 'bad_action' });
    await put(0, { kind: 'dare', stock: true }); d = await t.data(); const hint = d.pool.at(-1); assert.ok(hint.stock && PROMPTS.dare.includes(hint.text)); await put(0, { drop: hint.n });
    const v = (await t.see(1)).current.live.data;
    assert.equal(v.own.length, 2); assert.equal(v.total, 2 * n); assert.ok(!JSON.stringify(v).includes('của 0'));
    await put(0, { drop: v.own[0].n }); assert.equal((await t.data()).pool.length, 2 * n); // somebody else's: nothing happens
    for (const i of t.ids.keys()) await put(i, { ready: true });
    const drawn = [];
    for (let k = 0; k < n; k++) {
      d = await t.data(); assert.equal(d.stage, 'pick'); const me = t.ids.indexOf(d.who), rest = [...t.ids.keys()].filter((i) => i !== me);
      await assert.rejects(put(rest[0], { kind: 'truth' }), { code: 'too_late' });
      await put(me, { kind: k ? 'dare' : 'truth' });
      const s = (await t.see(rest[0])).current.live.data;
      assert.equal(s.stage, 'do'); assert.ok(s.card.own && author.get(s.card.text) && author.get(s.card.text) !== d.who); assert.ok(!('by' in s.card)); drawn.push(s.card.text);
      await assert.rejects(put(me, { vote: 'yes' }), { code: 'bad_action' });
      if (k === 1) await put(me, { vote: 'skip' }); else for (const i of rest) await put(i, { vote: 'yes' });
      assert.equal((await t.see(0)).current.live.data.got, k === 0 ? 1 : k === 1 ? 0 : 2);
      t.time.now += 5000; await t.see(0);
    }
    assert.equal(new Set(drawn).size, n);
    const last = (await t.see(0)).current.last;
    assert.equal(last.shown.log.length, n); assert.equal(last.shown.left, n); assert.equal(last.rows.at(-1).id, last.shown.log[1].id);
    assert.ok(!JSON.stringify(last).includes('"by"'));
    await t.go(0, { type: 'nextRound', step: 1 }); r = 2; t.time.now += 4000;
    assert.equal((await t.see(0)).current.live.data.total, n); // what was not drawn is still there
  }
});

test('Truth or Dare: nobody writes, nobody taps, someone leaves: it still ends', async () => {
  const t = await table(3); await t.start('that-thach');
  t.time.now += 180000; let d = await t.data(); await t.see(0); d = await t.data(); assert.equal(d.stage, 'pick');
  const gone = t.ids.indexOf(d.who); await t.go(gone, { type: 'leave' }); const stay = [0, 1, 2].filter((i) => i !== gone);
  for (let i = 0; i < 30 && (await t.see(stay[0])).current.live; i++) t.time.now += 30000;
  const { shown } = (await t.see(stay[0])).current.last;
  assert.equal(shown.log.length, 2); assert.ok(shown.log.every((l) => !l.own && PROMPTS[l.kind].includes(l.text)));
});

test('Truth or Dare: truths only', async () => {
  assert.equal(PROMPTS.truth.length, 120);
  const t = await table(3); await t.go(0, { type: 'startGame', id: 'that-thach', option: 'truth', target: 2, step: 0 }); t.time.now += 4000;
  const put = async (i, more) => t.send(i, { step: (await t.data()).step, ...more });
  assert.deepEqual((await t.see(0)).current.live.data.kinds, ['truth']);
  await assert.rejects(put(0, { kind: 'dare', add: 'hát' }), { code: 'bad_action' });
  for (const i of [0, 1, 2]) await put(i, { ready: true });
  for (let k = 0; k < 3; k++) {
    await t.see(0); const d = await t.data(); assert.equal(d.stage, 'do'); assert.equal(d.card.kind, 'truth');
    for (const i of [0, 1, 2]) if (t.ids[i] !== d.who) await put(i, { vote: 'yes' });
    await t.see(0); t.time.now += 5000;
  }
  const { rows, shown } = (await t.see(0)).current.last;
  assert.equal(shown.log.length, 3); assert.ok(rows.every((r) => r.place === 1));
});

test('the wheel: host only, same for everyone, fits the room, never the game just played', async () => {
  const t = await table(3), ids = Object.keys(GAMES);
  await assert.rejects(t.go(1, { type: 'spin', ids }), { code: 'host_only' });
  await assert.rejects(t.go(0, { type: 'spin', ids: ['nope', 'constructor', 5] }), { code: 'no_game' });
  await t.go(0, { type: 'spin', ids });
  const a = (await t.see(0)).wheel; assert.deepEqual(a, (await t.see(2)).wheel);
  assert.equal(a.ids.length, 12); assert.ok(a.pick >= 0 && a.pick < 12);
  await assert.rejects(t.go(0, { type: 'spin', ids }), { code: 'too_late' }); // still turning
  await t.start('so-doc-nhat'); assert.equal((await t.see(1)).wheel, null);
  for (const i of [0, 1, 2]) await t.send(i, i + 1);
  await t.go(0, { type: 'endGame', step: 1 });
  const hits = new Set();
  for (let k = 0; k < 60; k++) { t.time.now += 5000; await t.go(0, { type: 'spin', ids: ['so-doc-nhat', 'tap-so', 'co-bay', 'phan-xa'] }); const w = (await t.see(1)).wheel; assert.equal(w.ids.length, 3); hits.add(w.ids[w.pick]); }
  assert.deepEqual([...hits].sort(), ['co-bay', 'phan-xa', 'tap-so']);
  t.time.now += 5000; await t.go(0, { type: 'spin', ids: ['so-doc-nhat'] }); assert.equal((await t.see(0)).wheel.ids[0], 'so-doc-nhat');
});

test('Gián Điệp: word pairs are well formed', () => {
  const all = SPY_WORDS.flat();
  assert.ok(SPY_WORDS.length >= 60 && SPY_WORDS.every((p) => p.length === 2 && p.every((w) => w && w.length <= 20)));
  assert.equal(new Set(all).size, all.length);
});

test('Gián Điệp: nobody learns who the spy is, clues go in turn, the vote decides', async () => {
  for (const [n, catchSpy] of [[3, true], [3, false], [5, true], [7, true], [7, false]]) {
    const t = await table(n); await t.start('gian-diep');
    let d = await t.data(); const spies = [...d.spies], { common, odd } = d;
    assert.equal(spies.length, n >= 7 ? 2 : 1);
    const at = (id) => t.ids.indexOf(id), put = async (id, more = {}) => t.send(at(id), { step: (await t.data()).step, ...more });
    for (const id of t.ids) {
      const v = (await t.see(at(id))).current.live.data, text = JSON.stringify(v);
      assert.equal(v.word, spies.includes(id) ? odd : common);
      assert.ok(!text.includes(`"${spies.includes(id) ? common : odd}"`)); assert.equal(v.spies, spies.length);
    }
    for (const id of t.ids) await put(id);
    let guard = 0;
    while ((await t.see(0)).current.live && guard++ < 20) {
      for (d = await t.data(); d.stage === 'turn'; d = await t.data()) {
        const other = d.alive.find((id) => id !== d.speaker);
        await assert.rejects(put(other, { clue: 'chen ngang' }), { code: 'too_late' });
        await assert.rejects(put(d.speaker, { clue: `là ${(spies.includes(d.speaker) ? odd : common).toUpperCase()} đó` }), { code: 'clue_word' });
        await put(d.speaker, { clue: 'ngon' });
      }
      assert.equal(d.stage, 'talk'); for (const id of d.alive) await put(id);
      d = await t.data(); assert.equal(d.stage, 'vote');
      const goal = d.alive.find((id) => spies.includes(id) === catchSpy), spare = d.alive.find((id) => id !== goal);
      await assert.rejects(put(goal, { who: goal }), { code: 'bad_action' });
      for (const id of d.alive) await put(id, { who: id === goal ? spare : goal });
      const v = (await t.see(0)).current.live.data; assert.equal(v.out, goal); assert.equal(v.gone.at(-1).spy, catchSpy);
      await assert.rejects(put(goal, { who: spare }), { code: 'too_late' });
      t.time.now += 8000;
    }
    const last = (await t.see(0)).current.last;
    assert.equal(last.shown.winner, catchSpy ? 'village' : 'spies');
    for (const r of last.rows) assert.equal(r.place === 1, spies.includes(r.id) !== catchSpy);
  }
});

test('Gián Điệp: idle phones, ties and a spy who leaves all end the game', async () => {
  let t = await table(4); await t.start('gian-diep');
  for (let i = 0; i < 60 && (await t.see(0)).current.live; i++) t.time.now += 30000;
  assert.equal((await t.see(0)).current.last.shown.winner, 'spies');
  t = await table(5); await t.start('gian-diep');
  const spy = t.ids.indexOf((await t.data()).spies[0]), stay = spy ? 0 : 1;
  await t.go(spy, { type: 'leave' }); t.time.now += 20000;
  assert.equal((await t.see(stay)).current.last.shown.winner, 'village');
});

test('Gián Điệp with two people: same word or not, right and fast wins', async () => {
  const kinds = new Set();
  for (let k = 0; k < 24; k++) {
    const t = await table(); await t.start('gian-diep');
    let d = await t.data(); const truth = d.spies.length ? 'diff' : 'same', wrong = truth === 'same' ? 'diff' : 'same'; kinds.add(truth);
    assert.ok(!('spies' in (await t.see(0)).current.live.data) || (await t.see(0)).current.live.data.spies === null);
    for (const i of [0, 1]) await t.send(i, { step: d.step });
    for (let c = 0; c < 4; c++) { d = await t.data(); assert.equal(d.stage, 'turn'); await t.send(t.ids.indexOf(d.speaker), { step: d.step, clue: '' }); }
    d = await t.data(); assert.equal(d.stage, 'vote');
    t.time.now += 1000; await t.send(1, { step: d.step, who: truth }); t.time.now += 1000; await t.send(0, { step: d.step, who: k % 2 ? truth : wrong });
    const { rows, shown } = (await t.see(0)).current.last;
    assert.deepEqual(rows.map((r) => [r.id, r.place]), [[t.ids[1], 1], [t.ids[0], 2]]); assert.equal(shown.clues.length, 4);
  }
  assert.equal(kinds.size, 2);
});

test('Color Hunt: closest colour wins, best photo counts, photos are private until the end and then dropped', async () => {
  assert.equal(alike([10, 20, 30], [10, 20, 30]), 100);
  assert.ok(alike([200, 45, 40], [210, 60, 50]) > alike([200, 45, 40], [236, 122, 28]));
  assert.equal(alike([255, 0, 0], [0, 0, 255]), 0);
  const t = await table(), photo = 'data:image/jpeg;base64,/9j/abcd';
  await t.start('color-hunt');
  const { rgb } = await t.data(), off = (n) => rgb.map((v) => (v > 127 ? v - n : v + n));
  for (const bad of [{ rgb, photo: 'data:image/jpeg;base64,"><b>' }, { rgb, photo: 'x' }, { rgb: [1, 2], photo }, { rgb: [1, 2, 999], photo }]) await assert.rejects(t.send(0, bad), { code: 'bad_action' });
  await t.send(0, { rgb: off(12), photo }); await t.send(0, { rgb: off(90), photo });
  await t.send(1, { rgb: off(40), photo });
  assert.ok(!JSON.stringify((await t.see(1)).current.live.data).includes('jpeg'));
  await t.send(0, { done: true });
  await assert.rejects(t.send(0, { rgb, photo }), { code: 'too_late' });
  await t.send(1, { done: true });
  const v = await t.see(1);
  assert.deepEqual(places(v), [[t.ids[0], 1], [t.ids[1], 2]]);
  assert.equal(v.current.last.shown.answers[t.ids[0]].photo, photo);
  await t.go(0, { type: 'endGame', step: 1 });
  assert.ok(!JSON.stringify(await t.see(0)).includes('jpeg'));
});

test('the other new games', async () => {
  let t = await table(3);
  await t.start('gan-nhat');
  const { answer } = await t.data();
  assert.ok(!('answer' in (await t.see(0)).current.live.data));
  await assert.rejects(t.send(0, 'abc'), { code: 'number' });
  await t.send(0, String(answer + 5)); await t.send(1, (answer + 1).toLocaleString('vi')); await t.send(2, String(answer + 5));
  assert.deepEqual(places(await t.see(0)), [[t.ids[1], 1], [t.ids[0], 2], [t.ids[2], 2]]);

  t = await table();
  await t.start('khac-mau');
  await t.send(0, { score: 4, ms: 9000 }); await t.send(1, { score: 4, ms: 8000 }); await t.send(1, { score: 2, ms: 1000 });
  t.time.now += 26300;
  assert.deepEqual(places(await t.see(0)), [[t.ids[1], 1], [t.ids[0], 2]]);

  t = await table();
  await t.start('nho-day');
  await t.send(0, { score: 0, ms: 0, over: true }); await t.send(1, { score: 5, ms: 9000, over: true });
  assert.deepEqual(places(await t.see(0)), [[t.ids[1], 1], [t.ids[0], 2]]);

  t = await table(3);
  await t.start('doc-vi');
  for (const i of [0, 1, 2]) for (let q = 0; q < 5; q++) await t.send(i, { stage: 'self', i: q, v: i % 2 });
  let v = await t.see(0);
  assert.equal(v.current.live.data.about, t.ids[1]);
  assert.ok(!JSON.stringify(v.current.live.data).includes('self'));
  for (const i of [0, 1, 2]) for (let q = 0; q < 5; q++) await t.send(i, { stage: 'guess', i: q, v: 1 });
  v = await t.see(0);
  assert.deepEqual(v.current.last.shown.scores, { [t.ids[0]]: 5, [t.ids[1]]: 0, [t.ids[2]]: 0 });
});

test('word lists are well formed', () => {
  assert.ok(COLORS.every((c) => c.name && c.rgb.length === 3 && c.rgb.every((n) => n >= 0 && n <= 255)));
  assert.ok(NUMBERS.length > 30 && NUMBERS.every((q) => q.ask && Number.isInteger(q.answer)));
  assert.ok(PAIRS.length > 30 && PAIRS.every((p) => p.length === 2 && p[0] && p[1]));
});

test('Guessing: questions are well formed', async () => {
  const { QUESTIONS, SONG_YEAR } = await import('../data/questions.js');
  const { G } = await import('../public/strings.vi.js');
  assert.ok(G.guessing.options.song.includes(SONG_YEAR));
  const { BANK, THEMES } = await import('../lib/games/guessing.js');
  for (const t of Object.keys(QUESTIONS)) assert.equal(new Set(QUESTIONS[t].map((q) => q[0])).size, QUESTIONS[t].length, t);
  for (const t of THEMES.slice(1)) {
    assert.ok(new Set(BANK[t].map((q) => q.right)).size >= 10, t);
    for (const q of BANK[t]) {
      assert.ok(q.ask && q.right && q.wrong.length >= 3, q.ask);
      assert.equal(new Set([q.right, ...q.wrong]).size, q.wrong.length + 1, q.ask);
      assert.ok(q.ask.length <= 90 && [q.right, ...q.wrong].every((c) => c.length <= 34), q.ask);
      assert.ok(!q.ask.toLowerCase().includes(`“${q.right.toLowerCase()}”`), q.ask);
    }
  }
});

test('Guessing: same question for all, answer hidden, faster is worth more, five questions make a round', async () => {
  const t = await table(3);
  await t.go(0, { type: 'startGame', id: 'guessing', option: 'game', step: 0 });
  t.time.now += 4000;
  const seen = async (i) => (await t.see(i)).current.live.data;
  for (let k = 0; k < 5; k++) {
    const d = await t.data(), q = d.list[k], right = q.choices.indexOf(q.right), a = await seen(0);
    assert.equal(q.theme, 'game'); assert.equal(q.choices.length, 4); assert.equal(a.k, k);
    assert.deepEqual(a.choices, (await seen(1)).choices);
    for (const x of ['right', 'picks', 'total', 'list']) assert.ok(!(x in a), x);
    await assert.rejects(t.send(0, { k: k + 1, c: 0 }), { code: 'too_late' });
    await assert.rejects(t.send(0, { k, c: 4 }), { code: 'bad_action' });
    t.time.now += 1000; await t.send(1, { k, c: right });
    await assert.rejects(t.send(1, { k, c: right }), { code: 'too_late' });
    t.time.now += 4000; await t.send(0, { k, c: right });
    assert.equal((await seen(2)).answered, 2);
    if (k) await t.send(2, { k, c: (right + 1) % 4 }); else t.time.now += 5000; // once nobody hurries the clock
    const s = await seen(2);
    assert.equal(s.right, right); assert.ok(s.show);
    assert.equal(s.picks[t.ids[1]].got, 950); assert.equal(s.picks[t.ids[0]].got, 750);
    await assert.rejects(t.send(2, { k, c: right }), { code: 'too_late' });
    t.time.now += 4000;
  }
  const last = (await t.see(0)).current.last;
  assert.deepEqual(last.rows.map((r) => r.id), [t.ids[1], t.ids[0], t.ids[2]]);
  assert.equal(last.shown.total[t.ids[1]], 5 * 950); assert.equal(last.shown.hits[t.ids[2]], 0); assert.equal(last.shown.list.length, 5);
});

test('Guessing: phones asleep for the whole round still get a result, mix takes one of each main theme', async () => {
  const t = await table(2);
  await t.go(0, { type: 'startGame', id: 'guessing', option: 'nope', step: 0 });
  assert.deepEqual((await t.data()).list.map((q) => q.theme).sort(), ['artist', 'dish', 'film', 'game', 'song']);
  t.time.now += 4000 + 130000;
  const last = (await t.see(0)).current.last;
  assert.equal(last.rows.length, 2); assert.equal(last.rows[0].place, last.rows[1].place);
});

test('Bắt Sóng: only the giver sees the point; closest first, giver on the average', async () => {
  const t = await table(4);
  await t.start('bat-song');
  const d = await t.data(), g = t.ids.indexOf(d.givers[0]), { target } = d.sheets[d.givers[0]], rest = [0, 1, 2, 3].filter((i) => i !== g);
  assert.equal((await t.see(g)).current.live.data.target, target);
  assert.ok(!('pair' in (await t.see(rest[0])).current.live.data));
  await assert.rejects(t.send(rest[0], { stage: 'clue', clue: 'x' }), { code: 'too_late' });
  await assert.rejects(t.send(g, { stage: 'clue', clue: 'số 70' }), { code: 'clue_number' });
  await assert.rejects(t.send(g, { stage: 'clue', clue: ' ' }), { code: 'clue' });
  await t.send(g, { stage: 'clue', clue: 'trà đá' });
  const v = (await t.see(rest[0])).current.live.data;
  assert.equal(v.clue, 'trà đá'); assert.ok(!('target' in v));
  const at = (n) => (target > 50 ? target - n : target + n);
  await t.send(rest[0], { stage: 'guess', pos: at(2) }); await t.send(rest[1], { stage: 'guess', pos: at(30) }); await t.send(rest[2], { stage: 'guess', pos: at(10) });
  assert.deepEqual(places(await t.see(0)).map((x) => x[0]), [rest[0], rest[2], g, rest[1]].map((i) => t.ids[i]));
});

test('Bắt Sóng with two people, and when a clue is missing', async () => {
  let t = await table();
  await t.start('bat-song');
  const { sheets } = await t.data();
  await t.send(0, { stage: 'clue', clue: 'a' }); await t.send(1, { stage: 'clue', clue: 'b' });
  assert.equal((await t.see(0)).current.live.data.clue, 'b');
  await t.send(0, { stage: 'guess', pos: sheets[t.ids[1]].target }); await t.send(1, { stage: 'guess', pos: sheets[t.ids[0]].target > 50 ? 0 : 100 });
  assert.deepEqual(places(await t.see(0)), [[t.ids[0], 1], [t.ids[1], 2]]);

  t = await table();
  await t.start('bat-song');
  await t.send(0, { stage: 'clue', clue: 'a' });
  t.time.now += 60000;
  await t.see(0);
  await t.send(1, { stage: 'guess', pos: 50 });
  assert.deepEqual(places(await t.see(0)), [[t.ids[0], 1], [t.ids[1], 2]]);
});

test('Deep Talk: one card each in turn, swaps, the host moves on, and no ranking anywhere', async () => {
  const t = await table(3);
  await t.go(0, { type: 'startGame', id: 'tam-su', step: 0, who: 'last', penalty: 'x', goal: 'points', target: 1 });
  t.time.now += 4000;
  for (let k = 0; k < 3; k++) {
    let d = (await t.see(0)).current.live.data; const i = t.ids.indexOf(d.who), other = (i + 1) % 3, guest = [1, 2].find((x) => x !== i);
    assert.equal(d.level, 'light'); assert.equal(d.card, null);
    await assert.rejects(t.send(other, { step: d.step, draw: true }), { code: 'bad_action' });
    await t.send(i, { step: d.step, draw: true });
    d = (await t.see(other)).current.live.data; assert.ok(TALK.light.includes(d.card));
    for (let s = 0; s < 2; s++) { const old = d.card; await t.send(i, { step: d.step, swap: true }); d = (await t.see(0)).current.live.data; assert.notEqual(d.card, old); }
    await assert.rejects(t.send(i, { step: d.step, swap: true }), { code: 'bad_action' });
    await assert.rejects(t.send(guest, { step: d.step, next: true }), { code: 'bad_action' });
    await t.send(k === 1 ? 0 : i, { step: d.step, next: true });
  }
  let v = await t.see(0);
  assert.equal(v.current.last.shown.log.length, 3); assert.equal(new Set(v.current.last.shown.log.map((l) => l.id)).size, 3);
  assert.equal(v.current.who, 'none'); assert.ok(v.current.last.rows.every((r) => !r.points && !r.penalty));
  assert.equal(v.night.rounds, 0);
  await t.go(0, { type: 'nextRound', step: 1 }); t.time.now += 4000;
  assert.equal((await t.see(0)).current.live.data.level, 'close');
  t.time.now += 60000; // nobody draws: a card comes by itself
  assert.equal((await t.see(0)).current.live.data.stage, 'talk');
  await t.go(0, { type: 'endGame', step: 2 });
  v = await t.see(0);
  assert.deepEqual(v.history.map((x) => [x.gameId, x.rounds, x.winners]), [['tam-su', 1, []]]);
  for (const list of Object.values(TALK)) { assert.ok(list.length >= 30); assert.ok(list.every((q) => q.length <= 110)); }
  const all = Object.values(TALK).flat(); assert.equal(new Set(all).size, all.length);
});
