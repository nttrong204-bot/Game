// Ma Sói (Werewolf) with the app as the host. One round is one whole game.
// Each phone receives only its own role, plus what that role has learned.
//
// Stages: role > (night > witch > dawn > day > vote > verdict) repeated until a side wins.
// At night every living player taps a name, villagers too, so nobody can tell who has a role.
const TIME = { role: 25, night: 45, witch: 20, dawn: 9, day: 150, vote: 45, verdict: 9 }; // seconds

export function rolesFor(n) {
  const wolves = n >= 10 ? 3 : n >= 7 ? 2 : 1;
  const special = ['seer', 'guard', ...(n >= 7 ? ['witch'] : [])];
  return [...Array(wolves).fill('wolf'), ...special, ...Array(n - wolves - special.length).fill('villager')];
}
// Fewer than five people: the app adds villagers it plays itself ('b1', 'b2', ...).
const FULL = 5;
const isBot = (id) => id[0] === 'b';
function botPicks(d, rng) {
  for (const id of d.alive.filter(isBot)) {
    const role = d.roles[id], others = d.alive.filter((x) => x !== id);
    if (d.stage === 'role' || d.stage === 'day') d.picks[id] = true;
    if (d.stage === 'night') {
      const list = role === 'wolf' ? others.filter((x) => d.roles[x] !== 'wolf') : role === 'guard' ? d.alive.filter((x) => x !== d.guarded) : others;
      d.picks[id] = rng.pick(list);
      if (role === 'seer' && d.roles[d.picks[id]] === 'wolf') d.known = d.picks[id];
    }
    if (d.stage === 'vote') d.picks[id] = role === 'seer' && others.includes(d.known) ? d.known : rng.pick(others); // never "nobody", so the game always moves on
  }
}
const shuffle = (list, rng) => { for (let i = list.length - 1; i > 0; i--) { const j = rng.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
const is = (d, role) => d.alive.filter((id) => d.roles[id] === role);
const enter = (d, stage, at) => Object.assign(d, { stage, picks: {}, until: at + TIME[stage] * 1000 });
const kill = (d, ids) => { d.alive = d.alive.filter((id) => !ids.includes(id)); };

// The name with the most votes, or null for a tie, no votes, or "nobody".
// With app-played villagers a tie is drawn by lot, so a small game cannot stall.
function most(votes, rng) {
  const n = {};
  for (const v of votes) n[v] = (n[v] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(n)), names = Object.keys(n).filter((k) => n[k] === top);
  const name = names.length === 1 ? names[0] : rng && names.length ? rng.pick(names) : 'none';
  return name === 'none' ? null : name;
}
function winner(d) {
  const wolves = is(d, 'wolf').length;
  return !wolves ? 'village' : wolves * 2 >= d.alive.length ? 'wolves' : null;
}
function allTapped(d, here) {
  const ids = d.alive.filter((id) => here.has(id));
  if (d.stage === 'dawn' || d.stage === 'verdict' || d.stage === 'witch') return false; // fixed length, so it gives nothing away
  if (d.stage === 'night') { const w = ids.filter((id) => d.roles[id] === 'wolf').map((id) => d.picks[id]); if (new Set(w).size > 1) return false; }
  return ids.length > 0 && ids.every((id) => d.picks[id]);
}
function endGame(live, side) {
  live.data.winner = side;
  for (const id of live.ids) live.inputs[id] = { won: (live.data.roles[id] === 'wolf') === (side === 'wolves') };
}

const withBots = (d, here) => new Set([...here, ...Object.keys(d.roles).filter(isBot)]);

export default {
  type: 'hosted',
  min: 2, max: 12, seconds: 5400, // safety stop only, the stages have their own clocks
  time: () => 900,
  begin({ ids, rng }) {
    ids = [...ids, ...Array.from({ length: Math.max(0, FULL - ids.length) }, (_, i) => 'b' + (i + 1))];
    const roles = shuffle(rolesFor(ids.length), rng);
    const d = {
      roles: Object.fromEntries(ids.map((id, i) => [id, roles[i]])), alive: [...ids], night: 1, stage: 'role', picks: {}, until: TIME.role * 1000,
      seen: {}, guarded: null, victim: null, heal: true, poison: true, died: [], hanged: null, winner: null,
    };
    botPicks(d, rng);
    return d;
  },

  stepDue: ({ data: d }, here, at) => !d.winner && (at >= d.until || allTapped(d, withBots(d, here))),
  step(live, here, { at, rng, members }) {
    this.advance(live, withBots(live.data, members), { at, rng });
    botPicks(live.data, rng);
  },
  advance(live, here, { at, rng }) {
    const d = live.data;
    kill(d, d.alive.filter((id) => !here.has(id))); // whoever left the room is out
    const early = winner(d);
    if (early && d.stage !== 'role') return endGame(live, early);
    if (d.stage === 'role') return void enter(d, 'night', at);
    if (d.stage === 'night') {
      const bites = is(d, 'wolf').map((id) => d.picks[id]).filter(Boolean);
      d.victim = most(bites) ?? (bites.length ? rng.pick(bites) : null);
      const guard = is(d, 'guard')[0];
      d.guarded = (guard && d.picks[guard]) ?? null;
      d.potion = null;
      // The witch's stage runs whenever the game has a witch, even a dead one.
      if (Object.values(d.roles).includes('witch')) return void enter(d, 'witch', at);
    }
    if (d.stage === 'night' || d.stage === 'witch') {
      const safe = d.victim === d.guarded || d.potion?.heal;
      d.died = [...new Set([!safe && d.victim, d.potion?.poison].filter((id) => id && d.alive.includes(id)))];
      kill(d, d.died);
      return void enter(d, 'dawn', at);
    }
    if (d.stage === 'dawn') return void enter(d, 'day', at);
    if (d.stage === 'day') return void enter(d, 'vote', at);
    if (d.stage === 'vote') {
      d.tally = { ...d.picks };
      d.hanged = most(d.alive.map((id) => d.picks[id]).filter(Boolean), Object.keys(d.roles).some(isBot) && rng);
      if (d.hanged) kill(d, [d.hanged]);
      return void enter(d, 'verdict', at);
    }
    d.night += 1;
    enter(d, 'night', at);
  },

  view({ data: d }, id, at) {
    const role = d.roles[id], mate = role === 'wolf';
    const out = Object.keys(d.roles).filter((x) => !d.alive.includes(x));
    const v = {
      stage: d.stage, night: d.night, role, alive: d.alive, turnEndsIn: d.until - at, turnLength: TIME[d.stage] * 1000, mine: d.picks[id] ?? null,
      roles: rolesFor(Object.keys(d.roles).length), // which roles are in play, not who has them
      out: Object.fromEntries(out.map((x) => [x, d.roles[x]])),
      tapped: d.stage === 'night' || d.stage === 'witch' ? null : Object.keys(d.picks).length,
    };
    if (mate) v.pack = Object.keys(d.roles).filter((x) => d.roles[x] === 'wolf');
    if (d.alive.includes(id)) {
      if (mate && d.stage === 'night') v.packPicks = Object.fromEntries(is(d, 'wolf').map((x) => [x, d.picks[x] ?? null]));
      if (role === 'guard') v.lastGuarded = d.guarded;
      if (role === 'witch') Object.assign(v, { heal: d.heal, poison: d.poison }, d.stage === 'witch' && d.heal ? { victim: d.victim } : {});
    }
    if (role === 'seer') v.seen = d.seen;
    if (d.stage === 'dawn') v.died = d.died;
    if (d.stage === 'verdict') Object.assign(v, { hanged: d.hanged, tally: d.tally });
    return v;
  },

  input({ live: { data: d }, id, value, fail }) {
    const role = d.roles[id], who = value?.who;
    if (!d.alive.includes(id) || value?.stage !== d.stage + d.night) fail('too_late');
    if (d.stage === 'role' || d.stage === 'day') { d.picks[id] = true; return; }
    if (d.stage === 'vote') { if (who !== 'none' && !d.alive.includes(who)) fail('bad_action'); d.picks[id] = who; return; }
    if (d.stage === 'night') {
      if (!d.alive.includes(who) || (who === id && role !== 'guard')) fail('bad_action');
      if (role === 'wolf' && d.roles[who] === 'wolf') fail('bad_action');
      if (role === 'guard' && who === d.guarded) fail('guard_twice');
      if (role === 'seer') { if (d.picks[id]) fail('too_late'); d.seen[who] = d.roles[who] === 'wolf'; }
      d.picks[id] = who;
      return;
    }
    if (d.stage === 'witch' && role === 'witch' && !d.picks[id]) {
      if (value.heal) { if (!d.heal || !d.victim) fail('bad_action'); d.heal = false; d.potion = { heal: true }; }
      else if (who) { if (!d.poison || !d.alive.includes(who) || who === id) fail('bad_action'); d.poison = false; d.potion = { poison: who }; }
      d.picks[id] = 'done';
      return;
    }
    fail('too_late');
  },
  // The whole winning side is first, dead or alive.
  order: (live, ids) => [ids.filter((id) => live.inputs[id]?.won), ids.filter((id) => !live.inputs[id]?.won)],
  reveal: ({ data: d }) => ({ winner: d.winner, roles: d.roles, alive: d.alive, nights: d.night }),
};
