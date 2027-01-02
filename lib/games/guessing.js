// Quiz: everyone gets the same question at once, with four answers. Right and fast earns more points.
// A round is five questions; after each one all phones show the answer and the standing.
import { rankBy } from './rank.js';
import { QUESTIONS } from '../../data/questions.js';

export const COUNT = 5, ASK = 10000, SHOW = 4000; // questions in a round, ms to answer, ms to see the answer
const MAIN = ['artist', 'song', 'dish', 'film', 'game'];
export const THEMES = ['mix', ...MAIN];

export const BANK = Object.fromEntries(MAIN.map((theme) => [theme, QUESTIONS[theme].map(([ask, right, wrong]) => ({ key: ask, ask, right, wrong }))]));

const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function draw(theme, taken, used, rng) {
  const free = (q) => !taken.some((t) => t.key === q.key || t.right === q.right);
  let left = BANK[theme].filter((q) => free(q) && !used.includes(q.key));
  if (!left.length) { // the theme has run out: start over
    for (const q of BANK[theme]) { const i = used.indexOf(q.key); if (i >= 0) used.splice(i, 1); }
    left = BANK[theme].filter(free);
  }
  const q = rng.pick(left);
  used.push(q.key);
  return { theme, key: q.key, ask: q.ask, right: q.right, choices: shuffle([q.right, ...shuffle(q.wrong, rng).slice(0, 3)], rng) };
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
    const base = { stage: `${d.stage}${d.k}`, show: d.stage === 'show', k: d.k, count: COUNT, theme: q.theme, ask: q.ask, choices: q.choices, my: picks[id]?.c ?? null, answered: Object.keys(picks).length, turnEndsIn: d.from + length - at, turnLength: length };
    if (d.stage === 'ask') return base;
    return { ...base, right: q.choices.indexOf(q.right), picks, ...board(d) };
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
  reveal: ({ data: d }) => ({ ...board(d), list: d.list.map(({ ask, right }) => ({ ask, right })) }),
};
