// Gián Điệp: everyone gets the same word, the spy a close one. Nobody is told who the spy is, not even
// the spy. In turns each says a clue, then all vote one person out. One round is one whole game.
// Two people: both may have the same word or not. After two clues each, they say "same" or "different".
//
// Stages: word > turn (one per person) > talk > vote > out, repeated until a side wins.
import { rankBy } from './rank.js';
import { plain } from '../text.js';
import { SPY_WORDS } from '../../data/spy-words.js';

const TIME = { word: 20, turn: 30, talk: 60, vote: 30, out: 8 }; // seconds
const STALE = 2; // this many votes in a row without anyone out: the spy wins
export const spiesFor = (n) => (n >= 7 ? 2 : 1);

// Does the clue contain the word? Short words need the right marks: "mà" is not "ma".
const marked = (s) => ` ${s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const names = (text, word) => marked(text).includes(marked(word)) || (word.includes(' ') && ` ${plain(text)} `.includes(` ${plain(word)} `));

const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const enter = (d, stage, at) => Object.assign(d, { stage, picks: {}, step: d.step + 1, until: at + TIME[stage] * 1000 });
const spiesLeft = (d) => d.alive.filter((id) => d.spies.includes(id)).length;
const winner = (d) => (!spiesLeft(d) ? 'village' : spiesLeft(d) * 2 >= d.alive.length ? 'spies' : null);

function nextTurn(d, at) {
  d.queue = d.queue.filter((id) => d.alive.includes(id));
  if (d.queue.length) { d.speaker = d.queue.shift(); enter(d, 'turn', at); } else { d.speaker = null; enter(d, d.duel ? 'vote' : 'talk', at); }
}
function end(live, side) {
  const d = live.data;
  d.winner = side; d.stage = 'end';
  for (const id of live.ids) live.inputs[id] = { won: d.duel ? d.duelWon?.includes(id) ?? d.alive.includes(id) : d.spies.includes(id) === (side === 'spies') };
}

export default {
  type: 'hosted',
  min: 2, max: 12, seconds: 5400, // safety stop only, the stages have their own clocks
  time: () => 300,
  begin({ ids, used, rng }) {
    let left = SPY_WORDS.map((_, i) => i).filter((i) => !used.includes(i));
    if (!left.length) { used.length = 0; left = SPY_WORDS.map((_, i) => i); }
    const i = rng.pick(left); used.push(i);
    const duel = ids.length === 2, [common, odd] = shuffle(SPY_WORDS[i], rng), order = shuffle(ids, rng);
    const spies = duel ? (rng.int(2) ? [ids[rng.int(2)]] : []) : shuffle(ids, rng).slice(0, spiesFor(ids.length));
    return {
      duel, common, odd, spies, alive: [...ids], order, queue: duel ? [...order, ...order] : [...order], lap: 1, step: 0, stage: 'word', speaker: null,
      picks: {}, clues: [], stale: 0, out: null, tally: {}, gone: [], winner: null, until: TIME.word * 1000,
    };
  },
  stepDue({ data: d }, here, at) {
    if (d.winner) return false;
    const ids = (d.stage === 'turn' ? [d.speaker] : d.alive).filter((id) => here.has(id));
    return at >= d.until || (d.stage !== 'out' && (d.stage === 'turn' || ids.length > 0) && ids.every((id) => d.picks[id]));
  },
  step(live, here, { at, members }) {
    const d = live.data;
    d.alive = d.alive.filter((id) => members.has(id)); // whoever left the room is out
    if (d.duel ? d.alive.length < 2 : winner(d)) return end(live, d.duel ? 'duel' : winner(d));
    if (d.stage === 'word' || d.stage === 'turn') return nextTurn(d, at);
    if (d.stage === 'talk') return void enter(d, 'vote', at);
    if (d.stage === 'vote' && d.duel) {
      const truth = d.spies.length ? 'diff' : 'same';
      d.duelWon = d.alive.filter((id) => d.picks[id]?.who === truth);
      return end(live, 'duel');
    }
    if (d.stage === 'vote') {
      const n = {};
      for (const { who } of Object.values(d.picks)) if (d.alive.includes(who)) n[who] = (n[who] ?? 0) + 1;
      const top = Math.max(0, ...Object.values(n)), first = Object.keys(n).filter((k) => n[k] === top);
      d.tally = Object.fromEntries(Object.entries(d.picks).map(([id, p]) => [id, p.who]));
      d.out = first.length === 1 ? first[0] : null; // a tie: nobody goes
      d.stale = d.out ? 0 : d.stale + 1;
      if (d.out) { d.alive = d.alive.filter((id) => id !== d.out); d.gone.push(d.out); }
      return void enter(d, 'out', at);
    }
    if (d.stale >= STALE) return end(live, 'spies');
    d.lap += 1;
    d.order = [...d.order.slice(1), d.order[0]]; // someone else starts
    d.queue = [...d.order];
    nextTurn(d, at);
  },
  view({ data: d }, id, at) {
    return {
      stage: d.stage, step: d.step, duel: d.duel, lap: d.lap, word: d.spies.includes(id) ? d.odd : d.common, spies: d.duel ? null : spiesFor(d.order.length),
      alive: d.alive, speaker: d.speaker, next: d.queue.filter((x) => d.alive.includes(x)), clues: d.clues, mine: d.picks[id]?.who ?? null, tapped: Object.keys(d.picks).length,
      gone: d.gone.map((x) => ({ id: x, spy: d.spies.includes(x) })), turnEndsIn: d.until - at, turnLength: TIME[d.stage] * 1000,
      ...(d.stage === 'out' && { out: d.out, tally: d.tally, stale: d.stale }),
    };
  },
  input({ live: { data: d }, id, value, at, clean, fail }) {
    if (!d.alive.includes(id) || value?.step !== d.step) fail('too_late');
    if (d.stage === 'word' || d.stage === 'talk') { d.picks[id] = { who: 'ok' }; return; }
    if (d.stage === 'turn') {
      if (id !== d.speaker || d.picks[id]) fail('too_late');
      const text = clean(value.clue ?? '', 40);
      if (names(text, d.spies.includes(id) ? d.odd : d.common)) fail('clue_word');
      d.clues.push({ id, lap: d.lap, text }); // no text: said out loud only
      d.picks[id] = { who: 'ok' };
      return;
    }
    if (d.stage !== 'vote') fail('too_late');
    if (d.duel ? !['same', 'diff'].includes(value.who) : value.who === id || !d.alive.includes(value.who)) fail('bad_action');
    if (d.duel && d.picks[id]) fail('too_late');
    d.picks[id] = { who: value.who, at };
  },
  // The whole winning side is first, in the game or out of it. Two people: right before wrong, then the faster one.
  order: (live, ids) => rankBy(ids, (id) => (!live.inputs[id]?.won ? undefined : live.data.duel ? live.data.picks[id]?.at ?? 0 : 0)),
  reveal: ({ data: d }) => ({ duel: d.duel, winner: d.winner, spies: d.spies, common: d.common, odd: d.odd, clues: d.clues, laps: d.lap, votes: d.duel ? Object.fromEntries(Object.entries(d.picks).map(([id, p]) => [id, p.who])) : null }),
};
