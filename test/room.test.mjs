import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { roundResult, standings } from '../lib/score.js';
import { PUZZLES } from '../data/puzzles.js';
import { plain } from '../lib/text.js';
import { CATALOG } from '../public/catalog.js';
import { SCREENS } from '../public/screens.js';
import { gameIcon } from '../public/icons.js';
import { G } from '../public/strings.vi.js';
import { GAMES, roundTime } from '../lib/games/index.js';

async function table(names = ['An', 'Bình', 'Chi', 'Dũng']) {
  const time = { now: 1e12 };
  const store = memoryStore();
  const s = createService(store, { clock: () => time.now });
  const host = await s.create({ name: names[0] });
  const code = host.view.code;
  const seats = [host];
  for (const name of names.slice(1)) seats.push(await s.join({ code: code.toLowerCase(), name }));
  const go = (i, action) => s.act({ code, token: seats[i].token, action });
  const see = async (i) => (await s.view({ code, token: seats[i].token })).view;
  const start = async (id, extra) => { await go(0, { type: 'startGame', id, target: 2, step: 0, ...extra }); };
  const play = () => { time.now += 4000; };
  const data = async () => (await store.get(code)).state.current.live.data;
  const send = (i, value, n = 1) => go(i, { type: 'input', n, value });
  return { s, code, seats, go, see, time, start, play, data, send, ids: seats.map((x) => x.view.me) };
}
const places = (v) => v.current.last.rows.map((r) => [r.id, r.place]);

test('points, ties and penalties', () => {
  assert.deepEqual(roundResult([['a'], ['b', 'c'], ['d']], 'last').map((x) => [x.id, x.place, x.points, x.penalty]),
    [['a', 1, 3, false], ['b', 2, 1, false], ['c', 2, 1, false], ['d', 4, 0, true]]);
  assert.deepEqual(roundResult([['a'], ['b'], ['c']], 'notFirst').map((x) => x.penalty), [false, true, true]);
  assert.ok(roundResult([['a', 'b']], 'last').every((x) => !x.penalty && !x.last && x.points === 0));
  const t = standings(['a', 'b', 'c'], [{ who: 'last', rounds: [{ order: [['a'], ['b']] }, { order: [['b'], ['a']] }] }]);
  assert.deepEqual(t.map((r) => [r.id, r.rank]), [['a', 1], ['b', 1], ['c', 3]]);
});

test('picture puzzle: secret until the start, fastest wins, ends on time', async () => {
  const t = await table();
  await t.start('nhin-hinh', { who: 'last', penalty: 'uống' });
  const d = await t.data();
  let v = await t.see(1);
  assert.equal(v.current.live.phase, 'ready');
  assert.equal(v.current.live.data, null);
  await assert.rejects(t.send(0, d.answer), { code: 'too_late' });
  t.play();
  v = await t.see(1);
  assert.equal(v.current.live.data.pictures, d.pictures);
  assert.ok(!JSON.stringify(v).includes(d.answer));
  await assert.rejects(t.send(0, 'zzz'), { code: 'guess_wrong' });
  await assert.rejects(t.send(0, ''), { code: 'guess_wrong' });
  t.time.now += 500; await t.send(2, plain(d.answer).toUpperCase());
  t.time.now += 500; await t.send(1, ' ' + d.answer.normalize('NFD'));
  await assert.rejects(t.send(1, d.answer), { code: 'too_late' });
  v = await t.see(0);
  assert.equal(v.current.live.done.length, 2);
  t.time.now += 41000;
  v = await t.see(0);
  const [a, b, c, e] = t.ids;
  assert.deepEqual(places(v), [[c, 1], [b, 2], [a, 3], [e, 3]]);
  assert.deepEqual(v.current.last.rows.filter((r) => r.penalty).map((r) => r.id), [a, e]);
  await assert.rejects(t.go(1, { type: 'nextRound', step: 1 }), { code: 'host_only' });
  await t.go(0, { type: 'nextRound', step: 1 });
  await assert.rejects(t.go(0, { type: 'nextRound', step: 1 }), { code: 'too_late' });
  await t.go(0, { type: 'endGame', step: 2 });
  v = await t.see(1);
  assert.deepEqual(v.history, [{ gameId: 'nhin-hinh', rounds: 1, winners: [c] }]);
  assert.equal(v.night.standings[0].id, c);
});

test('every puzzle is complete and different', () => {
  assert.ok(PUZZLES.length > 70 && PUZZLES.every((p) => p.pictures && plain(p.answer)));
  assert.equal(new Set(PUZZLES.map((p) => plain(p.answer))).size, PUZZLES.length);
  assert.equal(new Set(PUZZLES.map((p) => p.pictures)).size, PUZZLES.length);
});

test('the three quick games rank correctly and end when all have played', async () => {
  let t = await table();
  await t.start('phan-xa'); t.play();
  await t.send(0, { ms: 300 }); await t.send(1, { early: true }); await t.send(2, { ms: 250 });
  await assert.rejects(t.send(3, { ms: 'x' }), { code: 'bad_action' });
  await t.send(3, { ms: 10 });
  let [a, b, c, d] = t.ids;
  assert.deepEqual(places(await t.see(0)), [[c, 1], [a, 2], [b, 3], [d, 3]]);

  t = await table(); await t.start('dung-giay'); t.play();
  const { target } = await t.data();
  await t.send(0, { ms: target + 300 }); await t.send(1, { ms: target - 100 }); await t.send(2, { ms: target + 100 }); await t.send(3, { ms: target });
  [a, b, c, d] = t.ids;
  assert.deepEqual(places(await t.see(0)), [[d, 1], [b, 2], [c, 2], [a, 4]]);

  t = await table(); await t.start('so-doc-nhat'); t.play();
  await assert.rejects(t.send(0, 99), { code: 'bad_action' });
  await t.send(0, 1); await t.send(1, 1); await t.send(2, 5); await t.send(3, 2);
  [a, b, c, d] = t.ids;
  assert.deepEqual(places(await t.see(0)), [[d, 1], [c, 2], [a, 3], [b, 3]]);
});

test('stork: best run counts, clock runs out', async () => {
  const t = await table(['An', 'Bình', 'Chi']);
  await t.start('co-bay', { goal: 'points', target: 10 }); t.play();
  await t.send(0, { score: 3, ms: 9000 }); await t.send(0, { score: 1, ms: 4000 });
  await t.send(1, { score: 3, ms: 9500 });
  assert.ok((await t.see(0)).current.live);
  t.time.now += 30000 + 1200;
  assert.deepEqual(places(await t.see(0)), [[t.ids[1], 1], [t.ids[0], 2], [t.ids[2], 3]]);
});

const teamsOf = async (t, i = 0) => { const { teams } = await t.see(i); const by = {}; t.ids.forEach((id, k) => (by[teams[id]] ??= []).push(k)); return by; };

test('teams: split, move, too small', async () => {
  const t = await table(['An', 'Bình', 'Chi', 'Dũng', 'Em']);
  await assert.rejects(t.go(1, { type: 'splitTeams', count: 2 }), { code: 'host_only' });
  await t.go(0, { type: 'splitTeams', count: 2 });
  const by = await teamsOf(t);
  assert.deepEqual(Object.values(by).map((x) => x.length).sort(), [2, 3]);
  await assert.rejects(t.go(1, { type: 'moveTeam', id: t.ids[2] }), { code: 'host_only' });
  const pair = Object.values(by).find((x) => x.length === 2);
  await t.go(pair[0], { type: 'moveTeam', id: t.ids[pair[0]] });
  await assert.rejects(t.start('ve-doan'), { code: 'teams_small' });
  assert.equal((await t.see(0)).current, null);
});

test('drawing: word only to drawers, lines only to the team, most words win, a pass gives nothing', async () => {
  const t = await table();
  await t.go(0, { type: 'splitTeams', count: 2 });
  const by = await teamsOf(t);
  await t.start('ve-doan', { who: 'last' }); t.play();
  const { list, drawers } = await t.data(), word = list[0];
  assert.equal(new Set(list).size, list.length);
  const roles = Object.fromEntries(Object.entries(by).map(([k, xs]) => [k, { draw: xs.find((i) => t.ids[i] === drawers[k]), guess: xs.find((i) => t.ids[i] !== drawers[k]) }]));
  const { t0, t1 } = roles;
  await t.send(t0.draw, { k: 0, lines: [[0, 10, 10, 20, 20]] });
  assert.equal((await t.see(t0.draw)).current.live.data.word, word);
  const mate = await t.see(t0.guess), rival = await t.see(t1.guess);
  for (const v of [mate, rival]) assert.ok(!JSON.stringify(v).includes(word));
  assert.equal(mate.current.live.data.lines.length, 1);
  assert.equal(rival.current.live.data.lines.length, 0);
  await assert.rejects(t.send(t0.draw, { k: 0, lines: [[0, 10, 1e9]] }), { code: 'bad_action' });
  await assert.rejects(t.send(t1.guess, 'sai bét'), { code: 'guess_wrong' });
  t.time.now += 900; await t.send(t1.guess, word.normalize('NFD').toUpperCase());
  await t.send(t1.draw, { k: 0, lines: [[0, 1, 1, 2, 2]] }); // too late, the word is over
  assert.equal((await t.see(t1.draw)).current.live.data.lines.length, 0);
  t.time.now += 900; await t.send(t0.guess, { k: 0, pass: true });
  await assert.rejects(t.send(t0.draw, { k: 0, pass: true }), { code: 'too_late' });
  assert.equal((await t.see(t0.draw)).current.live.data.word, list[1]);
  assert.deepEqual((await t.see(0)).current.live.data.scores, { t0: 0, t1: 1 });
  await t.send(t0.guess, list[1]); // one each: t1 was first
  t.time.now += 60000;
  let v = await t.see(0);
  assert.deepEqual(v.current.last.shown.log.t0.map((x) => [x.word, x.hit]), [[word, false], [list[1], true]]);
  assert.deepEqual(places(v), [['t1', 1], ['t0', 2]]);
  assert.deepEqual(v.current.standings.map((r) => [r.id, r.points]), [['t1', 1], ['t0', 0]]);
  assert.deepEqual(v.night.standings.filter((r) => r.points === 1).map((r) => r.id).sort(), by.t1.map((i) => t.ids[i]).sort());
  await t.go(0, { type: 'nextRound', step: 1 }); // the other member draws
  const d = (await t.data()).drawers;
  assert.equal(d.t0, t.ids[t0.guess]);
  t.play();
  await t.go(t0.guess, { type: 'leave' });
  await t.see(t1.draw);
  assert.equal((await t.data()).drawers.t0, t.ids[t0.draw]);
});

test('guess the word: turns, hidden from the guesser, ranked by hits', async () => {
  const t = await table();
  await t.go(0, { type: 'splitTeams', count: 2 });
  const by = await teamsOf(t);
  await t.start('doan-chu'); t.play();
  const d = await t.data();
  const [first, second] = d.queue;
  const role = (team) => ({ guess: by[team].find((i) => t.ids[i] === d.guessers[team]), clue: by[team].find((i) => t.ids[i] !== d.guessers[team]) });
  const a = role(first), b = role(second);
  await assert.rejects(t.send(a.clue, { go: true }), { code: 'too_late' });
  await t.send(a.guess, { go: true });
  assert.ok(!JSON.stringify(await t.see(a.guess)).includes(d.pool[0]));
  assert.equal((await t.see(a.clue)).current.live.data.word, d.pool[0]);
  await assert.rejects(t.send(b.clue, { k: 0, hit: true }), { code: 'too_late' });
  await t.send(a.clue, { k: 0, hit: true });
  await assert.rejects(t.send(a.clue, { k: 0, hit: true }), { code: 'too_late' });
  await t.send(a.clue, { k: 1 });
  t.time.now += 30000;
  const v = await t.see(b.clue);
  assert.equal(v.current.live.data.team, second);
  assert.deepEqual(v.current.live.data.scores, { [first]: { hits: 1 } });
  await t.send(b.guess, { go: true });
  await t.send(b.clue, { k: 2, hit: true }); await t.send(b.clue, { k: 3, hit: true });
  t.time.now += 30000;
  assert.deepEqual(places(await t.see(0)), [[second, 1], [first, 2]]);
});

test('truths and lies: authors stay secret, points for truth and person', async () => {
  const t = await table();
  await t.go(0, { type: 'splitTeams', count: 2 });
  const by = await teamsOf(t);
  await t.start('that-bia'); t.play();
  await assert.rejects(t.send(0, { yes: ['a', 'b'], no: ['c', 'd'] }), { code: 'facts_missing' });
  for (const i of [0, 1, 2, 3]) await t.send(i, { yes: [1, 2, 3].map((k) => `thật ${i}${k}`), no: [4, 5].map((k) => `bịa ${i}${k}`) });
  const [x, y] = by.t0;
  let v = await t.see(x);
  assert.equal(v.current.live.data.stage, 'guess');
  assert.equal(v.current.live.data.facts.length, 5);
  assert.ok(!/truth|"by"/.test(JSON.stringify(v)));
  const sheet = (await t.data()).sheets.t0;
  assert.ok(sheet.every((f) => by.t1.some((i) => t.ids[i] === f.by)));
  await t.send(x, { i: 0, truth: sheet[0].truth });
  await t.send(y, { i: 0, who: sheet[0].by });
  await t.send(y, { i: 1, truth: !sheet[1].truth });
  assert.deepEqual((await t.see(x)).current.live.data.marks[0], { truth: sheet[0].truth, who: sheet[0].by });
  await t.send(x, { done: true }); await t.send(by.t1[0], { done: true });
  v = await t.see(0);
  assert.deepEqual(v.current.last.shown.scores, { t0: 3, t1: 0 });
  assert.deepEqual(places(v), [['t0', 1], ['t1', 2]]);
  await t.go(0, { type: 'nextRound', step: 1 }); t.play();
  v = await t.see(0);
  assert.equal(v.current.live.data.stage, 'guess', 'nobody writes twice');
});

test('Ma Sói: roles stay secret, night, day, vote, village wins', async () => {
  const t = await table(['An', 'Bình', 'Chi', 'Dũng', 'Em']);
  await t.start('ma-soi'); t.play();
  const { roles } = await t.data();
  const who = (r) => t.ids.findIndex((id) => roles[id] === r), id = (r) => t.ids[who(r)];
  const [wolf, seer, guard, farmer] = ['wolf', 'seer', 'guard', 'villager'].map(who);
  const other = t.ids.findIndex((x, i) => roles[x] === 'villager' && i !== farmer);
  for (let i = 0; i < 5; i++) {
    const d = (await t.see(i)).current.live.data;
    assert.equal(d.role, roles[t.ids[i]]);
    assert.equal(!!d.pack, i === wolf);
    assert.ok(!Object.values(roles).some((r) => JSON.stringify(d).includes(`":"${r}"`) && r !== d.role));
  }
  for (let i = 0; i < 5; i++) await t.send(i, { stage: 'role1' });
  await assert.rejects(t.send(wolf, { stage: 'night1', who: id('wolf') }), { code: 'bad_action' });
  await t.send(wolf, { stage: 'night1', who: t.ids[farmer] });
  assert.ok(!JSON.stringify((await t.see(other)).current.live.data).includes('packPicks'));
  await t.send(seer, { stage: 'night1', who: id('wolf') });
  assert.deepEqual((await t.see(seer)).current.live.data.seen, { [id('wolf')]: true });
  assert.equal((await t.see(guard)).current.live.data.seen, undefined);
  await t.send(guard, { stage: 'night1', who: t.ids[farmer] });
  for (const i of [farmer, other]) await t.send(i, { stage: 'night1', who: id('seer') });
  let d = (await t.see(0)).current.live.data;
  assert.equal(d.stage, 'dawn'); assert.deepEqual(d.died, [], 'the guard saved them');
  t.time.now += 9000;
  await assert.rejects(t.send(0, { stage: 'night1' }), { code: 'too_late' });
  for (let i = 0; i < 5; i++) await t.send(i, { stage: 'day1' });
  for (const i of [seer, guard, farmer]) await t.send(i, { stage: 'vote1', who: id('wolf') });
  await t.send(other, { stage: 'vote1', who: 'none' });
  await t.send(wolf, { stage: 'vote1', who: id('seer') });
  d = (await t.see(0)).current.live.data;
  assert.equal(d.hanged, id('wolf')); assert.deepEqual(d.out, { [id('wolf')]: 'wolf' });
  t.time.now += 9000;
  const v = await t.see(0);
  assert.equal(v.current.last.shown.winner, 'village');
  assert.equal(v.current.last.rows.filter((r) => r.place === 1).length, 4);
  assert.equal(v.current.last.rows.at(-1).id, id('wolf'));
});

test('Ma Sói: witch, silent clocks, leaving, wolves win', async () => {
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const t = await table(names);
  await t.start('ma-soi'); t.play();
  const { roles } = await t.data();
  const all = (r) => t.ids.map((x, i) => i).filter((i) => roles[t.ids[i]] === r);
  const [w1, w2] = all('wolf'), [witch] = all('witch'), [guard] = all('guard'), [seer] = all('seer'), [v1, v2] = all('villager');
  t.time.now += 25000; await t.see(0);
  await t.send(w1, { stage: 'night1', who: t.ids[v1] }); await t.send(w2, { stage: 'night1', who: t.ids[v2] });
  for (const i of [witch, seer, v1, v2]) await t.send(i, { stage: 'night1', who: t.ids[w1] });
  await t.send(guard, { stage: 'night1', who: t.ids[guard] });
  assert.equal((await t.see(0)).current.live.data.stage, 'night', 'wolves must agree');
  await t.send(w2, { stage: 'night1', who: t.ids[v1] });
  assert.equal((await t.see(witch)).current.live.data.victim, t.ids[v1]);
  assert.equal((await t.see(seer)).current.live.data.victim, undefined);
  await t.send(witch, { stage: 'witch1', who: t.ids[v2] });
  assert.equal((await t.see(0)).current.live.data.stage, 'witch', 'length does not reveal the witch');
  t.time.now += 20000;
  const d = (await t.see(0)).current.live.data;
  assert.deepEqual([...d.died].sort(), [t.ids[v1], t.ids[v2]].sort());
  await assert.rejects(t.send(v1, { stage: 'dawn1' }), { code: 'too_late' });
  const last = [seer, guard].find((i) => i !== 0);
  await t.go(last, { type: 'leave' });
  t.time.now += 9000;
  const v = await t.see(w1);
  assert.equal(v.current.last.shown.winner, 'wolves');
  assert.deepEqual(v.current.last.rows.filter((r) => r.place === 1).map((r) => r.id).sort(), [t.ids[w1], t.ids[w2]].sort());
});

test('people come and go in the middle of a round', async () => {
  const t = await table(['An', 'Bình', 'Chi']);
  await t.start('phan-xa'); t.play();
  const late = await t.s.join({ code: t.code, name: 'Muộn' });
  assert.equal(late.view.current.live.playing, false);
  await assert.rejects(t.s.act({ code: t.code, token: late.token, action: { type: 'input', n: 1, value: { ms: 200 } } }), { code: 'next_round' });
  await t.send(1, { ms: 300 });
  await t.go(0, { type: 'leave' }); // the host
  await t.send(2, { ms: 200 });
  let v = await t.see(1);
  assert.deepEqual(places(v), [[t.ids[2], 1], [t.ids[1], 2]]);
  assert.equal(v.hostId, t.ids[1]);
  await assert.rejects(t.see(0), { code: 'no_seat' });
  const back = await t.s.join({ code: t.code, name: 'an' });
  assert.equal(back.view.me, t.ids[0]);
  await t.go(1, { type: 'kick', id: t.ids[0] });
  await assert.rejects(t.s.view({ code: t.code, token: back.token }), { code: 'no_seat' });
});

test('refuses bad input', async () => {
  const t = await table(['An', 'Bình']);
  await assert.rejects(t.s.join({ code: t.code, name: 'aN' }), { code: 'name_taken' });
  await assert.rejects(t.s.join({ code: 'ZZZ', name: 'x' }), { code: 'no_room' });
  await assert.rejects(t.s.view({ code: t.code, token: undefined }), { code: 'no_seat' });
  await assert.rejects(t.go(0, { type: 'constructor' }), { code: 'bad_action' });
  await assert.rejects(t.start('constructor'), { code: 'no_game' });
  await t.go(1, { type: 'leave' });
  await assert.rejects(t.start('phan-xa'), { code: 'need_players' });
  assert.equal((await t.see(0)).current, null);
});

test('ten phones answer at the same moment; no phone receives a token', async () => {
  const s = createService(memoryStore(), { clock: () => now });
  let now = 1e12;
  const host = await s.create({ name: 'Host' });
  const code = host.view.code;
  const seats = [host, ...await Promise.all(Array.from({ length: 9 }, (_, i) => s.join({ code, name: 'P' + i })))];
  await s.act({ code, token: host.token, action: { type: 'startGame', id: 'phan-xa', step: 0 } });
  now += 4000;
  await Promise.all(seats.map((x, i) => s.act({ code, token: x.token, action: { type: 'input', n: 1, value: { ms: 200 + i } } })));
  const { view } = await s.view({ code, token: host.token });
  assert.equal(view.current.last.rows.length, 10);
  for (const x of seats) assert.ok(!JSON.stringify(view).includes(x.token));
});

test('the finder list matches the games', () => {
  assert.deepEqual(CATALOG.map((g) => g.id).sort(), Object.keys(GAMES).sort());
  for (const { id, time, options, ...rest } of CATALOG) {
    const g = GAMES[id];
    assert.deepEqual(options, g.options, id);
    if (options) assert.deepEqual(Object.keys(G[id].options), options, id);
    assert.deepEqual(rest, { type: g.type, min: g.min, max: g.max, ...(g.calm && { calm: true }), ...(g.tally && { card: true }) }, id);
    assert.equal(time, roundTime(g), id);
    assert.ok(G[id]?.rules.length && SCREENS[id]?.html, id);
    assert.ok(gameIcon(id).includes('<path') || gameIcon(id).includes('<g'), `${id} has no picture in icons.js`);
  }
});

test('guess the word alone in a team: everyone can score, also the last guesser', async () => {
  for (const names of [['An', 'Bình'], ['An', 'Bình', 'Chi']]) {
    const t = await table(names);
    await t.start('doan-chu'); t.play();
    const d = await t.data();
    let k = 0;
    for (const team of d.queue) {
      const g = t.ids.indexOf(d.guessers[team]);
      await t.send(g, { go: true });
      for (const i of names.keys()) if (i !== g) await t.send(i, { k: k++, hit: true });
      t.time.now += 30000; await t.see(0);
    }
    const v = await t.see(0);
    assert.ok(Object.values(v.current.last.shown.answers).every((x) => x.hits === names.length - 1), `${names.length} people`);
    assert.ok(v.current.last.rows.every((r) => r.place === 1));
  }
});

test('guess the word: a turn nobody starts begins by itself, and is skipped when that phone is off', async () => {
  const t = await table(['An', 'Bình']);
  await t.start('doan-chu'); t.play();
  const d = await t.data(), [a, b] = d.queue.map((x) => t.ids.indexOf(d.guessers[x]));
  const wait = async (ms, who) => { for (let left = ms; left > 0; left -= 5000) { t.time.now += 5000; for (const i of who) await t.see(i); } };
  await wait(45000, [0, 1]);
  let v = await t.see(a);
  assert.equal(v.current.live.data.on, true); assert.equal(v.current.live.data.guesser, t.ids[a]);
  await wait(30000, [a]); // b's phone goes off, and its turn comes
  await wait(45000, [a]);
  v = await t.see(a);
  assert.deepEqual(v.current.last.shown.answers, { [d.queue[0]]: { hits: 0 }, [d.queue[1]]: { hits: 0 } });
});

test('a phone that is off is not waited for, gets no place, and can be replaced by another phone', async () => {
  const t = await table(['An', 'Bình', 'Chi']);
  const wait = async (ms, who) => { for (let left = ms; left > 0; left -= 5000) { t.time.now += 5000; for (const i of who) await t.see(i); } };
  await wait(30000, [0, 1]);
  let v = await t.see(0);
  assert.deepEqual(v.players.map((p) => p.away), [false, false, true]);
  await assert.rejects(t.s.join({ code: t.code, name: 'chi' }), { code: 'name_taken' });
  await t.start('so-doc-nhat'); t.play();
  assert.equal((await t.see(0)).current.live.total, 2);
  await t.send(0, 1); await t.send(1, 2);
  v = await t.see(0);
  assert.deepEqual(v.current.last.rows.map((r) => r.id).sort(), [t.ids[0], t.ids[1]]);
  // The phone comes on again: it plays on as if nothing happened.
  assert.equal((await t.see(2)).players[2].away, false);
  await t.go(0, { type: 'nextRound', step: 1 }); t.play();
  await t.send(0, 1, 2); await t.send(1, 2, 2);
  v = await t.see(0);
  assert.ok(v.current.live); assert.equal(v.current.live.total, 3);
  await wait(65000, [0, 1]);
  const other = await t.s.join({ code: t.code, name: 'chi' });
  assert.equal(other.view.me, t.ids[2]);
  await assert.rejects(t.see(2), { code: 'no_seat' });
});

test('noting that a phone is present does not make other phones redraw, and a room asleep wakes up whole', async () => {
  const t = await table(['An', 'Bình']);
  const look = (i, since) => t.s.view({ code: t.code, token: t.seats[i].token, since });
  const { version } = await look(0);
  t.time.now += 12000; await look(1);
  assert.equal((await look(0, version)).same, true);
  await t.start('so-doc-nhat'); t.play();
  await t.send(0, 1);
  t.time.now += 26000; // both phones were off; the first to wake does not end the round alone
  const v = await t.see(0);
  assert.ok(v.players.every((p) => !p.away));
});

test('Ma Sói: a phone that is off is skipped, not killed', async () => {
  const t = await table(['An', 'Bình', 'Chi', 'Dũng', 'Em']);
  const wait = async (ms, who) => { for (let left = ms; left > 0; left -= 5000) { t.time.now += 5000; for (const i of who) await t.see(i); } };
  await t.start('ma-soi');
  await wait(30000, [0, 1, 2, 3]);
  const d = await t.data();
  if (d.stage === 'role') for (const i of [0, 1, 2, 3]) await t.send(i, { stage: 'role1' }).catch(() => {});
  await t.see(0);
  assert.notEqual((await t.data()).stage, 'role');
  assert.ok((await t.data()).alive.includes(t.ids[4]));
});

test('truths and lies: whoever writes nothing gives the points away', async () => {
  const t = await table(['An', 'Bình']);
  await t.start('that-bia'); t.play();
  await t.send(0, { yes: ['a', 'b', 'c'], no: ['d', 'e'] }); await t.send(1, { skip: true });
  let v = await t.see(0);
  assert.equal(v.current.live.data.free, 5);
  const { sheets } = await t.data(), mine = v.current.live.unit, other = mine === 't0' ? 't1' : 't0';
  for (let i = 0; i < 4; i++) await t.send(1, { i, truth: sheets[other][i].truth });
  await t.send(0, { done: true }); await t.send(1, { done: true });
  v = await t.see(0);
  assert.deepEqual(v.current.last.shown.scores, { [mine]: 5, [other]: 4 });
  await t.go(0, { type: 'nextRound', step: 1 }); t.play();
  assert.ok(!(await t.see(1)).current.live.data.wrote.includes(t.ids[1]), 'asked again');
});

test('team points stay with each member when the room becomes too small for teams', async () => {
  const t = await table();
  await t.start('doan-chu', { target: 3 }); t.play();
  const d = await t.data(), { teams } = (await t.see(0)).current.live, win = d.queue[0], at = (id) => t.ids.indexOf(id);
  await t.send(at(d.guessers[win]), { go: true });
  await t.send(at(teams[win].find((id) => id !== d.guessers[win])), { k: 0, hit: true });
  t.time.now += 30000; await t.see(0);
  await t.send(at(d.guessers[d.queue[1]]), { go: true });
  t.time.now += 30000;
  let v = await t.see(0);
  assert.deepEqual(v.current.standings.map((r) => [r.id, r.points]), [[win, 1], [d.queue[1], 0]]);
  const gone = at(teams[d.queue[1]].find((id) => id !== t.ids[0]));
  await t.go(gone, { type: 'leave' });
  await t.go(0, { type: 'nextRound', step: 1 }); t.play();
  for (let i = 0; i < 9 && (await t.see(0)).current.live; i++) t.time.now += 30000;
  v = await t.see(0);
  const points = Object.fromEntries(v.current.standings.map((r) => [r.id, r.points]));
  for (const id of teams[win]) assert.equal(points[id], 1);
  assert.equal(points[t.ids[gone]], 0);
});

test('sitting a game out: nobody waits, the room goes on, and coming back works', async () => {
  const t = await table(['An', 'Bình', 'Chi']);
  await assert.rejects(t.go(1, { type: 'sitOut' }), { code: 'too_late' });
  await t.start('so-doc-nhat'); t.play();
  await t.go(2, { type: 'sitOut' });
  let v = await t.see(2);
  assert.equal(v.current.live.playing, false); assert.equal(v.players[2].out, true); assert.equal(v.current.live.total, 2);
  await assert.rejects(t.send(2, 3), { code: 'next_round' });
  await t.send(0, 1); await t.send(1, 2);
  v = await t.see(2);
  assert.deepEqual(v.current.last.rows.map((r) => r.id), [t.ids[0], t.ids[1]]);
  await t.go(0, { type: 'nextRound', step: 1 }); t.play();
  assert.deepEqual((await t.see(0)).current.live.total, 2);
  await t.send(0, 1, 2); await t.send(1, 2, 2);
  await t.go(2, { type: 'sitIn' });
  await t.go(0, { type: 'nextRound', step: 2 }); t.play();
  assert.equal((await t.see(2)).current.live.playing, true);
  for (const i of [0, 1, 2]) await t.go(i, { type: 'sitOut' }); // the last one out ends the game
  v = await t.see(0);
  assert.equal(v.current, null); assert.ok(v.players.every((p) => !p.out));
  await t.go(0, { type: 'startGame', id: 'phan-xa', step: v.step });
});

test('sitting out of any game never blocks it', async () => {
  for (const id of Object.keys(GAMES)) {
    const t = await table(['An', 'Bình', 'Chi', 'Dũng', 'Em']);
    await t.start(id); t.play(); await t.see(0);
    await t.go(1, { type: 'sitOut' });
    let v = await t.see(0);
    for (let i = 0; i < 700 && v.current.live; i++) { t.time.now += 20000; v = await t.see(i % 5); }
    assert.ok(v.current.last, id);
    await t.go(0, { type: 'nextRound', step: 1 }); t.play();
    assert.equal((await t.see(1)).current.live.playing, false, id);
  }
});

test('puzzles: no accepted answer belongs to two puzzles', () => {
  const all = PUZZLES.flatMap((p) => [...new Set([p.answer, ...p.also].map(plain))]);
  assert.equal(new Set(all).size, all.length);
});

test('teams: everyone picks their own, and whoever does not is put in the smallest', async () => {
  const t = await table(['An', 'Bình', 'Chi', 'Dũng', 'Em']);
  await assert.rejects(t.go(1, { type: 'askTeams' }), { code: 'host_only' });
  await t.go(0, { type: 'askTeams' });
  assert.ok((await t.see(3)).ask.ago < 1000);
  await t.go(1, { type: 'pickTeam', team: 't1' }); await t.go(2, { type: 'pickTeam', team: 't1' }); await t.go(3, { type: 'pickTeam', team: 't0' });
  await assert.rejects(t.go(3, { type: 'pickTeam', team: 't2' }), { code: 'bad_action' });
  const { teams } = await t.see(0);
  assert.deepEqual(t.ids.map((id) => teams[id]), [null, 't1', 't1', 't0', null]);
  await t.start('ve-doan');
  const v = await t.see(0);
  assert.equal(v.current.live.teams.t0.length + v.current.live.teams.t1.length, 5);
  assert.ok(v.current.live.teams.t1.includes(t.ids[1]) && v.current.live.teams.t1.includes(t.ids[2]) && v.current.live.teams.t0.includes(t.ids[3]));
  await assert.rejects(t.go(1, { type: 'pickTeam', team: 't0' }), { code: 'too_late' });
});

test('drawing one phone: the same one for everybody, host only, never in a round', async () => {
  const t = await table();
  await assert.rejects(t.go(1, { type: 'drawPhone' }), { code: 'host_only' });
  await t.go(0, { type: 'drawPhone' });
  const seen = await Promise.all(t.ids.map((_, i) => t.see(i)));
  assert.equal(new Set(seen.map((v) => JSON.stringify(v.lucky))).size, 1);
  assert.ok(t.ids.includes(seen[0].lucky.ids[seen[0].lucky.pick]));
  await assert.rejects(t.go(0, { type: 'drawPhone' }), { code: 'too_late' }); // not twice at once
  await t.start('so-doc-nhat'); assert.equal((await t.see(0)).lucky, null);
  await assert.rejects(t.go(0, { type: 'drawPhone' }), { code: 'too_late' });
});
