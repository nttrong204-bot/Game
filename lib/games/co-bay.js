// The stork: tap to flap through the bamboo. Fall and you fly again until time is up; the best run counts.
// Everyone gets the same bamboo. The phone runs the flight, see public/screens.js.
import { rankBy } from './rank.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 30,
  untilTime: true,
  begin: ({ rng }) => ({ gaps: Array.from({ length: 40 }, () => rng.int(1000)) }),
  view: (live) => ({ gaps: live.data.gaps }),
  input({ before, value, fail }) {
    const { score, ms } = value ?? {};
    if (!Number.isInteger(score) || score < 0 || score > 40 || !(ms >= 0 && ms <= 31000)) fail('bad_action');
    const run = { score, ms: Math.round(ms) };
    return !before || run.score > before.score || (run.score === before.score && run.ms > before.ms) ? run : before;
  },
  // Same number of bamboos: whoever stayed up longer.
  order: (live, ids) => rankBy(ids, (id) => { const r = live.inputs[id]; return r && -(r.score * 1e6 + r.ms); }),
  reveal: (live) => ({ answers: live.inputs }),
};
