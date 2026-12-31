// Reaction: wait for the colour to change, then tap. Too early is last.
// The phone measures the time itself, so a slow connection costs nobody a place.
import { rankBy } from './rank.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 9,
  begin: ({ rng }) => ({ wait: 1500 + rng.int(4000) }),
  view: (live) => ({ wait: live.data.wait }),
  input({ live, value, fail }) {
    if (value?.early) return { early: true };
    const ms = Math.round(value?.ms);
    if (!(ms >= 0 && ms <= 9000 - live.data.wait)) fail('bad_action');
    return ms < 80 ? { early: true } : { ms }; // nobody is that quick: a lucky guess
  },
  order: (live, ids) => rankBy(ids, (id) => live.inputs[id]?.ms),
  reveal: (live) => ({ answers: live.inputs }),
};
