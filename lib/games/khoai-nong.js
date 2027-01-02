// Hot Potato: a topic for everybody, and one phone holds the potato. Its owner says a word that fits the topic out
// loud and taps to pass it on. The fuse is random; whoever holds the potato when it goes off loses the round.
// The fuse never leaves the server: a phone gets no clock, and learns of the end only when it has happened.
import { rankBy } from './rank.js';
import { TOPICS } from '../../data/topics.js';

const THEMES = Object.keys(TOPICS);
const SHORT = 15000, FUSE = (n) => Math.min(60000, 30000 + n * 3000); // the shortest and the longest fuse, in ms
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const after = (d, id, ok = () => true) => { const at = d.ring.indexOf(id), turn = [...d.ring.slice(at + 1), ...d.ring.slice(0, at)]; return turn.find(ok); };
const give = (d, id, prev) => Object.assign(d, { holder: id, prev, k: d.k + 1 });
// With two people, only the other one can object.
const mayReturn = (d, id) => !!d.prev && id !== d.prev && (d.ring.length === 2 || id !== d.holder);

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 70, // safety stop: always later than the longest fuse
  time: () => 45,
  options: ['mix', ...THEMES],
  begin({ ids, option, used, rng }) {
    const all = option === 'mix' ? THEMES.flatMap((t) => TOPICS[t]) : TOPICS[option];
    let left = all.filter((t) => !used.includes(t));
    if (!left.length) { for (const t of all) used.splice(used.indexOf(t), 1); left = all; }
    const topic = rng.pick(left), ring = shuffle(ids, rng); used.push(topic);
    return { topic, ring, holder: ring[0], prev: null, k: 0, words: {}, fuse: SHORT + rng.int(FUSE(ids.length) - SHORT + 1), lost: null };
  },
  // A phone that is off, or has left, does not keep the potato while somebody else can take it.
  stepDue: ({ data: d }, here, at) => !d.lost && (at >= d.fuse || (!here.has(d.holder) && d.ring.some((id) => here.has(id)))),
  step(live, here, { at }) {
    const d = live.data;
    if (at < d.fuse) { give(d, after(d, d.holder, (id) => here.has(id)), null); return; }
    d.lost = d.holder;
    for (const id of live.ids) live.inputs[id] = { words: d.words[id] ?? 0, lost: id === d.lost };
  },
  view: ({ data: d }, id) => ({ on: true, topic: d.topic, holder: d.holder, next: after(d, d.holder), prev: d.prev, k: d.k, mayReturn: mayReturn(d, id) }),
  input({ live: { data: d }, id, value, at, fail }) {
    if (d.lost || at >= d.fuse || value?.k !== d.k) fail('too_late');
    if (value.back) { // the word did not count
      if (!mayReturn(d, id)) fail('bad_action');
      d.words[d.prev] -= 1; give(d, d.prev, null);
      return;
    }
    if (id !== d.holder) fail('bad_action');
    d.words[id] = (d.words[id] ?? 0) + 1;
    give(d, after(d, id), id);
  },
  // Everybody but the loser shares the first place.
  order: ({ data: d }, ids) => rankBy(ids, (id) => (id === d.lost ? 1 : 0)),
  reveal: ({ data: d, inputs }) => ({ topic: d.topic, lost: d.lost, answers: inputs }),
};
