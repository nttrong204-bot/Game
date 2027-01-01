// Tiến Lên miền Nam, one deck, 13 cards each, two to four at the table. One round is one hand.
// Everything a phone may not know (the other hands) stays in live.data; view() sends only counts.
import { combo, beats, anytime, rank } from '../tien-len.js';
import { shuffle, deck, after, startTurn, turnDue, missed, played, finish } from './turns.js';

const TURN = 25000, WHITE = 7000;
const PLACE = { 2: [2, -2], 3: [2, 0, -2], 4: [2, 1, -1, -2] };
const HEAVY = 4; // what a cóng player pays, and everyone when somebody wins on the deal

const twos = (cards) => cards.filter((c) => rank(c) === 12).reduce((n, c) => n + (c % 4 < 2 ? 1 : 2), 0); // black 1, red 2
function worth(cards) { // what is paid for cards that were chopped
  const c = combo(cards);
  return c.type === 'quad' && rank(c.top) !== 12 ? 4 : c.type === 'pairs' ? (c.len === 3 ? 3 : 5) : twos(cards);
}
const counts = (hand) => { const n = Array(13).fill(0); for (const c of hand) n[rank(c)] += 1; return n; };
function pairRun(hand) { let best = 0, now = 0; for (const n of counts(hand).slice(0, 12)) { now = n >= 2 ? now + 1 : 0; best = Math.max(best, now); } return best; }
// Thối: twos and bombs still in the hand at the end.
export function rotten(hand) {
  const run = pairRun(hand);
  return twos(hand) + counts(hand).slice(0, 12).filter((n) => n === 4).length * 4 + (run >= 4 ? 5 : run === 3 ? 3 : 0);
}
export function whiteWin(hand) {
  const n = counts(hand);
  if (n.slice(0, 12).every(Boolean)) return 'dragon';
  if (n[12] === 4) return 'twos';
  if (pairRun(hand) >= 5) return 'pairs5';
  return n.reduce((s, x) => s + (x >> 1), 0) >= 6 ? 'six' : null;
}

const inPlay = (d) => d.seats.filter((id) => d.hands[id].length && !d.cong.includes(id) && !d.gone.includes(id));
const pay = (d, from, to, pts, why) => { if (pts && from !== to) d.pays.push({ from, to, pts, why }); };
function settleChop(d) { if (d.chop) pay(d, d.chop.from, d.chop.by, d.chop.pts, 'chop'); d.chop = null; }

function end(live) {
  const d = live.data;
  settleChop(d);
  for (const id of inPlay(d)) d.done.push(id); // the one left with cards
  const first = d.done[0], out = [...d.cong, ...d.gone];
  if (first && !d.white) {
    for (const id of out) pay(d, id, first, HEAVY, d.cong.includes(id) ? 'cong' : 'left');
    for (const id of [...d.done.slice(1), ...d.cong]) pay(d, id, first, rotten(d.hands[id]), 'rotten');
    d.place = out.length ? [0, ...(d.done.length === 3 ? [1, -1] : [0])] : PLACE[d.seats.length];
  }
  finish(live);
}

// After a play, a pass or someone leaving: who is next?
function next(live, at) {
  const d = live.data, left = inPlay(d);
  if (left.length <= 1) return end(live);
  const rest = after(d.seats, d.turn).filter((id) => left.includes(id) && !d.passed.includes(id) && id !== d.top?.by);
  if (d.top && rest.length) return startTurn(d, rest[0], at, TURN);
  // Nobody can or wants to beat it. Its owner leads, or the next one if the owner is out of cards.
  const from = d.top?.by ?? d.turn;
  settleChop(d);
  Object.assign(d, { top: null, passed: [] });
  startTurn(d, left.includes(from) ? from : after(d.seats, from).find((id) => left.includes(id)), at, TURN);
}
function play(live, id, cards, at) {
  const d = live.data, before = d.top, was = before && combo(before.cards), now = combo(cards);
  const bomb = was && (now.type !== was.type || now.len !== was.len || (['quad', 'pairs'].includes(was.type)));
  if (bomb) d.chop = { by: id, from: before.by, pts: (d.chop?.pts ?? 0) + worth(before.cards) }; // chặt chồng: only the last one chopped pays
  d.hands[id] = d.hands[id].filter((c) => !cards.includes(c));
  d.top = { by: id, cards: [...cards].sort((a, b) => a - b), bomb: !!bomb };
  d.passed = d.passed.filter((x) => x !== id);
  d.first = null; d.opened[id] = true;
  d.turn = id;
  if (!d.hands[id].length) {
    d.done.push(id);
    if (d.done.length === 1) d.cong = inPlay(d).filter((x) => !d.opened[x]); // not one card played: cóng
  }
  next(live, at);
}

function places(d) {
  if (d.white) return [[d.white.id], d.seats.filter((id) => id !== d.white.id)];
  const open = inPlay(d).filter((id) => !d.done.includes(id)).sort((a, b) => d.hands[a].length - d.hands[b].length); // only if time ran out
  return [...[...d.done, ...open].map((id) => [id]), d.cong, d.gone].filter((g) => g.length);
}
function tally({ ids, data: d }) {
  const pts = Object.fromEntries(ids.map((id) => [id, 0]));
  if (d.stage !== 'end') return pts;
  if (d.white) for (const id of ids) pts[id] = id === d.white.id ? HEAVY * (ids.length - 1) : -HEAVY;
  d.done.forEach((id, i) => { pts[id] += d.place?.[i] ?? 0; });
  for (const p of d.pays) { pts[p.from] -= p.pts; pts[p.to] += p.pts; }
  return pts;
}

export default {
  type: 'hosted',
  min: 2, max: 6, seats: 4, seconds: 3600, // safety stop only
  time: () => 300,
  begin({ ids, rng, last }) {
    const cards = shuffle(deck(), rng);
    const hands = Object.fromEntries(ids.map((id, i) => [id, cards.slice(i * 13, i * 13 + 13).sort((a, b) => a - b)]));
    const d = { stage: 'play', seats: [...ids], hands, top: null, passed: [], done: [], cong: [], gone: [], chop: null, pays: [], opened: {}, first: null, white: null, move: 0, slow: {}, log: null };
    const lucky = ids.find((id) => whiteWin(hands[id]));
    if (lucky) return Object.assign(d, { stage: 'white', white: { id: lucky, why: whiteWin(hands[lucky]) }, turn: null, until: WHITE, length: WHITE });
    // The winner of the hand before leads. Otherwise the lowest card leads and must be part of the first play.
    const winner = last?.shown?.white?.id ?? last?.shown?.done?.[0];
    if (ids.includes(winner)) startTurn(d, winner, 0, TURN);
    else { d.first = Math.min(...ids.map((id) => hands[id][0])); startTurn(d, ids.find((id) => hands[id][0] === d.first), 0, TURN); }
    return d;
  },
  stepDue({ data: d }, here, at, members) {
    if (d.stage === 'end') return false;
    if (d.stage === 'white') return at >= d.until;
    return turnDue(d, here, at, members) || inPlay(d).some((id) => !members.has(id));
  },
  step(live, here, { at, members }) {
    const d = live.data;
    if (d.stage === 'white') return finish(live);
    const left = inPlay(d).filter((id) => !members.has(id));
    if (left.length) {
      d.gone.push(...left);
      if (left.includes(d.turn) || inPlay(d).length <= 1) next(live, at); else d.move += 1;
      return;
    }
    missed(d);
    if (!d.top) return play(live, d.turn, [d.hands[d.turn][0]], at); // must lead something: the lowest card
    d.passed.push(d.turn); d.log = { id: d.turn };
    next(live, at);
  },
  view({ data: d }, id, at) {
    return {
      stage: d.stage, move: d.move, seats: d.seats, hand: d.hands[id] ?? null, left: Object.fromEntries(d.seats.map((x) => [x, d.hands[x].length])),
      turn: d.turn, top: d.top, passed: d.passed, done: d.done, cong: d.cong, gone: d.gone, first: d.first, chop: d.chop,
      ...(d.white && { white: { ...d.white, cards: d.hands[d.white.id] } }), turnEndsIn: d.until - at, turnLength: d.length,
    };
  },
  input({ live, id, value, at, fail }) {
    const d = live.data, mine = d.hands[id];
    if (d.stage !== 'play' || !inPlay(d).includes(id)) fail('too_late');
    if (value?.pass) {
      if (value.move !== d.move || d.turn !== id) fail('too_late');
      if (!d.top) fail('card_lead');
      d.passed.push(id); played(d, id);
      return void next(live, at);
    }
    const cards = Array.isArray(value?.cards) ? value.cards : [], c = cards.every((x) => mine.includes(x)) ? combo(cards) : null;
    if (!c) fail('card_combo');
    const top = d.top && combo(d.top.cards);
    // Four pairs in a row need no turn. Everything else does.
    if ((d.turn !== id || value.move !== d.move) && !(d.top?.by !== id && anytime(c, top))) fail('too_late');
    if (top && !beats(c, top)) fail('card_low');
    if (d.first != null && !cards.includes(d.first)) fail('card_first');
    played(d, id);
    play(live, id, cards, at);
  },
  order: (live, ids) => places(live.data).map((g) => g.filter((id) => ids.includes(id))),
  tally,
  reveal: ({ data: d }) => ({ done: d.done, cong: d.cong, gone: d.gone, white: d.white, pays: d.pays, hands: d.hands }),
};
