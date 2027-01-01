// No-limit Texas Hold'em with play chips. One round is one hand. Everyone starts a game with BUY chips and
// keeps what they win or lose; someone with nothing left gets BUY again, and the score table remembers it.
import { rankBy } from './rank.js';
import { best, compare, core, NAMES } from '../poker-hand.js';
import { shuffle, deck, after, startTurn, turnDue, missed, played, finish } from './turns.js';

export const BUY = 1000, SMALL = 10, BIG = 20;
const TURN = 30000, STREET = 2200;
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const stillIn = (d) => d.seats.filter((id) => !d.folded.includes(id));
const canAct = (d) => stillIn(d).filter((id) => d.stacks[id] > 0);

export function stackAfter(id, past) { let n = BUY; for (const pts of past) { n += pts?.[id] ?? 0; if (n <= 0) n = BUY; } return n; }
function put(d, id, n) { n = Math.min(n, d.stacks[id]); d.stacks[id] -= n; d.bet[id] += n; d.put[id] += n; }

// Side pots: everyone who put in as much as the level plays for it.
export function share(d, scoreOf) {
  const won = Object.fromEntries(d.seats.map((id) => [id, 0])), alive = stillIn(d), levels = [...new Set(alive.map((id) => d.put[id]))].sort((a, b) => a - b);
  let low = 0;
  levels.forEach((level, i) => {
    const top = i === levels.length - 1 ? Infinity : level; // what someone who folded put in above it goes along
    const pot = d.seats.reduce((n, id) => n + Math.min(d.put[id], top) - Math.min(d.put[id], low), 0);
    const players = alive.filter((id) => d.put[id] >= level);
    const max = players.length > 1 ? players.map(scoreOf).reduce((a, b) => (compare(b, a) > 0 ? b : a)) : null;
    const winners = [...after(d.seats, d.button), d.button].filter((id) => players.includes(id) && (!max || compare(scoreOf(id), max) === 0));
    const each = Math.floor(pot / winners.length);
    winners.forEach((id, k) => { won[id] += each + (k < pot - each * winners.length ? 1 : 0); }); // odd chips: left of the button first
    low = level;
  });
  return won;
}
function end(live) {
  const d = live.data, alive = stillIn(d);
  d.shown = alive.length > 1;
  d.won = share(d, (id) => best([...d.holes[id], ...d.board]).score);
  d.turn = null;
  finish(live);
}
function street(live, at) {
  const d = live.data;
  for (const id of d.seats) d.bet[id] = 0;
  Object.assign(d, { now: 0, raise: BIG, acted: {}, did: {} });
  if (d.board.length === 5) return end(live);
  const run = canAct(d).length <= 1;
  if (run && d.stage !== 'run') return void Object.assign(d, { stage: 'run', turn: null, until: at + STREET, length: STREET, move: d.move + 1 }); // all in: turn the cards, then the rest one by one
  d.board = d.runout.slice(0, d.board.length ? d.board.length + 1 : 3);
  if (run) return void Object.assign(d, { until: at + STREET * (d.board.length === 5 ? 1.5 : 1), move: d.move + 1 });
  go(live, d.button, at);
}
function go(live, from, at) {
  const d = live.data;
  if (stillIn(d).length === 1) return end(live);
  const able = canAct(d), next = [...after(d.seats, from), from].find((id) => able.includes(id) && (d.bet[id] < d.now || (!d.acted[id] && able.length > 1)));
  if (next) startTurn(d, next, at, TURN); else street(live, at);
}
function options(d, id) {
  const call = Math.min(d.now - d.bet[id], d.stacks[id]), max = d.bet[id] + d.stacks[id];
  const raise = !d.acted[id] && max > d.now && canAct(d).some((x) => x !== id);
  return { call, max, min: Math.min(max, d.now + d.raise), raise };
}
function fold(d, id) { d.folded.push(id); d.did[id] = { a: 'fold' }; }

export default {
  type: 'hosted',
  min: 2, max: 9, seats: 9, seconds: 3600, // safety stop only
  time: () => 180,
  begin({ ids, rng, last, past }) {
    const cards = shuffle(deck(), rng), zero = () => Object.fromEntries(ids.map((id) => [id, 0])), was = last?.shown;
    const button = was ? after(was.seats, was.button).concat(was.button).find((id) => ids.includes(id)) ?? ids[0] : ids[rng.int(ids.length)];
    const d = {
      stage: 'play', seats: [...ids], button, stacks: Object.fromEntries(ids.map((id) => [id, stackAfter(id, past)])), holes: Object.fromEntries(ids.map((id) => [id, [cards.pop(), cards.pop()]])),
      runout: cards.slice(0, 5), board: [], bet: zero(), put: zero(), folded: [], acted: {}, did: {}, now: BIG, raise: BIG, move: 0, slow: {}, won: null, shown: false,
    };
    const order = ids.length === 2 ? [button, ...after(ids, button)] : after(ids, button); // two people: the button is the small blind
    put(d, order[0], SMALL); put(d, order[1], BIG);
    d.blinds = [order[0], order[1]];
    go({ data: d, ids, inputs: {} }, order[1], 0);
    return d;
  },
  stepDue({ data: d }, here, at, members) {
    if (d.stage === 'end') return false;
    if (d.stage === 'run') return at >= d.until;
    return turnDue(d, here, at, members) || canAct(d).some((id) => !members.has(id));
  },
  step(live, here, { at, members }) {
    const d = live.data;
    if (d.stage === 'run') return street(live, at);
    const left = canAct(d).filter((id) => !members.has(id));
    if (left.length) { // whoever leaves folds; someone who is all in stays in the hand
      left.forEach((id) => { if (stillIn(d).length > 1) fold(d, id); else d.stacks[id] = 0; });
      if (left.includes(d.turn) || canAct(d).length <= 1) go(live, d.turn, at); else d.move += 1;
      return;
    }
    missed(d);
    if (options(d, d.turn).call) fold(d, d.turn); else { d.acted[d.turn] = true; d.did[d.turn] = { a: 'check' }; }
    go(live, d.turn, at);
  },
  view({ data: d }, id, at) {
    const open = d.stage === 'run', mine = d.holes[id], made = mine && best([...mine, ...d.board]);
    return {
      stage: d.stage, move: d.move, seats: d.seats, button: d.button, blinds: d.blinds, stacks: d.stacks, bet: d.bet, did: d.did, folded: d.folded, board: d.board, pot: sum(d.put), turn: d.turn,
      hole: mine ?? null, made: made ? NAMES[made.score[0]] : null, use: made ? core(made) : [], can: d.turn === id ? options(d, id) : null, now: d.now,
      ...(open && { holes: Object.fromEntries(stillIn(d).map((x) => [x, d.holes[x]])) }), turnEndsIn: d.until - at, turnLength: d.length,
    };
  },
  input({ live, id, value: v, at, fail }) {
    const d = live.data;
    if (d.stage !== 'play' || d.turn !== id || v?.move !== d.move) fail('too_late');
    const o = options(d, id);
    if (v.go === 'fold') fold(d, id);
    else if (v.go === 'call') { put(d, id, o.call); d.acted[id] = true; d.did[id] = { a: o.call ? 'call' : 'check', n: d.bet[id] }; }
    else if (v.go === 'raise') {
      if (!o.raise || !Number.isInteger(v.to) || v.to > o.max || v.to <= d.now || (v.to < o.min && v.to !== o.max)) fail('chips');
      put(d, id, v.to - d.bet[id]);
      const by = v.to - d.now;
      if (by >= d.raise) { d.raise = by; d.acted = {}; } // an all-in below the minimum raise does not let others raise again
      d.now = v.to; d.acted[id] = true; d.did[id] = { a: 'raise', n: v.to };
    } else fail('bad_action');
    played(d, id);
    go(live, id, at);
  },
  order: (live, ids) => { const pts = tally(live); return rankBy(ids, (id) => -pts[id]); },
  tally,
  // Cards of people who folded, or won because everyone folded, stay hidden.
  reveal: ({ data: d }) => ({
    seats: d.seats, button: d.button, board: d.board, folded: d.folded, won: d.won, pot: sum(d.put),
    hands: d.shown ? Object.fromEntries(stillIn(d).map((id) => { const b = best([...d.holes[id], ...d.board]); return [id, { cards: d.holes[id], name: NAMES[b.score[0]], use: core(b) }]; })) : {},
  }),
};
function tally({ ids, data: d }) { return Object.fromEntries(ids.map((id) => [id, d.won ? d.won[id] - d.put[id] : 0])); }
