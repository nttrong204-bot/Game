// Truth or Dare: everyone writes truths and dares on their own phone. On your turn you pick one of the two
// and draw a random one that somebody else wrote. The others judge. One round: everyone has one turn.
// The group's prompts stay in the room, so later rounds go on with what is left and people can add more.
//
// Stages: write > (pick > do > done) for each person. With the option "truth" there are no dares, and nothing to pick.
import { rankBy } from './rank.js';
import { PROMPTS } from '../../data/prompts.js';

const TIME = { write: 180, more: 60, pick: 20, do: 120, done: 5 }; // seconds; "more" = writing in later rounds
export const KINDS = ['truth', 'dare'], POINTS = { truth: 1, dare: 2 }, MOST = 10; // prompts of one kind per person
const other = (d, id, kind) => d.pool.filter((p) => p.kind === kind && p.by !== id);
const enter = (d, stage, at, time = stage) => Object.assign(d, { stage, picks: {}, step: d.step + 1, length: TIME[time] * 1000, until: at + TIME[time] * 1000 });

function draw(d, store, kind, rng) {
  const mine = other(d, d.who, kind);
  if (mine.length) {
    const p = rng.pick(mine);
    d.pool = store.pool = d.pool.filter((x) => x !== p);
    if (p.stock) (store.told ??= []).push(p.text);
    return { kind, text: p.text, own: !p.stock };
  }
  const told = store.told ??= [];
  let left = PROMPTS[kind].filter((t) => !told.includes(t));
  if (!left.length) { store.told = told.filter((t) => !PROMPTS[kind].includes(t)); left = PROMPTS[kind]; }
  const text = rng.pick(left); store.told.push(text);
  return { kind, text, own: false };
}
const kindsOf = (d) => (d.only ? [d.only] : KINDS);
function next(live, store, here, at, rng) {
  const d = live.data;
  do d.who = d.queue.shift(); while (d.who && !here.has(d.who));
  if (d.who) return d.only ? start(live, store, here, d.only, at, rng) : void enter(d, 'pick', at);
  d.stage = 'end';
  for (const id of live.ids) live.inputs[id] = { points: d.log.find((l) => l.id === id)?.got ?? 0 };
}
function start(live, store, here, kind, at, rng) { const d = live.data; d.card = draw(d, store, kind, rng); enter(d, 'do', at); }
function judge(live, at, ok) {
  const d = live.data, got = ok ? POINTS[d.card.kind] : 0;
  d.log.push({ id: d.who, ...d.card, got });
  enter(d, 'done', at);
}

export default {
  type: 'hosted',
  min: 2, max: 12, seconds: 5400, // safety stop only, the stages have their own clocks
  time: () => 480,
  options: ['both', 'truth'],
  begin({ ids, store, rng, option }) {
    const queue = [...ids];
    for (let i = queue.length - 1; i > 0; i--) { const j = rng.int(i + 1); [queue[i], queue[j]] = [queue[j], queue[i]]; }
    const first = !store.pool; store.pool ??= [];
    const d = { only: option === 'truth' ? 'truth' : null, pool: store.pool, seq: store.seq ?? 0, queue, who: null, card: null, log: [], step: 0, picks: {} };
    return enter(d, 'write', 0, first ? 'write' : 'more');
  },
  stepDue({ data: d, ids }, here, at, members) {
    if (d.stage === 'end') return false;
    if (at >= d.until) return true;
    const there = ids.filter((id) => here.has(id));
    if (d.stage === 'write') return there.every((id) => d.picks[id]);
    if (d.stage === 'done') return false;
    // Someone doing a dare may well put the phone away, so only leaving the room ends their turn.
    if (!(d.stage === 'do' ? members : here).has(d.who) || d.picks[d.who]) return true;
    const judges = there.filter((id) => id !== d.who);
    return d.stage === 'do' && judges.length > 0 && judges.every((id) => d.picks[id]);
  },
  step(live, here, { at, store, rng, members }) {
    const d = live.data;
    if (d.stage === 'write' || d.stage === 'done' || !(d.stage === 'do' ? members : here).has(d.who)) return next(live, store, here, at, rng);
    if (d.stage === 'pick') return start(live, store, here, d.picks[d.who] ?? rng.pick(KINDS), at, rng); // too slow: the app picks
    const votes = Object.entries(d.picks).filter(([id]) => id !== d.who).map(([, v]) => v), no = votes.filter((v) => v === 'no').length;
    judge(live, at, !d.picks[d.who] && no * 2 <= votes.length); // giving up, or more "no" than "yes"
  },
  view({ data: d }, id, at) {
    const v = { stage: d.stage, step: d.step, turnEndsIn: d.until - at, turnLength: d.length, mine: d.picks[id] ?? null, tapped: Object.keys(d.picks).length };
    if (d.stage === 'write') return { ...v, kinds: kindsOf(d), own: d.pool.filter((p) => p.by === id).map(({ n, kind, text }) => ({ n, kind, text })), total: d.pool.filter((p) => kindsOf(d).includes(p.kind)).length, most: MOST };
    Object.assign(v, { who: d.who, next: d.queue[0] ?? null });
    if (d.stage === 'pick') v.left = Object.fromEntries(KINDS.map((k) => [k, other(d, d.who, k).length]));
    else v.card = d.card;
    if (d.stage === 'done') v.got = d.log.at(-1).got;
    return v;
  },
  input({ live: { data: d }, id, value, store, rng, clean, fail }) {
    if (value?.step !== d.step) fail('too_late');
    if (d.stage === 'write') {
      if (value.ready != null) { if (value.ready) d.picks[id] = true; else delete d.picks[id]; return; }
      if (value.drop != null) { d.pool = store.pool = d.pool.filter((p) => p.n !== value.drop || p.by !== id); return; }
      if (!kindsOf(d).includes(value.kind)) fail('bad_action');
      const fresh = value.stock && PROMPTS[value.kind].filter((t) => !d.pool.some((p) => p.text === t) && !(store.told ?? []).includes(t));
      const text = value.stock ? (fresh.length ? rng.pick(fresh) : fail('prompt_out')) : clean(value.add, 120), own = d.pool.filter((p) => p.by === id && p.kind === value.kind);
      if (!text) fail('prompt');
      if (own.length >= MOST) fail('prompt_full');
      if (own.some((p) => p.text === text)) fail('prompt_twice');
      d.pool.push({ n: ++d.seq, by: id, kind: value.kind, text, ...(value.stock && { stock: true }) });
      store.pool = d.pool; store.seq = d.seq;
      return;
    }
    if (d.stage === 'pick') { if (id !== d.who) fail('too_late'); if (!KINDS.includes(value.kind)) fail('bad_action'); d.picks[id] = value.kind; return; }
    if (d.stage !== 'do') fail('too_late');
    if (id === d.who) { if (value.vote !== 'skip') fail('bad_action'); } else if (!['yes', 'no'].includes(value.vote)) fail('bad_action');
    d.picks[id] = value.vote;
  },
  order: (live, ids) => rankBy(ids, (id) => -(live.inputs[id]?.points ?? 0)),
  reveal: ({ data: d }) => ({ log: d.log, left: d.pool.length }),
};
