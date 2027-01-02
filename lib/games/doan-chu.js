// Guess the word, in teams: each team has 30 seconds in turn. The guesser's phone hides the word,
// everyone else's shows it. Teammates give clues out loud and tap when the guess is right.
// A team of one is helped by everybody else.
import { rankBy } from './rank.js';
import { rotate } from './rotate.js';
import { GUESS } from '../../data/party-words.js';

const TURN = 30000, IDLE = 45000; // a turn nobody starts begins by itself after IDLE
const helps = (teams, team, unit) => unit === team || teams[team].length === 1;

export default {
  type: 'team',
  helpers: true,
  min: 2, max: 12, seconds: 600, // safety stop only: each turn starts when its guesser is ready
  time: (teams) => teams * (TURN / 1000 + 5),
  begin({ teams, used, turns, rng }) {
    let pool = GUESS.filter((w) => !used.includes(w));
    if (pool.length < 60) { used.length = 0; pool = [...GUESS]; }
    for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const queue = Object.keys(teams);
    for (let i = queue.length - 1; i > 0; i--) { const j = rng.int(i + 1); [queue[i], queue[j]] = [queue[j], queue[i]]; }
    return { queue, guessers: Object.fromEntries(queue.map((t) => [t, rotate(teams[t], turns)])), pool, turn: 0, since: 0, at: 0, from: null, hits: 0 };
  },
  // Moves on when a turn runs out. A guesser who leaves, or whose phone is off before the turn starts,
  // is replaced by a teammate. Alone in the team: a phone that is still off after IDLE misses the turn.
  stepDue({ data, teams }, here, at, members) {
    if (data.turn >= data.queue.length) return false;
    const team = data.queue[data.turn], guesser = data.guessers[team];
    if (!members.has(guesser)) return true;
    if (data.from !== null) return at >= data.from + TURN;
    return at >= data.since + IDLE || (!here.has(guesser) && teams[team].some((id) => here.has(id)));
  },
  step({ data, inputs, teams }, here, { at, members }) {
    const team = data.queue[data.turn], guesser = data.guessers[team], on = data.from !== null;
    const other = teams[team].find((id) => here.has(id)) ?? teams[team].find((id) => members.has(id));
    if (other && other !== guesser && !(on ? members : here).has(guesser)) { data.guessers[team] = other; return; }
    if (!on && here.has(guesser)) { data.from = at; return; }
    inputs[team] = { hits: data.hits };
    Object.assign(data, { turn: data.turn + 1, since: at, from: null, hits: 0 });
  },
  view({ data, inputs, teams }, id, at) {
    const team = data.queue[data.turn], guesser = data.guessers[team], on = data.from !== null;
    return {
      team, guesser, on, judge: id !== guesser && helps(teams, team, Object.keys(teams).find((t) => teams[t].includes(id))), queue: data.queue, hits: data.hits, scores: inputs, k: data.at,
      turnEndsIn: on ? data.from + TURN - at : null, word: on && id !== guesser ? data.pool[data.at % data.pool.length] : undefined,
    };
  },
  input({ live: { data, teams }, used, id, unit, value, at, fail }) {
    const team = data.queue[data.turn], guesser = data.guessers[team];
    if (value?.go && id === guesser && data.from === null) { data.from = at; return; }
    // Helpers judge, the guesser may only pass, and k stops two people tapping the same word.
    if (!(helps(teams, team, unit) || id === guesser) || data.from === null || value?.k !== data.at || (id === guesser && value.hit)) fail('too_late');
    used.push(data.pool[data.at % data.pool.length]);
    if (value.hit) data.hits += 1;
    data.at += 1;
  },
  order: (live, teams) => rankBy(teams, (t) => -(live.inputs[t]?.hits ?? 0)),
  reveal: (live) => ({ answers: live.inputs, guessers: live.data.guessers }),
};
