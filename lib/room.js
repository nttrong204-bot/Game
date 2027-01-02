// Room rules as plain functions on plain data. No network, no database.
import { standings, roundResult } from './score.js';
import { GAMES } from './games/index.js';

export const MAX_PLAYERS = 12;
const READY_MS = 4000; // countdown, so every phone has loaded the round
export const SPIN_MS = 4500, WHEEL_MAX = 12; // the wheel turns this long, with at most this many games on it
export const LUCKY_WAIT = 1800; // the draw of one phone starts this much later, so that every phone has heard of it
const GRACE_MS = 1200; // an answer sent in the last moment may still be on its way
// A phone asks every second or two while its screen is on. Silent for AWAY_MS: nobody waits for it.
// Silent for TAKE_MS: its owner may come back on another phone by typing the same name.
const AWAY_MS = 25000, TAKE_MS = 60000;
const WHO = ['none', 'last', 'notFirst']; // who takes the penalty
const SCORING = ['rank']; // ways to score a round; see score.js

export class RoomError extends Error {
  constructor(code) { super(code); this.code = code; }
}
const fail = (code) => { throw new RoomError(code); };
const need = (ok, code) => { if (!ok) fail(code); };
const clean = (v, max) => [...String(v ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
const same = (a, b) => a.toLocaleLowerCase('vi') === b.toLocaleLowerCase('vi');
const active = (room) => room.players.filter((p) => !p.left);
// Someone may sit a game out and stay in the room. That ends with the game.
const players = (room) => active(room).filter((p) => !p.out);
// room.since: when the room woke up after every phone had been silent, so nobody counts as away right then.
const silent = (room, p, now) => (p.seen == null ? 0 : now - Math.max(p.seen, room.since ?? 0));
const isAway = (room, p, now) => silent(room, p, now) > AWAY_MS;
export const awayIn = (room, now) => active(room).filter((p) => isAway(room, p, now)).map((p) => p.id);
export function touch(room, id, now) {
  const last = Math.max(0, ...active(room).map((p) => p.seen ?? 0));
  if (now - last > AWAY_MS) room.since = now;
  const me = room.players.find((p) => p.id === id);
  me.seen = Math.max(now, me.seen ?? 0);
}

const int = (v, min, max, or) => (Number.isFinite(+v) && v !== '' && v != null ? Math.min(max, Math.max(min, Math.round(+v))) : or);

export function createRoom(code) {
  return { code, hostId: null, step: 0, nextId: 1, players: [], teams: {}, teamCount: 2, used: {}, store: {}, current: null, history: [] };
}

export function addPlayer(room, rawName, token, now = 0) {
  const name = clean(rawName, 16);
  need(name, 'name');
  const old = room.players.find((p) => same(p.name, name));
  need(!old || old.left || silent(room, old, now) > TAKE_MS, 'name_taken');
  need((old && !old.left) || active(room).length < MAX_PLAYERS, 'full');
  let player = old; // back after leaving, or on another phone: same seat and score
  if (player) Object.assign(player, { name, token, left: false, out: false });
  else room.players.push(player = { id: 'p' + room.nextId++, name, token, left: false });
  room.hostId ??= player.id;
  touch(room, player.id, now);
  return player;
}

function removePlayer(room, id) {
  room.players.find((p) => p.id === id).left = true;
  if (room.hostId === id) room.hostId = active(room)[0]?.id ?? null;
}

// Teams: room.teams is { playerId: 't0' | 't1' | 't2' }. Newcomers go to the smallest team.
const teamIds = (room) => ['t0', 't1', 't2'].slice(0, room.teamCount);
function teamsOf(room) {
  const out = Object.fromEntries(teamIds(room).map((t) => [t, []]));
  for (const p of players(room)) out[room.teams[p.id]]?.push(p.id);
  return out;
}
// Two or three people: everyone is a team of one.
export const TEAMS_FROM = 4;
function fillTeams(room) {
  const people = players(room);
  if (people.length < TEAMS_FROM) {
    room.teamCount = Math.max(2, people.length);
    room.teams = Object.fromEntries(people.map((p, i) => [p.id, 't' + i]));
    return;
  }
  if (room.teamCount * 2 > people.length) room.teamCount = 2;
  for (const p of people) if (!teamIds(room).includes(room.teams[p.id])) {
    room.teams[p.id] = null;
    const teams = teamsOf(room);
    room.teams[p.id] = teamIds(room).reduce((a, b) => (teams[b].length < teams[a].length ? b : a));
  }
}

const HOST_ONLY = ['startGame', 'spin', 'nextRound', 'endGame', 'kick', 'splitTeams', 'askTeams', 'drawPhone'];
// Two people can press these at the same moment, so the second press is refused.
const STEPPED = ['startGame', 'nextRound', 'endGame'];

// What a game keeps between rounds, for as long as the room lives.
const storeOf = (room) => (room.store[room.current.gameId] ??= {});

function beginRound(room, env) {
  const cur = room.current, game = GAMES[cur.gameId];
  let ids = players(room).map((p) => p.id);
  need(ids.length >= game.min, 'need_players');
  if (game.seats && ids.length > game.seats) { // phones that are on first, then whoever has played least
    const sat = cur.turns.sat ??= {}, off = awayIn(room, env.now), key = (id) => (off.includes(id) ? 1e6 : 0) + (sat[id] ?? 0);
    const seated = [...ids].sort((a, b) => key(a) - key(b)).slice(0, game.seats);
    ids = ids.filter((id) => seated.includes(id));
  }
  if (game.seats) for (const id of ids) { cur.turns.sat ??= {}; cur.turns.sat[id] = (cur.turns.sat[id] ?? 0) + 1; }
  let teams = null;
  if (game.type === 'team') {
    fillTeams(room);
    teams = teamsOf(room);
    // Between rounds someone may have gone: a team left with one person gets another from the largest team.
    for (let small; cur.rounds.length && ids.length >= TEAMS_FROM && (small = teamIds(room).find((t) => teams[t].length < 2)); teams = teamsOf(room)) {
      const big = teamIds(room).reduce((a, b) => (teams[b].length > teams[a].length ? b : a));
      room.teams[teams[big].at(-1)] = small;
    }
    need(ids.length < TEAMS_FROM || Object.values(teams).every((t) => t.length >= 2), 'teams_small');
  }
  room.lucky = room.ask = null;
  const used = room.used[cur.gameId] ??= [];
  const data = game.begin({ ids, teams, store: storeOf(room), used, turns: cur.turns, option: cur.option, rng: env.rng, last: cur.rounds.at(-1), past: cur.rounds.map((r) => r.pts) });
  if (used.length > 200) used.splice(0, used.length - 200);
  const startsAt = env.now + READY_MS;
  cur.live = { n: cur.rounds.length + 1, ids, teams, data, inputs: {}, startsAt, endsAt: startsAt + game.seconds * 1000 };
}

// Who is competing right now: players, or teams that still have someone here.
const hereIn = (room) => new Set(players(room).map((p) => p.id));
const playing = (room) => {
  const { live } = room.current, here = hereIn(room);
  return live.teams ? Object.keys(live.teams).filter((t) => live.teams[t].some((id) => here.has(id))) : live.ids.filter((id) => here.has(id));
};
const unitOf = (live, id) => (live.teams ? Object.keys(live.teams).find((t) => live.teams[t].includes(id)) : id);

// Whom the round waits for: those whose phone is on. If that is nobody, everyone.
const awake = (room, now) => { const gone = new Set(awayIn(room, now)); return new Set([...hereIn(room)].filter((id) => !gone.has(id))); };
const expected = (room, now) => {
  const { live } = room.current, on = awake(room, now), all = playing(room);
  const some = all.filter((u) => (live.teams ? live.teams[u].some((id) => on.has(id)) : on.has(u)));
  return some.length && !GAMES[room.current.gameId].helpers ? some : all; // with helpers, the game itself skips a turn
};
// Units whose phones were off for the whole round get no place in it, as long as two others do.
function present(room, now) {
  const { live } = room.current, all = playing(room), on = awake(room, now);
  const was = (id) => on.has(id) || (hereIn(room).has(id) && room.players.find((p) => p.id === id).seen >= live.startsAt);
  const some = all.filter((u) => (live.teams ? live.teams[u].some(was) : was(u)));
  return some.length > 1 ? some : all;
}

// Phones ask often; the first request after a round has ended closes it.
export function isDue(room, now) {
  const live = room.current?.live;
  if (!live) return false;
  if (now >= live.endsAt + GRACE_MS) return true;
  if (now < live.startsAt) return false;
  const game = GAMES[room.current.gameId];
  return stepDue(game, room, now) || allDone(game, room.current, expected(room, now));
}
const stepDue = (game, room, now) => { const { live } = room.current; return !!game.stepDue?.(live, awake(room, now), now - live.startsAt, hereIn(room)); };
const allDone = (game, cur, ids) => (game.untilTime ? !!game.finished?.(cur.live, ids) : ids.every((id) => cur.live.inputs[id]));

export function tick(room, now, rng) {
  if (!isDue(room, now)) return;
  const cur = room.current, { live } = cur, game = GAMES[cur.gameId];
  while (stepDue(game, room, now)) game.step(live, awake(room, now), { at: now - live.startsAt, members: hereIn(room), used: room.used[cur.gameId], store: storeOf(room), rng });
  if (now < live.endsAt + GRACE_MS && !allDone(game, cur, expected(room, now))) return;
  const order = game.order(live, present(room, now)).filter((t) => t.length);
  for (const r of cur.rounds) delete r.shown; // only the latest is ever shown
  cur.rounds.push({ order, teams: live.teams, shown: game.reveal(live), ...(game.tally && { pts: game.tally(live) }) });
  cur.live = null;
}

const actions = {
  startGame(room, me, a, env) {
    need(!room.current, 'too_late');
    need(Object.hasOwn(GAMES, a.id), 'no_game');
    if (GAMES[a.id].calm) a = { ...a, who: 'none', goal: 'rounds', target: 99 };
    if (GAMES[a.id].tally) a = { ...a, goal: 'rounds' }; // card points have no common target
    room.wheel = null;
    const who = WHO.includes(a.who) ? a.who : 'none';
    room.current = {
      gameId: a.id, option: GAMES[a.id].options?.find((o) => o === a.option) ?? GAMES[a.id].options?.[0], scoring: SCORING.includes(a.scoring) ? a.scoring : SCORING[0],
      goal: a.goal === 'points' ? 'points' : 'rounds', target: int(a.target, 1, 99, 5), turns: {}, who, penalty: who === 'none' ? '' : clean(a.penalty, 60), rounds: [], live: null,
    };
    beginRound(room, env);
  },
  // The wheel: the server picks, so every phone sees the same game come up.
  spin(room, me, a, env) {
    need(!room.current && !(room.wheel && env.now < room.wheel.at + SPIN_MS), 'too_late');
    const n = active(room).length, last = room.history.at(-1)?.gameId;
    let ids = [...new Set(Array.isArray(a.ids) ? a.ids : [])].filter((id) => typeof id === 'string' && Object.hasOwn(GAMES, id) && n >= GAMES[id].min && n <= GAMES[id].max);
    need(ids.length, 'no_game');
    if (ids.length > 1) ids = ids.filter((id) => id !== last); // not the same game twice in a row
    while (ids.length > WHEEL_MAX) ids.splice(env.rng.int(ids.length), 1);
    room.wheel = { n: (room.wheel?.n ?? room.spins ?? 0) + 1, at: env.now, ids, pick: env.rng.int(ids.length) };
    room.spins = room.wheel.n;
  },
  nextRound(room, me, a, env) {
    need(room.current && !room.current.live, 'too_late');
    beginRound(room, env);
  },
  endGame(room) {
    need(room.current, 'too_late');
    room.current.live = null; // an unfinished round does not count
    for (const r of room.current.rounds) delete r.shown; // photos and drawings go away here
    if (room.current.rounds.length) room.history.push(room.current);
    room.current = null;
    for (const p of room.players) p.out = false;
  },
  input(room, me, a, env) {
    const live = room.current?.live;
    need(live && live.n === a.n && env.now >= live.startsAt, 'too_late');
    need(live.ids.includes(me.id) && !me.out, 'next_round');
    const game = GAMES[room.current.gameId];
    const unit = unitOf(live, me.id), before = live.inputs[unit];
    need(!before || game.untilTime || game.helpers, 'too_late');
    const kept = game.input({ live, before, id: me.id, host: room.hostId === me.id, unit, used: room.used[room.current.gameId], value: a.value, at: env.now - live.startsAt, store: storeOf(room), rng: env.rng, clean, fail });
    if (kept !== undefined) live.inputs[unit] = kept;
  },
  splitTeams(room, me, a, env) {
    need(!room.current, 'too_late');
    room.teamCount = int(a.count, 2, 3, 2);
    room.teams = {};
    const ids = active(room).map((p) => p.id);
    for (let i = 0; ids.length; i++) room.teams[ids.splice(env.rng.int(ids.length), 1)[0]] = 't' + (i % room.teamCount);
  },
  moveTeam(room, me, a) { // the host may move anyone, everyone may move themselves
    need(!room.current, 'too_late');
    need(a.id === me.id || room.hostId === me.id, 'host_only');
    need(active(room).some((p) => p.id === a.id), 'no_player');
    if (!Object.values(room.teams).some(Boolean)) fillTeams(room); // while people are choosing, the others stay open
    const list = teamIds(room);
    room.teams[a.id] = list[(list.indexOf(room.teams[a.id]) + 1) % list.length];
  },
  // Everybody picks a team on their own phone. Whoever has not picked when the game starts is put in the smallest one.
  askTeams(room, me, a, env) {
    need(!room.current, 'too_late');
    need(players(room).length >= TEAMS_FROM, 'need_players');
    if (room.teamCount * 2 > players(room).length) room.teamCount = 2;
    room.teams = {};
    room.ask = { n: room.asks = (room.asks ?? 0) + 1, at: env.now };
  },
  pickTeam(room, me, a) {
    need(!room.current, 'too_late');
    need(teamIds(room).includes(a.team), 'bad_action');
    room.teams[me.id] = a.team;
  },
  // One phone out of all that are on, drawn by the server. Not during a round.
  drawPhone(room, me, a, env) {
    need(!room.current?.live && !(room.lucky && env.now < room.lucky.at), 'too_late');
    const off = awayIn(room, env.now), all = active(room).map((p) => p.id), on = all.filter((id) => !off.includes(id)), ids = on.length > 1 ? on : all;
    need(ids.length > 1, 'need_players');
    room.lucky = { n: room.draws = (room.draws ?? 0) + 1, at: env.now + LUCKY_WAIT, ids, pick: env.rng.int(ids.length) };
  },
  kick(room, me, a) {
    need(a.id !== me.id && active(room).some((p) => p.id === a.id), 'no_player');
    removePlayer(room, a.id);
  },
  sitOut(room, me) {
    need(room.current && !me.out, 'too_late');
    me.out = true;
    if (!players(room).length) { actions.endGame(room); room.step += 1; } // nobody is left in the game
  },
  sitIn(room, me) { me.out = false; },
  claimHost(room, me) { room.hostId = me.id; },
  leave(room, me) { removePlayer(room, me.id); },
};

// env: { now, rng }
export function act(room, playerId, a, env) {
  const me = active(room).find((p) => p.id === playerId) ?? fail('no_seat');
  touch(room, me.id, env.now);
  tick(room, env.now, env.rng);
  need(a && Object.hasOwn(actions, a.type), 'bad_action');
  need(!HOST_ONLY.includes(a.type) || room.hostId === me.id, 'host_only');
  if (STEPPED.includes(a.type)) need(a.step === room.step, 'too_late');
  actions[a.type](room, me, a, env);
  if (STEPPED.includes(a.type)) room.step += 1;
}

export const phaseOf = (room, now) => {
  const live = room.current?.live;
  return !live ? 'rest' : now < live.startsAt ? 'ready' : 'play';
};

// Everything one phone may see. This is the only place room data leaves the
// server: other players' answers, and a secret word, never do.
export function viewFor(room, playerId, now) {
  const cur = room.current;
  const all = (cur ? [...room.history, cur] : room.history).filter((s) => !GAMES[s.gameId].calm);
  const here = hereIn(room), away = awayIn(room, now);
  const table = (sessions, teamGame) => {
    const perPlayer = !teamGame;
    const ids = teamGame ? teamIds(room) : room.players.map((p) => p.id);
    const seen = new Set(sessions.flatMap((s) => s.rounds.flatMap((r) => (r.teams && perPlayer ? Object.values(r.teams) : r.order).flat())));
    return standings(ids.filter((id) => teamGame || seen.has(id) || here.has(id)), sessions, perPlayer);
  };
  // A card game ranks by the points of its own score table.
  const tableOf = (c) => (GAMES[c.gameId].tally ? standings(room.players.map((p) => p.id).filter((id) => here.has(id) || c.rounds.some((r) => r.pts?.[id] != null)), [c], true, true) : table([c], isTeam(c)));
  // A team table only while the teams stay the same. Once someone has changed teams, or teams have
  // become single people, points are counted per person, so nobody takes a team's points along.
  const isTeam = (c) => {
    if (GAMES[c.gameId].type !== 'team') return false;
    const teamOf = new Map();
    return c.rounds.every(({ teams }) => Object.entries(teams).every(([t, ids]) => ids.length > 1 && ids.every((id) => teamOf.set(id, teamOf.get(id) ?? t).get(id) === t)));
  };
  const liveView = () => {
    const { live } = cur, game = GAMES[cur.gameId], phase = phaseOf(room, now);
    return {
      n: live.n, phase, playing: live.ids.includes(playerId) && here.has(playerId),
      startsIn: live.startsAt - now, endsIn: live.endsAt - now, total: new Set([...expected(room, now), ...playing(room).filter((u) => live.inputs[u])]).size, teams: live.teams, unit: unitOf(live, playerId),
      done: phase === 'play' ? playing(room).filter((id) => live.inputs[id]) : [],
      mine: live.inputs[unitOf(live, playerId)] ?? null,
      data: phase === 'play' ? game.view(live, playerId, now - live.startsAt) : null,
    };
  };
  const last = cur?.rounds.at(-1);
  return {
    code: room.code, me: playerId, hostId: room.hostId, step: room.step,
    players: room.players.map(({ id, name, left, out }) => ({ id, name, left, out: !!out, away: away.includes(id) })),
    wheel: !cur && room.wheel ? { n: room.wheel.n, ids: room.wheel.ids, pick: room.wheel.pick, ago: now - room.wheel.at } : null,
    lucky: !cur?.live && room.lucky ? { n: room.lucky.n, ids: room.lucky.ids, pick: room.lucky.pick, ago: now - room.lucky.at } : null,
    ask: !cur && room.ask ? { n: room.ask.n, ago: now - room.ask.at } : null,
    teamCount: room.teamCount, teams: Object.fromEntries([...here].map((id) => [id, room.teams[id] ?? null])),
    current: cur && {
      gameId: cur.gameId, goal: cur.goal, target: cur.target, who: cur.who, penalty: cur.penalty, played: cur.rounds.length,
      live: cur.live && liveView(),
      last: last && !cur.live ? { rows: roundResult(last.order, cur.who).map((r) => (last.pts ? { ...r, points: last.pts[r.id] } : r)), teams: last.teams, shown: last.shown } : null,
      standings: tableOf(cur), sheet: GAMES[cur.gameId].tally ? cur.rounds.map((r) => r.pts) : null,
    },
    history: room.history.map((h) => ({ gameId: h.gameId, rounds: h.rounds.length, winners: GAMES[h.gameId].calm ? [] : tableOf(h).filter((r) => r.rank === 1).map((r) => { const t = h.rounds.at(-1).teams?.[r.id]; return t?.length === 1 ? t[0] : r.id; }) })),
    night: { rounds: all.reduce((n, s) => n + s.rounds.length, 0), standings: table(all) },
  };
}
