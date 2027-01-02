// Sound effects. Every sound is made by the phone itself from a few notes, so there are no sound files.
// Everyone sits in one room: sounds for the whole room (HOST) come from the host's phone only,
// the others from the phone of the person they are about.

// One note: start in seconds, frequency (or from > to), length, volume, wave form.
const n = (at, f, d, g = .2, type = 'triangle', to = f) => ({ at, f, d, g, type, to });
export const SOUNDS = {
  tap: [n(0, 620, .05, .1, 'triangle', 420)],
  step: [n(0, 780, .06, .12, 'triangle', 980)],
  flap: [n(0, 300, .09, .12, 'sine', 560)],
  fall: [n(0, 330, .25, .16, 'triangle', 90)],
  right: [n(0, 784, .1, .2), n(.09, 1175, .2, .2)],
  wrong: [n(0, 220, .14, .16, 'sawtooth', 196), n(.15, 165, .22, .16, 'sawtooth', 139)],
  win: [n(0, 523, .12), n(.12, 659, .12), n(.24, 784, .12), n(.36, 1047, .45, .22), n(.36, 784, .45, .1), n(.36, 659, .45, .1)],
  lose: [n(0, 392, .18, .18), n(.19, 370, .18, .18), n(.38, 349, .18, .18), n(.57, 330, .5, .18, 'triangle', 262)],
  end: [n(0, 523, .14, .16), n(.14, 659, .25, .16)],
  join: [n(0, 440, .09, .18, 'sine', 660), n(.1, 880, .16, .18, 'sine')],
  count: [n(0, 523, .11, .2)],
  go: [n(0, 1047, .3, .22)],
  tick: [n(0, 1320, .035, .12, 'square')],
  spin: [n(0, 950, .025, .09, 'square')],
  ping: [n(0, 880, .28, .15, 'sine'), n(0, 1320, .2, .06, 'sine')],
  night: [n(0, 330, .4, .16, 'sine'), n(.3, 262, .4, .16, 'sine'), n(.6, 196, .7, .18, 'sine')],
  morning: [n(0, 392, .2, .16, 'sine'), n(.18, 523, .2, .16, 'sine'), n(.36, 659, .45, .18, 'sine')],
};

const LOUD = 2; // phone speakers are small
export function schedule(ctx, out, name, t = ctx.currentTime) {
  for (const { at, f, d, g, type, to } of SOUNDS[name]) {
    const o = ctx.createOscillator(), v = ctx.createGain(), a = t + at;
    o.type = type; o.frequency.setValueAtTime(f, a); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, a + d);
    v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g * LOUD, a + .006); v.gain.exponentialRampToValueAtTime(.001, a + d);
    o.connect(v).connect(out); o.start(a); o.stop(a + d + .02);
  }
}

let ctx = null, touched = -1e9;
// Phones allow sound only after a touch, and may take it away again when the app was in the background.
export function wake() {
  const Audio = self.AudioContext ?? self.webkitAudioContext; if (!Audio) return;
  touched = performance.now();
  try {
    if (!ctx) { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ctx = new Audio(); } // ambient: music on the phone goes on
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function play(name) {
  if (!ctx || document.hidden) return;
  if (ctx.state === 'running') return schedule(ctx, ctx.destination, name);
  const asked = performance.now(); // just touched: play as soon as the phone allows it, but never late
  if (asked - touched < 300) ctx.resume().then(() => { if (performance.now() - asked < 400) schedule(ctx, ctx.destination, name); }, () => {});
}

// What to play when the room has changed from one view to the next. Uses only what is the same on every
// phone, or what this phone's owner can already see, and never anything while roles are secret.
export function cues(a, b) {
  const out = []; if (!a || a.code !== b.code) return out;
  const host = b.hostId === b.me, room = (name) => { if (host) out.push(name); };
  const was = new Set(a.players.filter((p) => !p.left).map((p) => p.id));
  if (b.players.some((p) => !p.left && !was.has(p.id))) room('join');
  const x = a.current?.live, y = b.current?.live, id = b.current?.gameId;
  if (x && !y && b.current?.last && b.current.played > a.current.played) {
    const { rows, teams } = b.current.last, me = teams ? Object.keys(teams).find((t) => teams[t].includes(b.me)) : b.me, row = rows.find((r) => r.id === me);
    if (row) out.push(rows.every((r) => r.place === 1) ? 'end' : row.place === 1 ? 'win' : row.last || row.penalty ? 'lose' : 'end');
  }
  if (y?.phase !== 'play') return out;
  if (x?.n !== y.n || x.phase !== 'play') { room('go'); return out; }
  const p = x.data, q = y.data;
  if (id === 'ma-soi') {
    if (p.stage !== q.stage) { const name = { night: 'night', dawn: 'morning', vote: 'ping', verdict: 'ping' }[q.stage]; if (name) room(name); }
    return out;
  }
  if (id === 'guessing' && !p.show && q.show) { if (y.playing) out.push(q.my === q.right ? 'right' : 'wrong'); return out; }
  if (['tien-len', 'poker', 'blackjack'].includes(id)) { // my turn: my own phone. Somebody else's play: the room
    if (q.turn && q.turn === b.me && (p.turn !== q.turn || q.move > p.move)) out.push('ping');
    else if (p.stage !== q.stage) room('ping'); else if (p.move !== q.move) room('step');
    return out;
  }
  if (['nhin-hinh', 've-doan'].includes(id) && !x.mine && y.mine) out.push('right');
  if (id === 'doan-chu' && q.team === p.team && q.hits > p.hits && q.judge) out.push('right');
  if (id === 'toi-la-ai' && !q.tilt && q.who === b.me && q.step === p.step && q.k > p.k) out.push(q.hits > p.hits ? 'right' : 'step');
  const stage = (d) => [d.stage, d.step, d.team, d.on].join();
  if (stage(p) !== stage(q)) room('ping');
  return out;
}
// The last seconds tick, except where that would help someone count, give a start signal, or spoil the night.
export const ticks = (id, data, length) => length > 8000 && !data?.show && !['dung-giay', 'phan-xa', 'ma-soi'].includes(id);
