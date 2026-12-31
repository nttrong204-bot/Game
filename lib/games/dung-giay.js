// Blind stopwatch: the clock hides after two seconds, stop it at the target.
import { rankBy } from './rank.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 15,
  begin: ({ rng }) => ({ target: (50 + rng.int(41)) * 100 }), // 5.0 to 9.0 seconds
  view: (live) => ({ target: live.data.target }),
  input({ value, fail }) {
    const ms = Math.round(value?.ms / 10) * 10;
    if (!(ms > 0 && ms <= 16000)) fail('bad_action');
    return { ms };
  },
  order: (live, ids) => rankBy(ids, (id) => live.inputs[id] && Math.abs(live.inputs[id].ms - live.data.target)),
  reveal: (live) => ({ target: live.data.target, answers: live.inputs }),
};
