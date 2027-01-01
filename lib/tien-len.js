// Card combinations of Tiến Lên miền Nam. lib/tien-len.js and public/tien-len.js are the same file:
// the phone uses it to light up the Play button, the server decides. A test keeps them equal.
// A card is 0..51: rank = floor(card / 4) with 3 lowest, A = 11, 2 = 12; suit = card % 4: bích, chuồn, rô, cơ.
// So a higher number is a higher card.
export const rank = (c) => Math.floor(c / 4);
export const suit = (c) => c % 4;
const TWO = 12;

// { type: single | pair | triple | quad | run | pairs, len, top } or null. "pairs" = đôi thông, len counts its pairs.
export function combo(cards) {
  const list = [...cards].sort((a, b) => a - b), n = list.length, top = list.at(-1);
  if (!n || new Set(list).size !== n) return null;
  const r = list.map(rank);
  if (r.every((x) => x === r[0])) return n <= 4 ? { type: ['single', 'pair', 'triple', 'quad'][n - 1], len: 1, top } : null;
  if (r.at(-1) === TWO || n < 3) return null; // a 2 never goes into a run
  if (r.every((x, i) => x === r[0] + i)) return { type: 'run', len: n, top };
  if (n >= 6 && n % 2 === 0 && r.every((x, i) => x === r[0] + (i >> 1))) return { type: 'pairs', len: n / 2, top };
  return null;
}
const isTwo = (c, type) => c.type === type && rank(c.top) === TWO;

// May a be played on b?
export function beats(a, b) {
  if (a.type === b.type && a.len === b.len) return a.top > b.top;
  const three = a.type === 'pairs' && a.len === 3, four = a.type === 'pairs' && a.len >= 4;
  if (three) return isTwo(b, 'single');
  if (a.type === 'quad') return isTwo(b, 'single') || isTwo(b, 'pair') || (b.type === 'pairs' && b.len === 3);
  if (four) return isTwo(b, 'single') || isTwo(b, 'pair') || b.type === 'quad' || (b.type === 'pairs' && b.len < a.len);
  return false;
}
// Four pairs in a row may chop at any moment, also after passing.
export const anytime = (a, b) => a.type === 'pairs' && a.len >= 4 && !!b && beats(a, b);
