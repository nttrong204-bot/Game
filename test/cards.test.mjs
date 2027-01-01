// Tiến Lên, Blackjack, Poker and their score table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { combo, beats, anytime } from '../lib/tien-len.js';
import { whiteWin, rotten } from '../lib/games/tien-len.js';
import { total, result } from '../lib/games/blackjack.js';
import { best, compare, NAMES } from '../lib/poker-hand.js';
import { share, stackAfter } from '../lib/games/poker.js';

const F = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const c = (s) => s.split(' ').map((x) => F.indexOf(x.slice(0, -1)) * 4 + 'bcro'.indexOf(x.at(-1))); // bích chuồn rô cơ
async function table(n = 2) {
  const time = { now: 1e12 }, store = memoryStore(), s = createService(store, { clock: () => time.now });
  const seats = [await s.create({ name: 'P0' })], code = seats[0].view.code;
  const join = async (name) => { seats.push(await s.join({ code, name })); t.ids.push(seats.at(-1).view.me); };
  const go = (i, action) => s.act({ code, token: seats[i].token, action });
  const see = async (i) => (await s.view({ code, token: seats[i].token })).view;
  const edit = async (fn) => { const r = await store.get(code); fn(r.state.current.live.data); await store.save(code, r.version, r.state); };
  const t = { go, see, edit, join, time, ids: [seats[0].view.me], data: async () => (await store.get(code)).state.current?.live?.data };
  for (let i = 1; i < n; i++) await join('P' + i);
  t.start = async (id) => { await go(0, { type: 'startGame', id, target: 3, step: 0, who: 'last' }); time.now += 4000; };
  t.send = async (i, value) => go(i, { type: 'input', n: (await see(i)).current.live?.n, value });
  t.next = async () => { await go(0, { type: 'nextRound', step: (await see(0)).step }); time.now += 4000; };
  return t;
}
const zero = (pts) => assert.equal(Object.values(pts).reduce((a, b) => a + b, 0), 0, JSON.stringify(pts));

test('the phone and the server use the same Tiến Lên rules', () => {
  assert.equal(readFileSync(new URL('../lib/tien-len.js', import.meta.url), 'utf8'), readFileSync(new URL('../public/tien-len.js', import.meta.url), 'utf8'));
});

test('Tiến Lên: combinations and what beats what', () => {
  const is = (s, type, len = 1) => { const x = combo(c(s)); assert.equal(x?.type, type, s); if (type) assert.equal(x.len, len, s); };
  is('3b', 'single'); is('3b 3o', 'pair'); is('5b 5c 5o', 'triple'); is('2b 2c 2r 2o', 'quad'); is('3b 4c 5o', 'run', 3); is('Jb Qc Ko Ab', 'run', 4);
  is('3b 3c 4b 4c 5b 5c', 'pairs', 3); is('3b 4c', undefined); is('Kb Ac 2o', undefined); is('3b 3c 4b 4c', undefined); is('3b 3c 4b 4c 6b 6c', undefined); is('Kb Kc Ab Ac 2b 2c', undefined); is('3b 3c 4b', undefined);
  assert.equal(combo([0, 0]), null);
  const ok = (a, b, want) => assert.equal(beats(combo(c(a)), combo(c(b))), want, `${a} > ${b}`);
  ok('3c', '3b', true); ok('3b', '3c', false); ok('3o 3b', '3c 3r', true); ok('4b 5b 6c', '4o 5o 6b', true); ok('4b 5b 6b', '4b 5b 6c', false); ok('4b 5b 6b 7b', '3b 4c 5c', false); ok('4b 4c', '3b', false);
  const p3 = '3b 3c 4b 4c 5b 5c', q = '3b 3c 3r 3o', p4 = `${p3} 6b 6c`, big3 = '7b 7c 8b 8c 9b 9c';
  ok(p3, '2o', true); ok(p3, '2b 2o', false); ok(p3, 'Ao', false); ok(big3, p3, true); ok(q, '2o', true); ok(q, '2b 2o', true); ok(q, big3, true); ok(q, 'Ab Ac', false); ok('4b 4c 4r 4o', q, true); ok(big3, q, false);
  ok(p4, '2o', true); ok(p4, '2b 2o', true); ok(p4, q, true); ok(p4, big3, true); ok(q, p4, false); ok(p4, '2b 2c 2r', false); ok(p4, 'Ko', false);
  assert.ok(anytime(combo(c(p4)), combo(c('2b')))); assert.ok(!anytime(combo(c(q)), combo(c('2b'))));
  assert.equal(whiteWin(c('3b 4b 5b 6b 7b 8b 9b 10b Jb Qb Kb Ab Ac')), 'dragon'); assert.equal(whiteWin(c('3b 4b 2b 2c 2r 2o')), 'twos');
  assert.equal(whiteWin(c('3b 3c 4b 4c 5b 5c 6b 6c 7b 7c 9b Jb Kb')), 'pairs5'); assert.equal(whiteWin(c('3b 3c 5b 5c 7b 7c 9b 9c Jb Jc Kb Kc 2o')), 'six'); assert.equal(whiteWin(c('3b 3c 5b 5c 7b 7c 9b 9c Jb Jc Kb Ac 2o')), null);
  assert.equal(rotten(c('2b 2o 5b')), 3); assert.equal(rotten(c('5b 5c 5r 5o')), 4); assert.equal(rotten(c(p3)), 3); assert.equal(rotten(c('3b 9c Ko')), 0);
});

async function rig(hands, { turn = 0, first = null } = {}) {
  const t = await table(hands.length); await t.start('tien-len');
  await t.edit((d) => { Object.assign(d, { stage: 'play', white: null, turn: t.ids[turn], since: 4000, until: 30000, length: 25000, first }); t.ids.forEach((id, i) => { d.hands[id] = c(hands[i]).sort((a, b) => a - b); }); });
  t.play = async (i, s) => t.send(i, { move: (await t.data()).move, cards: c(s) });
  t.pass = async (i) => t.send(i, { move: (await t.data()).move, pass: true });
  return t;
}
test('Tiến Lên: turns, passing, chopping twice, rotten twos, ranking and points', async () => {
  const t = await rig(['2o 9b 4b', '7b 7c 7r 7o 5b', '3b 3c 4c 4r 5c 5r 6c 6r Kb', '8b 2b 10b'], { turn: 0 });
  await assert.rejects(t.pass(0), { code: 'card_lead' });
  await assert.rejects(t.play(1, '5b'), { code: 'too_late' });
  await assert.rejects(t.play(0, '9b 4b'), { code: 'card_combo' });
  await assert.rejects(t.play(0, '8b'), { code: 'card_combo' }); // not in this hand
  await t.play(0, '4b'); await t.play(1, '5b'); await t.pass(2); await t.play(3, '8b'); await t.play(0, '2o');
  await t.play(1, '7b 7c 7r 7o'); // out of cards, and chops. Player 2 has played nothing: cóng
  let d = await t.data(); assert.deepEqual(d.done, [t.ids[1]]); assert.deepEqual(d.cong, [t.ids[2]]); assert.equal(d.chop.pts, 2);
  await t.pass(3);
  d = await t.data(); assert.equal(d.turn, t.ids[0]);
  await t.pass(0);
  d = await t.data(); assert.equal(d.top, null); assert.equal(d.turn, t.ids[3]); // next after the one who went out (player 2 is out of it)
  await t.play(3, '10b'); await t.pass(0); await t.play(3, '2b');
  const { last, sheet } = (await t.see(0)).current;
  assert.deepEqual(last.rows.map((r) => [t.ids.indexOf(r.id), r.place]), [[1, 1], [3, 2], [0, 3], [2, 4]]);
  // first: 2 (chop) + 4 (cóng) + 5 (four pairs in a row left in hand); second +1; third -1 -2
  assert.deepEqual(t.ids.map((id) => sheet[0][id]), [-3, 11, -9, 1]); zero(sheet[0]);
  assert.equal(last.rows[0].points, 11);
  await t.next(); d = await t.data(); if (d.stage === 'play') assert.equal(d.turn, t.ids[1]); // the winner leads
});
test('Tiến Lên: four pairs in a row chop out of turn after passing, the last one chopped pays for all', async () => {
  const t = await rig(['2r 9b 4b', '3b 3c 4c 4r 5c 5r 6c 6r Kb 3r', '7b 7c 7r 7o 5b 6b', '8b 2b 10b']);
  await t.play(0, '4b'); await t.pass(1); await t.play(2, '5b'); await t.pass(3); await t.play(0, '2r');
  await assert.rejects(t.play(1, 'Kb'), { code: 'too_late' });
  await t.play(2, '7b 7c 7r 7o'); await t.play(1, '3b 3c 4c 4r 5c 5r 6c 6r');
  const d = await t.data(); assert.deepEqual(d.chop, { by: t.ids[1], from: t.ids[2], pts: 6 });
});
test('Tiến Lên: the lowest card must be in the very first play, hands stay secret', async () => {
  for (const n of [2, 3, 4]) {
    const t = await table(n); await t.start('tien-len'); let d = await t.data();
    if (d.stage === 'white') continue;
    const low = Math.min(...Object.values(d.hands).flat()), i = t.ids.indexOf(d.turn);
    assert.ok(d.hands[d.turn].includes(low)); assert.ok(Object.values(d.hands).every((h) => h.length === 13));
    await assert.rejects(t.send(i, { move: d.move, cards: [d.hands[d.turn].at(-1)] }), { code: 'card_first' });
    for (const k of t.ids.keys()) { const v = (await t.see(k)).current.live.data; assert.deepEqual(v.hand, d.hands[t.ids[k]]); assert.ok(!('hands' in v) && !('opened' in v)); }
    await t.send(i, { move: d.move, cards: [low] });
  }
});
test('Tiến Lên: slow people, closed phones and people who leave never block a hand, and points add up', async () => {
  for (const n of [2, 3, 4]) for (const leave of [false, true]) {
    const t = await table(n); await t.start('tien-len');
    if (leave) { await t.see(0); await t.go(n - 1, { type: 'leave' }); }
    let v = await t.see(0), k = 0; for (; k < 600 && v.current.live; k++) { t.time.now += 5500; v = await t.see(0); }
    assert.ok(!v.current.live); zero(v.current.sheet[0]);
    assert.ok(k < 300, `${n} people, one phone on: ${k}`);
  }
});
test('Tiến Lên: six in the room take turns at the table, the others may watch', async () => {
  const t = await table(6); await t.start('tien-len');
  let d = await t.data(); assert.equal(d.seats.length, 4);
  const out = t.ids.filter((id) => !d.seats.includes(id)), v = (await t.see(t.ids.indexOf(out[0]))).current.live;
  assert.equal(v.playing, false); assert.equal(v.data.hand, null);
  await assert.rejects(t.send(t.ids.indexOf(out[0]), { pass: true }), { code: 'next_round' });
  for (let k = 0; k < 900 && (await t.see(0)).current.live; k++) { t.time.now += 6000; for (const i of t.ids.keys()) await t.see(i); }
  await t.next(); d = await t.data(); for (const id of out) assert.ok(d.seats.includes(id));
});

test('Blackjack: counting and paying', () => {
  const n = (s) => total(c(s)).n;
  assert.equal(n('Ab Kb'), 21); assert.equal(n('Ab Ac'), 12); assert.equal(n('Ab Ac 9b'), 21); assert.equal(n('Kb Qb 2b'), 22); assert.equal(n('2b 3b'), 5); assert.equal(n('Ab 6b Kb'), 17);
  const r = (me, it, more) => result({ cards: c(me), bet: 10, ...more }, c(it));
  assert.equal(r('Ab Kb', 'Kc 9c'), 15); assert.equal(r('Ab Kb', 'Ac Kc'), 0); assert.equal(r('Ab Kb', 'Kc 9c', { split: true }), 10); assert.equal(r('Kb Qb 2b', 'Kc 6c Qc'), -10);
  assert.equal(r('7b 7c 7r', 'Ac Kc'), -10); assert.equal(r('Kb 8b', 'Kc 8c'), 0); assert.equal(r('Kb 2c', 'Kc 6c Qc'), 10); assert.equal(r('Kb 7b', 'Kc 8c'), -10);
});
test('Blackjack: bet, hit, double, split, dealer hides a card, points go in the table', async () => {
  const t = await table(4); await t.start('blackjack');
  await assert.rejects(t.send(0, { bet: 15 }), { code: 'bad_action' });
  // dealt from the end: P0 8 8, P1 5 6, P2 K K, dealer 10 6; then the draws
  await t.edit((d) => { d.shoe = [...Array(40).fill(0), ...c('8b 8c 5b 6c Kb Kc 10b 6b 10c 2r 3r Kr 10r 5o').reverse()]; });
  await t.send(0, { bet: 10 }); await t.send(1, { bet: 20 }); await t.send(2, { bet: 100 }); await t.send(3, { bet: 0 });
  const v = (await t.see(1)).current.live.data;
  assert.equal(v.stage, 'play'); assert.equal(v.dealer.length, 1); assert.ok(!('shoe' in v)); assert.equal(v.mine[0].canDouble, true); assert.equal(v.mine[0].canSplit, false);
  await t.send(0, { k: 0, n: 2, go: 'split' }); // 8+10, 8+2
  await assert.rejects(t.send(0, { k: 0, n: 2, go: 'split' }), { code: 'bad_action' });
  await t.send(0, { k: 1, n: 2, go: 'hit' }); // 8+2+3
  await assert.rejects(t.send(0, { k: 1, n: 2, go: 'hit' }), { code: 'too_late' }); // tapped twice
  await t.send(0, { k: 0, n: 2, go: 'stand' }); await t.send(0, { k: 1, n: 3, go: 'stand' });
  await t.send(1, { k: 0, n: 2, go: 'double' }); // 5+6+K
  await t.send(2, { k: 0, n: 2, go: 'stand' }); // dealer 16 + 10: over 21
  let x = (await t.see(0)).current.live.data; assert.equal(x.stage, 'dealer'); assert.equal(x.dealerN, 26);
  t.time.now += 9000;
  const cur = (await t.see(0)).current; assert.deepEqual(t.ids.map((id) => cur.sheet[0][id]), [20, 40, 100, 0]);
  assert.equal(cur.last.rows.at(-1).id, t.ids[3]);
  await t.next(); assert.equal((await t.see(1)).current.live.data.was, 20);
});
test('Blackjack: nobody bets, or nobody answers after betting', async () => {
  const t = await table(3); await t.start('blackjack');
  t.time.now += 20000; await t.see(0); assert.deepEqual(Object.values((await t.see(0)).current.sheet[0]), [0, 0, 0]);
  await t.next(); await t.send(0, { bet: 10 }); t.time.now += 20000;
  for (let i = 0; i < 5; i++) { await t.see(0); t.time.now += 46000; }
  assert.equal((await t.see(0)).current.played, 2);
});

test('Poker: hands are ranked right', () => {
  const s = (x) => best(c(x)), name = (x) => NAMES[s(x).score[0]];
  assert.equal(name('Ab Kb Qb Jb 10b 3c 4c'), 'royal'); assert.equal(name('Ab 2b 3b 4b 5b Kc Kr'), 'sflush'); assert.equal(name('9b 9c 9r 9o Kb 3b 2c'), 'four'); assert.equal(name('9b 9c 9r Ko Kb 3b 3c'), 'full');
  assert.equal(name('Ab Jb 9b 5b 3b Kc Kr'), 'flush'); assert.equal(name('Ab 2c 3b 4r 5b Kc 9r'), 'straight'); assert.equal(name('10b Jc Qb Kr Ab 2c 3r'), 'straight'); assert.equal(name('Qb Kc Ab 2r 3b 7c 8r'), 'high');
  assert.equal(name('9b 9c 9r Ko Jb 3b 2c'), 'three'); assert.equal(name('9b 9c Kr Ko Jb Jc 2c'), 'two'); assert.equal(name('9b 9c'), 'pair'); assert.equal(name('9b Kc'), 'high');
  const more = (a, b, want) => assert.equal(Math.sign(compare(s(a).score, s(b).score)), want, `${a} / ${b}`);
  more('Ab Ac Kb 9c 8r 4b 2c', 'Ar Ao Qb 9r 8c 4c 2r', 1); more('3b 4c 5b 6r 7b Kc Kr', 'Ab 2c 3r 4r 5r Ko Kc', 1); more('9b 9c 9r Ko Kb 3b 3c', '8b 8c 8r Ar Ac 3r 3o', 1); more('Ab Kc 9b 8c 7r 3b 2c', 'Ac Kr 9c 8r 7b 4b 2r', 0);
});
test('Poker: side pots, odd chips, and chips someone left behind', () => {
  const of = (puts, folded = []) => ({ seats: ['a', 'b', 'c'], button: 'c', folded, put: { a: puts[0], b: puts[1], c: puts[2] } });
  assert.deepEqual(share(of([50, 200, 200]), (id) => [{ a: 9, b: 5, c: 1 }[id]]), { a: 150, b: 300, c: 0 });
  assert.deepEqual(share(of([50, 200, 100]), (id) => [{ a: 1, b: 2, c: 9 }[id]]), { a: 0, b: 100, c: 250 });
  assert.deepEqual(share(of([25, 25, 25]), () => [3]), { a: 25, b: 25, c: 25 });
  assert.deepEqual(share(of([25, 25, 5], ['c']), () => [3]), { a: 28, b: 27, c: 0 });
  assert.deepEqual(share(of([500, 20, 20], ['a']), (id) => [{ b: 1, c: 2 }[id]]), { a: 0, b: 0, c: 540 });
  assert.equal(stackAfter('a', [{ a: -400 }, {}, { a: -600 }, { a: 30 }]), 1030);
});
const deal = (t, holes, board) => t.edit((d) => { t.ids.forEach((id, i) => { d.holes[id] = c(holes[i]); }); d.runout = c(board); });
test('Poker with two: button posts the small blind and acts first, checks go round, cards stay hidden', async () => {
  const t = await table(2); await t.start('poker'); await deal(t, ['Ab Ac', 'Kb Kc'], '3r 7o 9b Jc 4b');
  let d = await t.data(); const b = t.ids.indexOf(d.button), o = 1 - b;
  assert.equal(d.turn, d.button); assert.equal(d.bet[t.ids[b]], 10); assert.equal(d.bet[t.ids[o]], 20);
  const v = (await t.see(o)).current.live.data; for (const k of ['holes', 'runout']) assert.ok(!(k in v), k); assert.deepEqual(v.hole, d.holes[t.ids[o]]);
  const put = async (i, x) => t.send(i, { move: (await t.data()).move, ...x });
  await assert.rejects(put(o, { go: 'call' }), { code: 'too_late' });
  await assert.rejects(put(b, { go: 'raise', to: 30 }), { code: 'chips' }); // at least 20 more
  await put(b, { go: 'call' }); assert.equal((await t.data()).turn, t.ids[o]); await put(o, { go: 'call' }); // the big blind may still raise
  for (const k of [3, 4, 5]) { d = await t.data(); assert.equal(d.board.length, k); assert.equal(d.turn, t.ids[o]); await put(o, { go: 'call' }); await put(b, { go: 'call' }); }
  const { sheet, last } = (await t.see(0)).current; assert.deepEqual(t.ids.map((id) => sheet[0][id]), [20, -20]); assert.equal(Object.keys(last.shown.hands).length, 2);
  await t.next(); d = await t.data(); assert.equal(d.button, t.ids[o]); assert.equal(d.stacks[t.ids[0]] + d.bet[t.ids[0]], 1020);
  await put(o, { go: 'fold' }); const r = (await t.see(1)).current; assert.deepEqual(r.last.shown.hands, {}); assert.ok(!('runout' in r.last.shown)); zero(r.sheet[1]);
});
test('Poker: all in for different amounts, board runs out, broke players get chips again', async () => {
  const t = await table(3); await t.start('poker'); await deal(t, ['Ab Ac', 'Kb Kc', '5b 8c'], '3r 7o 9b Jc 4b');
  await t.edit((d) => { d.stacks[t.ids[0]] = 300 - d.bet[t.ids[0]]; });
  const put = async (x) => { const d = await t.data(); return t.send(t.ids.indexOf(d.turn), { move: d.move, ...x(d) }); };
  for (let k = 0; k < 3; k++) { const d = await t.data(); if (d.stage === 'run') break; await put((d) => (d.now < 1000 && d.stacks[d.turn] + d.bet[d.turn] > d.now ? { go: 'raise', to: d.stacks[d.turn] + d.bet[d.turn] } : { go: 'call' })); }
  let v = await t.see(0); assert.equal(v.current.live.data.stage, 'run'); assert.equal(Object.keys(v.current.live.data.holes).length, 3);
  for (let i = 0; i < 8 && v.current.live; i++) { t.time.now += 3500; v = await t.see(0); }
  assert.deepEqual(t.ids.map((id) => v.current.sheet[0][id]), [600, 400, -1000]);
  await t.next(); const d = await t.data(); assert.equal(d.stacks[t.ids[2]] + d.bet[t.ids[2]], 1000); assert.equal(d.stacks[t.ids[1]] + d.bet[t.ids[1]], 1400);
});
test('Poker: a small all-in does not reopen raising', async () => {
  const t = await table(3); await t.start('poker'); let d = await t.data(); const a = d.turn, [sb, bb] = d.blinds;
  await t.edit((x) => { x.stacks[sb] = 110; });
  const put = async (id, x) => t.send(t.ids.indexOf(id), { move: (await t.data()).move, ...x });
  await put(a, { go: 'raise', to: 100 }); await put(sb, { go: 'raise', to: 120 }); await put(bb, { go: 'call' });
  d = await t.data(); assert.equal(d.turn, a); const v = (await t.see(t.ids.indexOf(a))).current.live.data.can; assert.equal(v.raise, false); assert.equal(v.call, 20);
  await assert.rejects(put(a, { go: 'raise', to: 300 }), { code: 'chips' });
  await put(a, { go: 'call' }); assert.equal((await t.data()).board.length, 3);
});
test('Poker: random play with slow and leaving people always ends and no chips appear or vanish', async () => {
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let g = 0; g < 60; g++) {
    const n = 2 + (g % 8), t = await table(n); await t.start('poker');
    let gone = -1;
    for (let hand = 0; hand < 3; hand++) {
      for (let k = 0; k < 400 && (await t.see(0)).current.live; k++) {
        const d = await t.data(), who = t.ids.indexOf(d.turn); t.time.now += 400;
        if (g % 5 === 0 && gone < 0 && n > 2 && k === 4) { gone = n - 1; await t.go(gone, { type: 'leave' }); continue; }
        if (d.stage === 'run' || rnd(12) === 0 || who === gone) { t.time.now += 31000; for (const i of t.ids.keys()) if (i !== gone) await t.see(i); continue; }
        const can = (await t.see(who)).current.live.data.can, r = rnd(10);
        await t.send(who, { move: d.move, ...(r < 2 ? { go: 'fold' } : r < 7 || !can.raise ? { go: 'call' } : { go: 'raise', to: r === 9 ? can.max : can.min }) });
      }
      const cur = (await t.see(0)).current; assert.ok(!cur.live, `game ${g}`); zero(cur.sheet[hand]);
      if (hand < 2) await t.next();
    }
    const { standings, sheet } = (await t.see(0)).current;
    for (const r of standings) assert.equal(r.points, sheet.reduce((a, s) => a + (s[r.id] ?? 0), 0));
  }
});
test('the score table belongs to one game, and the evening ranking still counts places', async () => {
  const t = await table(3); await t.start('blackjack');
  const before = (await t.see(0)).current; assert.deepEqual(before.sheet, []); assert.equal(before.goal, 'rounds');
  t.time.now += 20000; await t.see(0); await t.join('P3');
  const v = await t.see(3); assert.equal(v.current.standings.length, 4); assert.equal(v.current.sheet.length, 1);
  await t.go(0, { type: 'endGame', step: 1 }); const w = await t.see(0); assert.equal(w.night.rounds, 1);
});
