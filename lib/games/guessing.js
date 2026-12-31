// Quiz: everyone gets the same question at once, with four answers. Right and fast earns more points.
// A round is five questions; after each one all phones show the answer and the standing.
import { rankBy } from './rank.js';
import { PHOTOS } from '../../data/photos.js';
import { QUESTIONS } from '../../data/questions.js';

export const COUNT = 5, ASK = 15000, SHOW = 6000; // questions in a round, ms to answer, ms to see the answer
const MAIN = ['artist', 'song', 'dish', 'film', 'game'];
export const THEMES = ['mix', ...MAIN, 'animal', 'food', 'thing', 'vehicle', 'vietnam', 'world'];
const PHOTO_ASK = { artist: 'Nghệ sĩ này là ai?', dish: 'Đây là món gì?', animal: 'Đây là con gì?', vietnam: 'Đây là nơi nào?', world: 'Đây là nơi nào?' };

// Things often seen together in one photo, or one being a kind of the other: never offered against each other.
const CLASH = [['hamburger', 'khoai tây chiên', 'hot dog'], ['bánh pancake', 'bánh waffle', 'dâu tây'], ['bánh donut', 'bánh mì vòng'], ['cà chua', 'dưa leo', 'bắp cải'],
  ['chuột máy tính', 'bàn phím', 'máy tính bỏ túi'], ['tai nghe', 'micro'], ['con thuyền', 'thuyền gondola', 'mô tô nước'], ['máy bay', 'trực thăng'], ['xe xích lô', 'xe đạp'], ['xe taxi', 'xe limousine']];
const clash = (a, b) => CLASH.some((g) => g.includes(a) && g.includes(b));

export const BANK = Object.fromEntries(THEMES.slice(1).map((theme) => {
  const photos = PHOTOS.filter((p) => p.theme === theme);
  return [theme, [
    ...(QUESTIONS[theme] ?? []).map(([ask, right, wrong]) => ({ key: ask, about: right, ask, right, wrong })),
    ...photos.map((p) => ({
      key: p.file, about: p.answer, ask: PHOTO_ASK[theme] ?? 'Đây là gì?', right: p.answer, photo: p.file, by: p.by, link: p.link, lic: p.lic,
      // Only answers of the same kind (such as women with women), and never one that also fits the photo.
      wrong: [...new Set(photos.filter((o) => o.answer !== p.answer && o.kind === p.kind && !p.also.includes(o.answer) && !clash(p.answer, o.answer)).map((o) => o.answer))],
    })),
  ]];
}));

const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function draw(theme, taken, used, rng) {
  const free = (q) => !taken.some((t) => t.key === q.key || t.right === q.right);
  let left = BANK[theme].filter((q) => free(q) && !used.includes(q.key));
  if (!left.length) { // the theme has run out: start over
    for (const q of BANK[theme]) { const i = used.indexOf(q.key); if (i >= 0) used.splice(i, 1); }
    left = BANK[theme].filter(free);
  }
  // Half the questions of a theme have a photo, when it has both kinds.
  const photo = rng.int(2) > 0, some = left.filter((q) => !!q.photo === photo), q = rng.pick(some.length ? some : left);
  used.push(q.key);
  return { theme, key: q.key, ask: q.ask, photo: q.photo, by: q.by, link: q.link, lic: q.lic, right: q.right, choices: shuffle([q.right, ...shuffle(q.wrong, rng).slice(0, 3)], rng) };
}

const now = (d) => d.picks[d.k]; // answers to the question on screen
const points = (at) => 500 + Math.round(500 * Math.max(0, 1 - at / ASK));
const board = (d) => ({ total: d.total, hits: d.hits });

export default {
  type: 'solo',
  min: 2, max: 12, seconds: (COUNT * (ASK + SHOW)) / 1000 + 5, // it ends by itself after the last answer
  options: THEMES,
  begin({ ids, used, rng, option }) {
    const themes = option === 'mix' ? shuffle(MAIN, rng) : Array(COUNT).fill(option), list = [];
    for (const t of themes) list.push(draw(t, list, used, rng));
    return { stage: 'ask', k: 0, from: 0, list, picks: list.map(() => ({})), total: Object.fromEntries(ids.map((id) => [id, 0])), hits: Object.fromEntries(ids.map((id) => [id, 0])) };
  },
  view({ data: d }, id, at) {
    const q = d.list[d.k], length = d.stage === 'ask' ? ASK : SHOW, picks = now(d);
    const base = { stage: `${d.stage}${d.k}`, show: d.stage === 'show', k: d.k, count: COUNT, theme: q.theme, ask: q.ask, photo: q.photo, choices: q.choices, my: picks[id]?.c ?? null, answered: Object.keys(picks).length, turnEndsIn: d.from + length - at, turnLength: length };
    if (d.stage === 'ask') return base;
    return { ...base, right: q.choices.indexOf(q.right), by: q.by, link: q.link, lic: q.lic, picks, next: d.list[d.k + 1]?.photo, ...board(d) };
  },
  input({ live: { data: d }, id, value, at, fail }) {
    if (d.stage !== 'ask' || value?.k !== d.k || at < d.from || now(d)[id]) fail('too_late');
    if (!Number.isInteger(value.c) || value.c < 0 || value.c > 3) fail('bad_action');
    now(d)[id] = { c: value.c, at: at - d.from };
  },
  stepDue: ({ data: d, ids }, present, at) => {
    if (d.stage === 'end') return false;
    if (d.stage === 'show') return at >= d.from + SHOW;
    const those = ids.filter((id) => present.has(id));
    return at >= d.from + ASK || (those.length > 0 && those.every((id) => now(d)[id]));
  },
  step(live, present, { at }) {
    const d = live.data, q = d.list[d.k];
    if (d.stage === 'ask') {
      for (const [id, p] of Object.entries(now(d))) {
        p.got = q.choices[p.c] === q.right ? points(p.at) : 0;
        d.total[id] += p.got; if (p.got) d.hits[id] += 1;
      }
      d.stage = 'show'; d.from = Math.min(at, d.from + ASK);
      return;
    }
    d.from += SHOW;
    if (d.k + 1 < COUNT) { d.k += 1; d.stage = 'ask'; return; }
    d.stage = 'end';
    for (const id of live.ids) live.inputs[id] = { points: d.total[id], hits: d.hits[id] };
  },
  // Nobody is below someone who scored the same; not answering at all is last.
  order: ({ data: d }, ids) => rankBy(ids, (id) => (d.picks.some((p) => p[id]) ? -d.total[id] : undefined)),
  reveal: ({ data: d }) => ({ ...board(d), list: d.list.map(({ ask, right, photo, by, link, lic }) => ({ ask, right, photo, by, link, lic })) }),
};
