// On the same wave: a hidden point lies on a scale between two opposites. One person sees it and gives
// a clue, the others place their guess. Closest is first; the clue giver ranks with the group's average.
// Two people: both give a clue at the same time, then each places the other's.
import { rankBy } from './rank.js';
import { rotate } from './rotate.js';
import { SCALES } from '../../data/scales.js';

const CLUE = 60000, GUESS = 40000;
const giverFor = (d, id) => (d.duel ? d.givers.find((g) => g !== id) : d.givers[0]);
const off = (d, inputs, id) => { const g = giverFor(d, id), p = inputs[id]?.pos; return p == null ? undefined : Math.abs(p - d.sheets[g].target); };

export default {
  type: 'solo',
  min: 2, max: 12, seconds: CLUE / 1000, // replaced by the guessing time once the clue is in
  time: () => (CLUE + GUESS) / 1000,
  begin({ ids, used, turns, rng }) {
    const duel = ids.length === 2, givers = duel ? [...ids] : [rotate(ids, turns)];
    const sheet = () => {
      let left = SCALES.map((_, i) => i).filter((i) => !used.includes(i));
      if (!left.length) { used.length = 0; left = SCALES.map((_, i) => i); }
      const i = rng.pick(left); used.push(i);
      return { pair: SCALES[i], target: 5 + rng.int(91), clue: null };
    };
    return { stage: 'clue', duel, givers, sheets: Object.fromEntries(givers.map((g) => [g, sheet()])) };
  },
  view({ data: d }, id, at) {
    const own = d.sheets[id];
    if (d.stage === 'clue') return { stage: 'clue', givers: d.givers, turnEndsIn: CLUE - at, turnLength: CLUE, ...(own && { pair: own.pair, target: own.target, clue: own.clue }) };
    if (own && !d.duel) return { stage: 'guess', giver: id, ...own };
    const giver = giverFor(d, id), { pair, clue } = d.sheets[giver];
    return { stage: 'guess', giver, pair, clue };
  },
  input({ live: { data: d }, id, value, clean, fail }) {
    if (value?.stage !== d.stage) fail('too_late');
    if (d.stage === 'clue') {
      const own = d.sheets[id];
      if (!own || own.clue) fail('too_late');
      const clue = clean(value.clue, 40);
      if (!clue) fail('clue');
      if (/\d/.test(clue)) fail('clue_number');
      own.clue = clue;
      return;
    }
    if (!Number.isInteger(value.pos) || value.pos < 0 || value.pos > 100) fail('bad_action');
    return { pos: value.pos };
  },
  stepDue: ({ data: d }, here, at) => d.stage === 'clue' && (at >= CLUE || d.givers.every((g) => !here.has(g) || d.sheets[g].clue)),
  // No clue in time: nobody has to guess it, and its giver is last.
  step(live, here, { at }) {
    const { data: d, inputs, ids } = live;
    d.stage = 'guess';
    live.endsAt = live.startsAt + at + GUESS;
    for (const id of ids) if (!d.sheets[giverFor(d, id)].clue) inputs[id] = { free: true };
    if (!d.duel) inputs[d.givers[0]] = { giver: true }; // the giver has nothing to place
  },
  order({ data: d, inputs }, ids) {
    if (d.stage === 'clue') return [ids];
    return rankBy(ids, (id) => {
      if (d.duel && !d.sheets[id].clue) return undefined;
      if (inputs[id]?.free) return 0;
      if (d.duel) return off(d, inputs, id);
      if (id !== d.givers[0]) return off(d, inputs, id);
      const all = ids.filter((x) => x !== id).map((x) => off(d, inputs, x) ?? 100);
      return d.sheets[id].clue && all.length ? all.reduce((a, b) => a + b, 0) / all.length : undefined;
    });
  },
  reveal: ({ data: d, inputs }) => ({ duel: d.duel, givers: d.givers, sheets: d.sheets, answers: inputs }),
};
