// Tap the numbers 1 to 20 in order. Fastest wins; everyone has the same board.
import { rankBy } from './rank.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 45,
  begin({ rng }) {
    const cells = Array.from({ length: 20 }, (_, i) => i + 1);
    for (let i = cells.length - 1; i > 0; i--) { const j = rng.int(i + 1); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    return { cells };
  },
  view: (live) => ({ cells: live.data.cells }),
  input({ value, fail }) {
    const ms = Math.round(value?.ms);
    if (!(ms >= 1500 && ms <= 46000)) fail('bad_action'); // nobody taps twenty numbers faster
    return { ms };
  },
  order: (live, ids) => rankBy(ids, (id) => live.inputs[id]?.ms),
  reveal: (live) => ({ answers: live.inputs }),
};
