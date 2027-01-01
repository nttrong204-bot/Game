// Room rules as plain functions on plain data. No network, no database.
import { standings, roundResult } from './score.js';
import { GAMES } from './games/index.js';

export const MAX_PLAYERS = 12;
const READY_MS = 4000; // countdown, so every phone has loaded the round
export const SPIN_MS = 4500, WHEEL_MAX = 12; // the wheel turns this long, with at most this many games on it
const GRACE_MS = 1200; // an answer sent in the last moment may still be on its way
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

const int = (v, min, max, or) => (Number.isFinite(+v) && v !== '' && v != null ? Math.min(max, Math.max(min, Math.round(+v))) : or);

export function createRoom(code) {
  return { code, hostId: null, step: 0, nextId: 1, players: [], teams: {}, teamCount: 2, used: {}, store: {}, current: null, history: [] };
}

export function addPlayer(room, rawName, token) {
  const name = clean(rawName, 16);
  need(name, 'name');
  const old = room.players.find((p) => same(p.name, name));
  need(!old || old.left, 'name_taken');
  need(active(room).length < MAX_PLAYERS, 'full');
  let player = old; // back after leaving: same seat and score
  if (player) Object.assign(player, { name, token, left: false });
  else room.players.push(player = { id: 'p' + room.nextId++, name, token, left: false });
  room.hostId ??= player.id;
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
  for (const p of active(room)) out[room.teams[p.id]]?.push(p.id);
  return out;
}
// Two or three people: everyone is a team of one.
export const TEAMS_FROM = 4;
function fillTeams(room) {
  const people = active(room);
  if (people.length < TEAMS_FROM) {
    room.teamCount = Math.max(2, people.length);
    room.teams = Object.fromEntries(people.map((p, i) => [p.id, 't' + i]));
    return;
  }
  if (room.teamCount * 2 > people.length) room.teamCount = 2;
  for (const p of active(room)) if (!teamIds(room).includes(room.teams[p.id])) {
    room.teams[p.id] = null;
    const teams = teamsOf(room);
    room.teams[p.id] = teamIds(room).reduce((a, b) => (teams[b].length < teams[a].length ? b : a));
  }
}

const HOST_ONLY = ['startGame', 'spin', 'nextRound', 'endGame', 'kick', 'splitTeams'];
// Two people can press these at the same moment, so the second press is refused.
const STEPPED = ['startGame', 'nextRound', 'endGame'];

// What a game keeps between rounds, for as long as the room lives.
const storeOf = (room) => (room.store[room.current.gameId] ??= {});

function beginRound(room, env) {
  const cur = room.current, game = GAMES[cur.gameId];
  const ids = active(room).map((p) => p.id);
  need(ids.length >= game.min, 'need_players');
  let teams = null;
  if (game.type === 'team') {
    fillTeams(room);
    teams = teamsOf(room);
    need(ids.length < TEAMS_FROM || Object.values(teams).every((t) => t.length >= 2), 'teams_small');
  }
  const used = room.used[cur.gameId] ??= [];
  const data = game.begin({ ids, teams, store: storeOf(room), used, turns: cur.turns, option: cur.option, rng: env.rng });
  if (used.length > 200) used.splice(0, used.length - 200);
  const startsAt = env.now + READY_MS;
  cur.live = { n: cur.rounds.length + 1, ids, teams, data, inputs: {}, startsAt, endsAt: startsAt + game.seconds * 1000 };
}

// Who is competing right now: players, or teams that still have someone here.
const hereIn = (room) => new Set(active(room).map((p) => p.id));
const playing = (room) => {
  const { live } = room.current, here = hereIn(room);
  return live.teams ? Object.keys(live.teams).filter((t) => live.teams[t].some((id) => here.has(id))) : live.ids.filter((id) => here.has(id));
};
const unitOf = (live, id) => (live.teams ? Object.keys(live.teams).find((t) => live.teams[t].includes(id)) : id);

// Phones ask often; the first request after a round has ended closes it.
export function isDue(room, now) {
  const live = room.current?.live;
  if (!live) return false;
  if (now >= live.endsAt + GRACE_MS) return true;
  if (now < live.startsAt) return false;
  const game = GAMES[room.current.gameId], ids = playing(room);
  return stepDue(game, live, hereIn(room), now) || allDone(game, room.current, ids);
}
const stepDue = (game, live, here, now) => !!game.stepDue?.(live, here, now - live.startsAt);
const allDone = (game, cur, ids) => (game.untilTime ? !!game.finished?.(cur.live, ids) : ids.every((id) => cur.live.inputs[id]));

export function tick(room, now, rng) {
  if (!isDue(room, now)) return;
  const cur = room.current, { live } = cur, game = GAMES[cur.gameId], ids = playing(room);
  while (stepDue(game, live, hereIn(room), now)) game.step(live, hereIn(room), { at: now - live.startsAt, store: storeOf(room), rng });
  if (now < live.endsAt + GRACE_MS && !allDone(game, cur, ids)) return;
  const order = game.order(live, ids).filter((t) => t.length);
  for (const r of cur.rounds) delete r.shown; // only the latest is ever shown
  cur.rounds.push({ order, teams: live.teams, shown: game.reveal(live) });
  cur.live = null;
}

const actions = {
  startGame(room, me, a, env) {
    need(!room.current, 'too_late');
    need(Object.hasOwn(GAMES, a.id), 'no_game');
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
  },
  input(room, me, a, env) {
    const live = room.current?.live;
    need(live && live.n === a.n && env.now >= live.startsAt, 'too_late');
    need(live.ids.includes(me.id), 'next_round');
    const game = GAMES[room.current.gameId];
    const unit = unitOf(live, me.id), before = live.inputs[unit];
    need(!before || game.untilTime, 'too_late');
    const kept = game.input({ live, before, id: me.id, unit, used: room.used[room.current.gameId], value: a.value, at: env.now - live.startsAt, store: storeOf(room), rng: env.rng, clean, fail });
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
    fillTeams(room);
    const list = teamIds(room);
    room.teams[a.id] = list[(list.indexOf(room.teams[a.id]) + 1) % list.length];
  },
  kick(room, me, a) {
    need(a.id !== me.id && active(room).some((p) => p.id === a.id), 'no_player');
    removePlayer(room, a.id);
  },
  claimHost(room, me) { room.hostId = me.id; },
  leave(room, me) { removePlayer(room, me.id); },
};

// env: { now, rng }
export function act(room, playerId, a, env) {
  tick(room, env.now, env.rng);
  const me = active(room).find((p) => p.id === playerId) ?? fail('no_seat');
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
  const all = cur ? [...room.history, cur] : room.history;
  const here = hereIn(room);
  const table = (sessions, teamGame) => {
    const perPlayer = !teamGame;
    const ids = teamGame ? teamIds(room) : room.players.map((p) => p.id);
    const seen = new Set(sessions.flatMap((s) => s.rounds.flatMap((r) => (r.teams && perPlayer ? Object.values(r.teams) : r.order).flat())));
    return standings(ids.filter((id) => teamGame || seen.has(id) || here.has(id)), sessions, perPlayer);
  };
  const isTeam = (c) => GAMES[c.gameId].type === 'team';
  const liveView = () => {
    const { live } = cur, game = GAMES[cur.gameId], phase = phaseOf(room, now);
    return {
      n: live.n, phase, playing: live.ids.includes(playerId),
      startsIn: live.startsAt - now, endsIn: live.endsAt - now, total: playing(room).length, teams: live.teams, unit: unitOf(live, playerId),
      done: phase === 'play' ? playing(room).filter((id) => live.inputs[id]) : [],
      mine: live.inputs[unitOf(live, playerId)] ?? null,
      data: phase === 'play' ? game.view(live, playerId, now - live.startsAt) : null,
    };
  };
  const last = cur?.rounds.at(-1);
  return {
    code: room.code, me: playerId, hostId: room.hostId, step: room.step,
    players: room.players.map(({ id, name, left }) => ({ id, name, left })),
    wheel: !cur && room.wheel ? { n: room.wheel.n, ids: room.wheel.ids, pick: room.wheel.pick, ago: now - room.wheel.at } : null,
    teamCount: room.teamCount, teams: Object.fromEntries([...here].map((id) => [id, room.teams[id] ?? null])),
    current: cur && {
      gameId: cur.gameId, goal: cur.goal, target: cur.target, who: cur.who, penalty: cur.penalty, played: cur.rounds.length,
      live: cur.live && liveView(),
      last: last && !cur.live ? { rows: roundResult(last.order, cur.who), teams: last.teams, shown: last.shown } : null,
      standings: table([cur], isTeam(cur)),
    },
    history: room.history.map((h) => ({ gameId: h.gameId, rounds: h.rounds.length, winners: table([h], isTeam(h)).filter((r) => r.rank === 1).map((r) => { const t = h.rounds.at(-1).teams?.[r.id]; return t?.length === 1 ? t[0] : r.id; }) })),
    night: { rounds: all.reduce((n, s) => n + s.rounds.length, 0), standings: table(all) },
  };
}
