// Guess the word, in teams: each team has 30 seconds in turn. The guesser's phone hides the word,
// everyone else's shows it. Teammates give clues out loud and tap when the guess is right.
// A team of one is helped by everybody else.
import { rankBy } from './rank.js';
import { rotate } from './rotate.js';
import { GUESS } from '../../data/party-words.js';

const TURN = 30000;
const helps = (teams, team, unit) => unit === team || teams[team].length === 1;

export default {
  type: 'team',
  min: 2, max: 12, seconds: 600, // safety stop only: each turn starts when its guesser is ready
  time: (teams) => teams * (TURN / 1000 + 5),
  begin({ teams, used, turns, rng }) {
    let pool = GUESS.filter((w) => !used.includes(w));
    if (pool.length < 60) { used.length = 0; pool = [...GUESS]; }
    for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const queue = Object.keys(teams);
    for (let i = queue.length - 1; i > 0; i--) { const j = rng.int(i + 1); [queue[i], queue[j]] = [queue[j], queue[i]]; }
    return { queue, guessers: Object.fromEntries(queue.map((t) => [t, rotate(teams[t], turns)])), pool, turn: 0, at: 0, from: null, hits: 0 };
  },
  // Moves on when a turn runs out. A guesser who leaves is replaced by a teammate.
  stepDue: ({ data }, here, at) => data.turn < data.queue.length && ((data.from !== null && at >= data.from + TURN) || !here.has(data.guessers[data.queue[data.turn]])),
  step({ data, inputs, teams }, here) {
    const team = data.queue[data.turn], other = teams[team].find((id) => here.has(id));
    if (other && !here.has(data.guessers[team])) { data.guessers[team] = other; return; }
    inputs[team] = { hits: data.hits };
    Object.assign(data, { turn: data.turn + 1, from: null, hits: 0 });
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
    // Only helpers judge, and k stops two people tapping the same word.
    if (!helps(teams, team, unit) || data.from === null || id === guesser || value?.k !== data.at) fail('too_late');
    used.push(data.pool[data.at % data.pool.length]);
    if (value.hit) data.hits += 1;
    data.at += 1;
  },
  order: (live, teams) => rankBy(teams, (t) => -(live.inputs[t]?.hits ?? 0)),
  reveal: (live) => ({ answers: live.inputs, guessers: live.data.guessers }),
};
