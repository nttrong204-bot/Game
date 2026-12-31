// Odd colour: one tile is a slightly different shade. Tap as many as possible before time is up.
// Everyone gets the same boards. The phone counts, see public/screens-more.js.
import { rankBy } from './rank.js';

export const bestRun = (max, limit) => ({ before, value, fail }) => {
  const { score, ms } = value ?? {};
  if (!Number.isInteger(score) || score < 0 || score > max || !(ms >= 0 && ms <= limit)) fail('bad_action');
  const run = { score, ms: Math.round(ms), ...(value.over === true && { over: true }) };
  return !before || run.over || run.score > before.score ? run : before;
};
// Same score: whoever got there first.
export const byRun = (live, ids) => rankBy(ids, (id) => { const r = live.inputs[id]; return r && -(r.score * 1e6 - r.ms); });

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 25,
  untilTime: true,
  begin: ({ rng }) => ({ boards: Array.from({ length: 60 }, (_, i) => { const size = Math.min(6, 2 + Math.floor(i / 2)); return { size, odd: rng.int(size * size), hue: rng.int(360), diff: Math.max(5, 20 - i), lighter: rng.int(2) === 1 }; }) }),
  view: (live) => ({ boards: live.data.boards }),
  input: bestRun(60, 26000),
  order: byRun,
  reveal: (live) => ({ answers: live.inputs }),
};
