// The best five of up to seven cards. Cards as in lib/tien-len.js.
import { rank, suit } from './tien-len.js';
export const high = (c) => (rank(c) === 12 ? 2 : rank(c) + 3); // 2..14
export const NAMES = ['high', 'pair', 'two', 'three', 'straight', 'flush', 'full', 'four', 'sflush', 'royal'];

function five(cards) {
  const v = cards.map(high).sort((a, b) => b - a), n = new Map();
  for (const x of v) n.set(x, (n.get(x) ?? 0) + 1);
  const by = [...n].sort((a, b) => b[1] - a[1] || b[0] - a[0]), shape = by.map((x) => x[1]).join(''), vals = by.map((x) => x[0]);
  const flush = cards.every((c) => suit(c) === suit(cards[0]));
  const wheel = v.join() === '14,5,4,3,2', top = n.size === 5 && (v[0] - v[4] === 4 || wheel) ? (wheel ? 5 : v[0]) : 0;
  if (flush && top) return [top === 14 ? 9 : 8, top];
  if (shape === '41') return [7, ...vals];
  if (shape === '32') return [6, ...vals];
  if (flush) return [5, ...v];
  if (top) return [4, top];
  return [{ 311: 3, 221: 2, 2111: 1, 11111: 0 }[shape], ...vals];
}
export const compare = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0); return 0; };
// The cards that make the hand: without the kickers.
export function core({ score, cards }) { return [1, 2, 3, 7].includes(score[0]) ? cards.filter((c) => cards.filter((x) => high(x) === high(c)).length > 1) : score[0] ? cards : []; }
// { score, cards }: compare(score, score) tells who wins. Fewer than five cards: only pairs and the like.
export function best(cards) {
  if (cards.length < 5) {
    const n = {}; for (const c of cards) n[high(c)] = (n[high(c)] ?? 0) + 1;
    const two = Object.values(n).filter((x) => x === 2).length, most = Math.max(...Object.values(n));
    return { score: [most === 4 ? 7 : most === 3 ? 3 : two], cards };
  }
  let top = null;
  const pick = (from, got) => {
    if (got.length === 5) { const score = five(got); if (!top || compare(score, top.score) > 0) top = { score, cards: got }; return; }
    for (let i = from; i <= cards.length - (5 - got.length); i++) pick(i + 1, [...got, cards[i]]);
  };
  pick(0, []);
  return top;
}
