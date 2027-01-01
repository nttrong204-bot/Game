// Blackjack against the app. Everyone plays their own hand at the same time, so nobody waits for a turn.
// Six decks, dealer stands on every 17, blackjack pays 3 to 2, double on the first two cards, one split.
import { rankBy } from './rank.js';
import { shuffle, deck, finish } from './turns.js';
import { rank } from '../tien-len.js';

const BET = 20000, PLAY = 45000;
export const BETS = [10, 20, 50, 100];
const value = (c) => { const r = rank(c); return r === 11 ? 11 : r === 12 ? 2 : Math.min(10, r + 3); };
export function total(cards) {
  let n = cards.reduce((s, c) => s + value(c), 0), aces = cards.filter((c) => value(c) === 11).length;
  while (n > 21 && aces) { n -= 10; aces -= 1; }
  return { n, soft: aces > 0 };
}
const sum = (cards) => total(cards).n;
const natural = (h) => h.cards.length === 2 && !h.split && sum(h.cards) === 21;
const pairUp = (h, hands) => hands.length === 1 && h.cards.length === 2 && value(h.cards[0]) === value(h.cards[1]);
const closed = (h) => h.done || sum(h.cards) >= 21;
const over = (d, id) => !d.hands[id] || d.hands[id].every(closed);

// What one hand wins or loses, once the dealer has played.
export function result(h, dealer) {
  const me = sum(h.cards), it = sum(dealer), itNatural = dealer.length === 2 && it === 21;
  if (me > 21) return -h.bet;
  if (natural(h)) return itNatural ? 0 : h.bet * 1.5;
  if (itNatural) return -h.bet;
  return it > 21 || me > it ? h.bet : me < it ? -h.bet : 0;
}
const tally = ({ ids, data: d }) => Object.fromEntries(ids.map((id) => [id, d.stage === 'end' && d.hands[id] ? d.hands[id].reduce((n, h) => n + result(h, d.dealer), 0) : 0]));

const enter = (d, stage, at, ms) => Object.assign(d, { stage, until: at + ms, length: ms, move: d.move + 1 });
function deal(live, at) {
  const d = live.data, seats = d.seats.filter((id) => d.bets[id]);
  if (!seats.length) return finish(live);
  for (const id of seats) d.hands[id] = [{ cards: [d.shoe.pop(), d.shoe.pop()], bet: d.bets[id], done: false, split: false }];
  d.dealer = [d.shoe.pop(), d.shoe.pop()];
  enter(d, 'play', at, PLAY);
  if (sum(d.dealer) === 21) dealerPlays(d, at); // the dealer has looked under the card: the hand is over
}
function dealerPlays(d, at) {
  const needed = Object.values(d.hands).flat().some((h) => sum(h.cards) <= 21 && !natural(h));
  while (needed && sum(d.dealer) < 17) d.dealer.push(d.shoe.pop());
  enter(d, 'dealer', at, 3200 + 700 * (d.dealer.length - 1));
}

export default {
  type: 'hosted',
  min: 2, max: 12, seconds: 600, // safety stop only
  time: () => 60,
  begin: ({ ids, rng, last }) => ({
    stage: 'bet', seats: [...ids], bets: {}, hands: {}, dealer: [], move: 0, until: BET, length: BET, was: last?.shown?.bets ?? {},
    shoe: shuffle(Array.from({ length: 6 }, deck).flat(), rng).slice(0, 220),
  }),
  stepDue({ data: d }, here, at) {
    if (d.stage === 'end') return false;
    if (at >= d.until) return true;
    const on = d.seats.filter((id) => here.has(id));
    return d.stage === 'bet' ? on.length > 0 && on.every((id) => d.bets[id] != null) : d.stage === 'play' && on.every((id) => over(d, id));
  },
  step(live, here, { at }) {
    const d = live.data;
    if (d.stage === 'bet') return deal(live, at); // no bet in time: this hand goes on without them
    if (d.stage === 'play') return dealerPlays(d, at);
    finish(live);
  },
  view({ data: d }, id, at) {
    const show = d.stage === 'dealer' || d.stage === 'end', seen = show ? d.dealer : d.dealer.slice(0, 1);
    const hand = (h) => ({ ...h, n: sum(h.cards), soft: total(h.cards).soft, natural: natural(h), closed: closed(h), ...(show && { won: result(h, d.dealer) }) });
    return {
      stage: d.stage, move: d.move, seats: d.seats, ready: d.seats.filter((x) => (d.stage === 'bet' ? d.bets[x] != null : over(d, x))),
      bet: d.bets[id] ?? null, was: d.was[id] ?? null, bets: BETS, dealer: seen, dealerN: seen.length ? sum(seen) : 0,
      mine: d.hands[id]?.map((h) => ({ ...hand(h), canDouble: !closed(h) && h.cards.length === 2, canSplit: !closed(h) && pairUp(h, d.hands[id]) })) ?? null,
      others: Object.fromEntries(d.seats.filter((x) => x !== id && d.hands[x]).map((x) => [x, d.hands[x].map(hand)])), turnEndsIn: d.until - at, turnLength: d.length,
    };
  },
  input({ live, id, value: v, fail }) {
    const d = live.data;
    if (d.stage === 'bet') {
      if (d.bets[id] != null) fail('too_late');
      if (v?.bet !== 0 && !BETS.includes(v?.bet)) fail('bad_action');
      d.bets[id] = v.bet;
      return;
    }
    const hands = d.hands[id], h = hands?.[v?.k];
    // n = cards this phone saw in the hand, so a double tap does not draw twice.
    if (d.stage !== 'play' || !h || closed(h) || v.n !== h.cards.length) fail('too_late');
    if (v.go === 'hit') h.cards.push(d.shoe.pop());
    else if (v.go === 'stand') h.done = true;
    else if (v.go === 'double' && h.cards.length === 2) { h.bet *= 2; h.doubled = true; h.cards.push(d.shoe.pop()); h.done = true; }
    else if (v.go === 'split' && pairUp(h, hands)) {
      const aces = value(h.cards[0]) === 11;
      d.hands[id] = h.cards.map((c) => ({ cards: [c, d.shoe.pop()], bet: h.bet, done: aces, split: true })); // split aces get one card each
    } else fail('bad_action');
  },
  order: (live, ids) => { const pts = tally(live); return rankBy(ids, (id) => (live.data.bets[id] ? -pts[id] : undefined)); },
  tally,
  reveal: ({ data: d }) => ({ bets: d.bets, dealer: d.dealer, dealerN: d.dealer.length ? sum(d.dealer) : 0, hands: Object.fromEntries(Object.entries(d.hands).map(([id, l]) => [id, l.map((h) => ({ cards: h.cards, n: sum(h.cards), natural: natural(h), won: result(h, d.dealer) }))])) }),
};
