// Picture puzzle: everyone sees the same pictures, the first right answer wins.
import { rankBy } from './rank.js';
import { PUZZLES } from '../../data/puzzles.js';
import { plain } from '../text.js';

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 25,
  begin({ used, rng }) {
    let left = PUZZLES.filter((p) => !used.includes(p.answer));
    if (!left.length) { used.length = 0; left = PUZZLES; }
    const puzzle = rng.pick(left);
    used.push(puzzle.answer);
    return puzzle;
  },
  // The number of letters in each syllable is the only hint.
  view: ({ data }) => ({ pictures: data.pictures, shape: data.answer.split(' ').map((w) => [...w].length) }),
  input({ live: { data }, value, at, fail }) {
    if (![data.answer, ...data.also].some((w) => plain(w) === plain(value))) fail('guess_wrong');
    return { at };
  },
  order: (live, ids) => rankBy(ids, (id) => live.inputs[id]?.at),
  reveal: ({ data, inputs }) => ({ pictures: data.pictures, answer: data.answer, answers: inputs }),
};
