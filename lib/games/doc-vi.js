// Read my mind: everyone picks between two things five times, then guesses what the next person picked.
import { rankBy } from './rank.js';
import { PAIRS } from '../../data/pairs.js';

const COUNT = 5, SELF = 45000, GUESS = 45000;
const full = (list) => list && Array.from({ length: COUNT }, (_, i) => list[i]).every((v) => v === 0 || v === 1);
const scoreOf = (d, id) => d.pairs.filter((_, i) => d.guess[id]?.[i] === d.self[d.about[id]]?.[i]).length;

export default {
  type: 'solo',
  min: 2, max: 12, seconds: SELF / 1000, // replaced by the guessing time after the first stage
  time: () => (SELF + GUESS) / 1000,
  begin({ ids, used, rng }) {
    let left = PAIRS.map((_, i) => i).filter((i) => !used.includes(i));
    if (left.length < COUNT) { used.length = 0; left = PAIRS.map((_, i) => i); }
    const pairs = Array.from({ length: COUNT }, () => left.splice(rng.int(left.length), 1)[0]);
    used.push(...pairs);
    return { stage: 'self', pairs: pairs.map((i) => PAIRS[i]), self: Object.fromEntries(ids.map((id) => [id, []])), guess: {}, about: {} };
  },
  view({ data: d }, id, at) {
    if (d.stage === 'self') return { stage: 'self', pairs: d.pairs, picks: d.self[id] ?? [], turnEndsIn: SELF - at, turnLength: SELF };
    return { stage: 'guess', pairs: d.pairs, about: d.about[id], picks: d.guess[id] ?? [] };
  },
  input({ live: { data: d }, id, value, fail }) {
    const { i, v, stage } = value ?? {};
    if (stage !== d.stage) fail('too_late');
    if (!Number.isInteger(i) || i < 0 || i >= COUNT || (v !== 0 && v !== 1)) fail('bad_action');
    const list = d[d.stage][id];
    if (!list) fail('too_late');
    if (full(list)) fail('too_late');
    list[i] = v;
    if (d.stage === 'guess' && full(list)) return { done: true };
  },
  stepDue: ({ data: d, ids }, here, at) => d.stage === 'self' && (at >= SELF || ids.every((id) => !here.has(id) || full(d.self[id]))),
  step(live, here, { at, rng, members }) {
    const d = live.data, ids = live.ids.filter((id) => members.has(id));
    for (const id of ids) {
      for (let i = 0; i < COUNT; i++) d.self[id][i] ??= rng.int(2); // out of time: the app picks
      d.guess[id] = [];
    }
    ids.forEach((id, i) => { d.about[id] = ids[(i + 1) % ids.length]; });
    d.stage = 'guess';
    live.endsAt = live.startsAt + at + GUESS;
  },
  order: ({ data: d }, ids) => rankBy(ids, (id) => (d.stage === 'guess' ? -scoreOf(d, id) : 0)),
  reveal: ({ data: d }) => ({ pairs: d.pairs, self: d.self, guess: d.guess, about: d.about, scores: Object.fromEntries(Object.keys(d.guess).map((id) => [id, scoreOf(d, id)])) }),
};
