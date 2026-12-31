// Closest wins: a question with a number for an answer. Nobody needs to know it, only to be nearest.
import { rankBy } from './rank.js';
import { NUMBERS } from '../../data/numbers.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 35,
  begin({ used, rng }) {
    let left = NUMBERS.filter((q) => !used.includes(q.ask));
    if (!left.length) { used.length = 0; left = NUMBERS; }
    const q = rng.pick(left);
    used.push(q.ask);
    return q;
  },
  view: ({ data }) => ({ ask: data.ask, unit: data.unit }),
  input({ value, fail }) {
    const digits = String(value ?? '').replace(/[.,\s]/g, ''); // "1.440" is one thousand four hundred and forty
    if (!/^\d{1,9}$/.test(digits)) fail('number');
    return { n: +digits };
  },
  order: (live, ids) => rankBy(ids, (id) => live.inputs[id] && Math.abs(live.inputs[id].n - live.data.answer)),
  reveal: ({ data, inputs }) => ({ ...data, answers: inputs }),
};
