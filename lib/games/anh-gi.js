// Photo guess: a blurred photo gets clearer, the first right answer wins. The host picks a theme.
import { rankBy } from './rank.js';
import { PHOTOS } from '../../data/photos.js';
import { plain } from '../text.js';

export const THEMES = ['mix', 'animal', 'food', 'thing', 'vehicle', 'vietnam', 'world'];
// "con hổ" = "hổ", "quả chuối" = "chuối".
const bare = (s) => plain(s).replace(/^(con|qua|trai|cai|chiec|cay|cu|chim) (?=.)/, '');

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 30,
  options: THEMES,
  begin({ used, rng, option }) {
    const pool = PHOTOS.filter((p) => option === 'mix' || p.theme === option);
    // Nobody sees the same answer again until the theme runs out.
    const seen = new Set(PHOTOS.filter((p) => used.includes(p.file)).map((p) => p.answer));
    let left = pool.filter((p) => !seen.has(p.answer));
    if (!left.length) left = pool.filter((p) => !used.includes(p.file));
    if (!left.length) { for (const p of pool) { const i = used.indexOf(p.file); if (i >= 0) used.splice(i, 1); } left = pool; }
    const photo = rng.pick(left);
    used.push(photo.file);
    return photo;
  },
  view: ({ data }) => ({ file: data.file, theme: data.theme, shape: data.answer.split(' ').map((w) => [...w].length) }),
  input({ live: { data }, value, at, fail }) {
    if (!plain(value) || ![data.answer, ...data.also].some((w) => bare(w) === bare(value))) fail('guess_wrong');
    return { at };
  },
  order: (live, ids) => rankBy(ids, (id) => live.inputs[id]?.at),
  reveal: ({ data, inputs }) => ({ file: data.file, answer: data.answer, by: data.by, link: data.link, answers: inputs }),
};
