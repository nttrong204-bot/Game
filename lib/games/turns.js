// For card games: whose turn it is, and what happens when that person is slow, locked their phone or left.
const SLOW = 10000; // after missing a turn, the next ones are short until the person plays again
const AWAY = 5000; // a phone that is off gets only this long

export const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const deck = () => Array.from({ length: 52 }, (_, i) => i);
// The others in playing order, starting after id.
export const after = (seats, id) => { const i = seats.indexOf(id); return [...seats.slice(i + 1), ...seats.slice(0, i)]; };

export function startTurn(d, id, at, ms) {
  d.length = d.slow?.[id] ? Math.min(SLOW, ms) : ms;
  Object.assign(d, { turn: id, since: at, until: at + d.length, move: d.move + 1 });
}
export const turnDue = (d, here, at, members) => at >= d.until || !members.has(d.turn) || (!here.has(d.turn) && at >= d.since + AWAY);
export const missed = (d) => { (d.slow ??= {})[d.turn] = true; };
export const played = (d, id) => { if (d.slow) delete d.slow[id]; };
export function finish(live) { live.data.stage = 'end'; for (const id of live.ids) live.inputs[id] = { ok: true }; }
