// Repeat the sequence: watch the lights, tap them back, one more each time. Three mistakes and you stop.
import { bestRun, byRun } from './khac-mau.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 60,
  untilTime: true,
  finished: (live, ids) => ids.every((id) => live.inputs[id]?.over),
  begin({ rng }) { // never the same light twice in a row
    const seq = [rng.int(4)];
    while (seq.length < 25) seq.push((seq.at(-1) + 1 + rng.int(3)) % 4);
    return { seq };
  },
  view: (live) => ({ seq: live.data.seq }),
  input: bestRun(25, 61000),
  order: byRun,
  reveal: (live) => ({ answers: live.inputs }),
};
