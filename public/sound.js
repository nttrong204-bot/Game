// Sound effects. Every sound is made by the phone itself from a few notes, so there are no sound files.
// Everyone sits in one room: sounds for the whole room (HOST) come from the host's phone only,
// the others from the phone of the person they are about.

// One voice: start in seconds, frequency (from > to, or a list of stops), length, volume, wave form.
// in: how long it swells (0.006 = struck). lp: cut everything above this, for a dark tone.
const n = (at, f, d, g = .2, type = 'triangle', to = f, more) => ({ at, f, d, g, type, to, ...more });
// Noise around a pitch: breath, cymbals, cards, explosions.
const s = (at, f, d, g = .2, to = f, more) => n(at, f, d, g, 'noise', to, more);
// Phone speakers play nothing below about 200 Hz, so a drum is a falling tone plus a slap, not a deep bass.
const drum = (at, g = .3, f = 420) => [n(at, f, .28, g, 'triangle', f / 4), n(at, f / 2, .4, g * .8, 'sine', 55), s(at, f * 2, .09, g * .9, f)];
const chord = (at, notes, d, g, type = 'triangle', more) => notes.map((f) => n(at, f, d, g, type, f, more));
const brass = (at, notes, d, g = .1) => chord(at, notes, d, g, 'sawtooth', { lp: 2400, in: .025 });
// A drum roll that grows until `len`, then stops dead. What follows it is the payoff.
const roll = (len, g = .5, hits = Math.round(len * 17)) => Array.from({ length: hits }, (_, i) => s(i / 17, 1500, .075, g * (.18 + .82 * (i / hits) ** 2), 1100));
const card = (at, g = .45) => [s(at, 3200, .05, g, 1400), n(at + .035, 300, .05, g * .6, 'triangle', 150)];

export const SOUNDS = {
  // Small answers to a finger.
  tap: [n(0, 620, .05, .1, 'triangle', 420)],
  step: [n(0, 780, .06, .12, 'triangle', 980)],
  flap: [n(0, 300, .09, .12, 'sine', 560)],
  point: [n(0, 988, .07, .12, 'square', 988, { lp: 3500 }), n(.07, 1319, .2, .12, 'square', 1319, { lp: 3500 })],
  fall: [s(0, 1400, .16, .3, 400), n(.02, 520, .45, .2, 'triangle', 90), ...drum(.4, .22)],
  right: [n(0, 784, .1, .2), n(.09, 1175, .12, .2), n(.18, 1568, .35, .18), s(.18, 7000, .3, .05)],
  wrong: [n(0, 233, .16, .16, 'sawtooth', 208, { lp: 1800 }), n(0, 247, .16, .12, 'sawtooth', 220, { lp: 1800 }), n(.18, 175, .42, .18, 'sawtooth', 139, { lp: 1600 }), n(.18, 185, .42, .12, 'sawtooth', 147, { lp: 1600 })],

  // A round begins and ends.
  join: [n(0, 440, .09, .18, 'sine', 660), n(.1, 880, .16, .18, 'sine')],
  riser: [s(0, 400, .85, .22, 5000, { in: .75 }), n(0, 196, .85, .12, 'sawtooth', 784, { in: .7, lp: 2200 })],
  count: [...drum(0, .26), n(0, 523, .14, .14)],
  go: [...drum(0, .36, 560), ...brass(0, [523, 784, 1047], .5, .1), s(0, 6000, .6, .12, 3500)],
  beat: [...drum(0, .15, 300), ...drum(.17, .1, 260)],
  tick: [n(0, 1320, .035, .12, 'square'), ...drum(0, .1, 300)],
  tock: [n(0, 1760, .04, .15, 'square'), n(.5, 1760, .04, .1, 'square'), ...drum(0, .2, 380), ...drum(.5, .12, 380)],
  end: [n(0, 523, .14, .16), n(.14, 659, .25, .16), n(.14, 784, .25, .1)],
  win: [...brass(0, [523, 659], .11), ...brass(.13, [523, 659], .11), ...brass(.26, [659, 784], .14), ...brass(.42, [523, 784, 1047, 1319], .7, .09), ...drum(.42, .26), s(.42, 6500, .8, .1, 4000)],
  champion: [...roll(.6, .3), ...drum(.62, .32, 520), ...brass(.62, [523, 659, 784], .22), ...brass(.88, [587, 740, 880], .22), ...brass(1.14, [659, 831, 988], .22),
    ...drum(1.4, .36, 560), ...brass(1.4, [523, 784, 1047, 1319, 1568], 1.2, .08), s(1.4, 6500, 1.3, .14, 3500), ...[1568, 2093, 2637, 3136].map((f, i) => n(1.55 + i * .09, f, .3, .07, 'sine'))],
  lose: [...[392, 370, 349].flatMap((f, i) => [n(i * .24, f, .22, .17, 'sawtooth', f * .97, { lp: 1300, in: .03 })]), n(.72, 330, .95, .2, 'sawtooth', [330, 311, 325, 294, 308, 262, 220], { lp: 1200, in: .03 }), ...drum(1.6, .2)],

  // Suspense, then what it was for.
  roll: roll(2.05),
  hit: [...drum(0, .34, 520), ...brass(0, [392, 466, 587], .55, .1), s(0, 5500, .5, .1, 3000)],
  reveal: [s(0, 700, .32, .18, 4500, { in: .28 }), n(.3, 1047, .3, .13, 'sine'), n(.36, 1568, .45, .12, 'sine'), n(.42, 2093, .5, .08, 'sine')],
  vote: [...drum(0, .3), ...drum(.28, .3), ...drum(.56, .36), ...brass(.56, [220, 262, 330], .8, .08)],
  dare: [...drum(0, .32), ...brass(0, [311, 440], .3), ...drum(.34, .36, 500), ...brass(.34, [294, 415, 587], .8, .1)],
  cheer: [s(0, 1800, 1.1, .16, 2600, { in: .2 }), ...Array.from({ length: 14 }, (_, i) => s(.05 + i * .065 + (i % 3) * .012, 1900 + (i % 4) * 350, .035, .22)), ...brass(0, [523, 659, 784], .35, .08)],
  fail: [n(0, 311, .2, .16, 'sawtooth', 294, { lp: 1300 }), n(.22, 277, .6, .18, 'sawtooth', 185, { lp: 1200 })],
  locked: [n(0, 1100, .03, .12, 'square', 700), ...drum(.03, .16, 340)],
  buzzer: [...chord(0, [196, 208, 392], .6, .12, 'sawtooth', { lp: 2200, in: .01 }), ...drum(0, .2)],
  spin: [n(0, 950, .025, .09, 'square')],
  ping: [n(0, 880, .28, .15, 'sine'), n(0, 1320, .2, .06, 'sine')],

  // Werewolf Night and Find the Spy. Only what everybody can see on screen.
  night: [n(0, 330, 1.9, .2, 'sine', [330, 620, 660, 650, 640, 520, 370], { in: .25 }), n(0, 660, 1.9, .05, 'triangle', [660, 1240, 1320, 1300, 1280, 1040, 740], { in: .25 }), ...chord(.2, [196, 233], 2.1, .07, 'sawtooth', { lp: 700, in: .7 }), s(0, 500, 2.1, .06, 900, { in: .8 })],
  potion: [...[300, 420, 350, 500, 390, 600].map((f, i) => n(i * .13, f, .1, .15, 'sine', f * 1.7)), ...chord(.1, [311, 370, 440], 1.3, .06, 'sine', { in: .4 })],
  morning: [n(0, 392, .2, .16, 'sine'), n(.18, 523, .2, .16, 'sine'), n(.36, 659, .5, .18, 'sine'), ...[2300, 2700, 2500, 2900].map((f, i) => n(.5 + i * .12, f, .07, .07, 'sine', f * 1.25))],
  death: [...[0, .85].flatMap((t) => [n(t, 392, 1.3, .2, 'sine'), n(t, 941, .8, .09, 'sine'), n(t, 1176, .5, .06, 'sine'), ...drum(t, .24)]), ...chord(0, [196, 233, 277], 2, .06, 'sawtooth', { lp: 900, in: .3 })],
  doom: [...drum(0, .36, 480), ...brass(0, [233, 277, 392], .35, .1), ...drum(.42, .38, 480), ...brass(.42, [196, 233, 277], 1.2, .11)],
  caught: [...drum(0, .34, 520), ...brass(0, [392, 494, 587], .2), ...brass(.24, [523, 659, 784, 1047], .7, .09), ...drum(.24, .28), s(.24, 6500, .6, .1, 4000)],

  // Cards.
  turn: [n(.16, 880, .2, .15, 'sine'), n(.28, 1175, .32, .15, 'sine')],
  card: card(0), deal: [0, .11, .22, .33].flatMap((t) => card(t, .36)), flip: [...card(0, .5), n(.04, 740, .12, .07, 'sine')],
  pass: [s(0, 1500, .14, .24, 700)], knock: [...drum(0, .18, 340), ...drum(.13, .18, 340)],
  sweep: [s(0, 2600, .26, .16, 700, { in: .1 })],
  chips: [0, .05, .09, .15].flatMap((t, i) => [n(t, 3100 + i * 260, .05, .07, 'sine'), s(t, 5200, .03, .14)]),
  allin: [s(0, 500, .5, .22, 5500, { in: .45 }), ...[0, .05, .1, .15, .2, .25, .3, .35].map((t, i) => n(t, 2700 + i * 190, .05, .07, 'sine')), ...drum(.5, .4, 560), ...brass(.5, [294, 440, 587, 698], 1, .1)],
  bomb: [n(0, 1500, .24, .1, 'sine', 500), ...drum(.24, .42, 640), s(.24, 1600, 1.1, .5, 200), s(.24, 5000, .35, .2, 1500), ...brass(.3, [233, 330, 466], .8, .09)],
  bust: [s(0, 1500, .18, .24, 500), n(0, 330, .5, .18, 'sawtooth', 110, { lp: 1400 })],
  jackpot: [...[784, 988, 1175, 1568, 1976, 2349].map((f, i) => n(i * .07, f, .3, .12, 'triangle')), ...brass(.42, [784, 988, 1175], .6, .08), s(.42, 7000, .7, .1, 5000)],
};

// Everything goes through one chain: a touch of room, and a limiter so that two sounds at once do not crackle.
const LOUD = 2; // phone speakers are small
export function chain(ctx, out = ctx.destination) {
  const inp = ctx.createGain(), limit = ctx.createDynamicsCompressor(), echo = ctx.createConvolver(), wet = ctx.createGain(), rate = ctx.sampleRate;
  const hall = ctx.createBuffer(1, rate * .9, rate), hiss = ctx.createBuffer(1, rate, rate);
  hall.getChannelData(0).forEach((_, i, a) => { a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 4; });
  hiss.getChannelData(0).forEach((_, i, a) => { a[i] = Math.random() * 2 - 1; });
  echo.buffer = hall; wet.gain.value = .3;
  limit.threshold.value = -10; limit.knee.value = 6; limit.ratio.value = 16; limit.attack.value = .002; limit.release.value = .12;
  inp.connect(limit); inp.connect(echo).connect(wet).connect(limit); limit.connect(out);
  return { inp, hiss };
}
// pitch: the same sound higher or lower, for a streak that climbs.
export function schedule(ctx, { inp, hiss }, name, t = ctx.currentTime, pitch = 1) {
  for (const { at, f, d, g, type, to, in: swell = .006, lp } of SOUNDS[name]) {
    const a = t + at, v = ctx.createGain(), noise = type === 'noise'; let o, tone, tail;
    if (noise) { o = ctx.createBufferSource(); o.buffer = hiss; o.loop = true; tail = ctx.createBiquadFilter(); tail.type = 'bandpass'; tail.Q.value = .8; tone = tail.frequency; o.connect(tail); }
    else { o = ctx.createOscillator(); o.type = type; tone = o.frequency; tail = o; }
    tone.setValueAtTime(f * pitch, a);
    if (Array.isArray(to)) to.forEach((x, i) => tone.exponentialRampToValueAtTime(x * pitch, a + (d * (i + 1)) / to.length)); else if (to !== f) tone.exponentialRampToValueAtTime(to * pitch, a + d);
    if (lp) { const dark = ctx.createBiquadFilter(); dark.frequency.value = lp; tail = tail.connect(dark); }
    v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g * LOUD, a + swell); v.gain.exponentialRampToValueAtTime(.001, a + d);
    tail.connect(v).connect(inp); if (noise) o.start(a, Math.random() * .5); else o.start(a); o.stop(a + d + .02);
  }
}

let ctx = null, line = null, touched = -1e9;
// Phones allow sound only after a touch, and may take it away again when the app was in the background.
export function wake() {
  const Audio = self.AudioContext ?? self.webkitAudioContext; if (!Audio) return;
  touched = performance.now();
  try {
    if (!ctx) { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ctx = new Audio(); line = chain(ctx); } // ambient: music on the phone goes on
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
// later: seconds to wait, for a card that turns over a moment after the page changed.
export function play(name, { later = 0, pitch = 1 } = {}) {
  if (!ctx || document.hidden) return;
  const now = () => schedule(ctx, line, name, ctx.currentTime + later, pitch);
  if (ctx.state === 'running') return now();
  const asked = performance.now(); // just touched: play as soon as the phone allows it, but never late
  if (asked - touched < 300) ctx.resume().then(() => { if (performance.now() - asked < 400) now(); }, () => {});
}

// A streak climbs by half steps, up to an octave and a half.
export const climb = (k) => ({ pitch: 2 ** (Math.min(k, 18) / 12) });

// What to play when the room has changed from one view to the next: names, or [name, { later }]. Uses only what
// is the same on every phone, or what this phone's owner can already see, and never anything while roles are secret.
const top = (d) => d.top?.cards.join();
const CARDS = ['tien-len', 'poker', 'blackjack'];
// Games where hearing that somebody else has answered is pressure, and gives nothing away.
const RACE = ['nhin-hinh', 've-doan', 'gan-nhat', 'so-doc-nhat', 'tap-so', 'bat-song'];

function poker(p, q) { // what everybody at the table saw happen
  const out = [], broke = q.seats.some((id) => !q.stacks[id] && p.stacks[id] && !q.folded.includes(id));
  if (broke) out.push('allin');
  else if (q.pot > p.pot) out.push('chips');
  else if (q.folded.length > p.folded.length) out.push('pass');
  else if (q.board.length === p.board.length || p.stage !== 'run') out.push('knock');
  if (q.board.length > p.board.length) out.push(q.stage === 'run' ? 'hit' : ['flip', { later: .25 }]);
  if (q.stage === 'run' && q.board.length < 5) out.push(['roll', { later: q.board.length > p.board.length ? .15 : 0 }]); // ends as the next card turns
  return out;
}
function tienLen(p, q) {
  if (top(p) !== top(q)) return [!q.top ? 'sweep' : q.top.bomb ? 'bomb' : 'card'];
  return ['pass'];
}
function myHand(p, q) { // Blackjack: my own new card
  const at = q.mine?.findIndex((x, i) => x.cards.length > (p.mine?.[i]?.cards.length ?? 0) || (q.mine.length !== p.mine?.length && x.closed)) ?? -1;
  if (at < 0) return [];
  const x = q.mine[at], later = p.mine ? 0 : .45;
  return [...(p.mine ? ['card'] : []), ...(x.n > 21 ? [['bust', { later: .12 }]] : x.n === 21 ? [['jackpot', { later: later + .12 }]] : [])];
}

export function cues(a, b) {
  const out = []; if (!a || a.code !== b.code) return out;
  const host = b.hostId === b.me, room = (...names) => { if (host) out.push(...names); };
  const was = new Set(a.players.filter((p) => !p.left).map((p) => p.id));
  if (b.players.some((p) => !p.left && !was.has(p.id))) room('join');
  const c = b.current, x = a.current?.live, y = c?.live, id = c?.gameId;
  if (x && !y && c?.last && c.played > a.current.played) {
    if (id === 'khoai-nong') room('bomb');
    const { rows, teams } = c.last, me = teams ? Object.keys(teams).find((t) => teams[t].includes(b.me)) : b.me, row = rows.find((r) => r.id === me);
    // The last round of the game: whoever is first overall gets the big one.
    const over = c.goal === 'points' ? c.standings[0]?.points >= c.target : c.played >= c.target, first = c.standings.filter((r) => r.rank === 1);
    if (row && over && c.played > 1 && first.length < c.standings.length && first.some((r) => r.id === me || r.id === b.me)) out.push('champion');
    else if (row) out.push(rows.every((r) => r.place === 1) ? 'end' : row.place === 1 ? 'win' : row.last || row.penalty ? 'lose' : 'end');
  }
  if (y?.phase === 'ready' && (x?.n !== y.n || x.phase !== 'ready')) room('riser');
  if (y?.phase !== 'play') return out;
  const q = y.data;
  if (x?.n !== y.n || x.phase !== 'play') { room(q.stage === 'white' ? 'jackpot' : 'go'); return out; }
  const p = x.data;
  if (id === 'ma-soi') {
    if (p.stage !== q.stage) { const name = { night: 'night', witch: 'potion', dawn: q.died?.length ? 'death' : 'morning', vote: 'vote', verdict: q.hanged ? 'doom' : 'ping' }[q.stage]; if (name) room(name); }
    return out;
  }
  if (id === 'gian-diep') {
    if (p.step !== q.step) room({ vote: 'vote', out: !q.out ? 'ping' : q.gone.find((g) => g.id === q.out)?.spy ? 'caught' : 'doom' }[q.stage] ?? 'ping');
    return out;
  }
  if (id === 'guessing') {
    if (!p.show && q.show) { if (y.playing) out.push(q.my === q.right ? 'right' : 'wrong'); }
    else if (p.stage !== q.stage) room('reveal'); else if (q.answered > p.answered && q.my === p.my) room('locked');
    return out;
  }
  if (id === 'that-thach' && p.stage !== q.stage) { room({ do: q.card?.kind === 'dare' ? 'dare' : 'reveal', done: q.got ? 'cheer' : 'fail' }[q.stage] ?? 'ping'); return out; }
  if (CARDS.includes(id)) { // somebody's play: the room. My turn, my own cards: my own phone
    if (id === 'blackjack') {
      if (p.stage !== q.stage) room(...(q.stage === 'play' ? ['deal'] : q.dealer.slice(1).map((_, i) => ['flip', { later: i * .7 }]))); // as the cards turn on screen
      if (q.stage === 'play') out.push(...myHand(p, q));
    } else if (p.move !== q.move) room(...(id === 'poker' ? poker : tienLen)(p, q));
    if (q.turn && q.turn === b.me && (p.turn !== q.turn || q.move > p.move)) out.push('turn');
    return out;
  }
  if (['nhin-hinh', 've-doan'].includes(id) && !x.mine && y.mine) out.push('right');
  else if (RACE.includes(id) && p.stage === q.stage && y.done.length > x.done.length && !!x.mine === !!y.mine) room('locked');
  if (id === 'doan-chu' && q.team === p.team && q.judge && q.on) { if (q.hits > p.hits) out.push('right'); else if (p.on && q.k !== p.k) out.push('pass'); }
  if (id === 've-doan' && q.scores) { const t = Object.keys(y.teams).find((z) => y.teams[z].includes(b.me)); if (q.k > p.k) out.push(q.scores[t] > p.scores[t] ? 'right' : 'pass'); }
  if (id === 'khoai-nong' && q.k !== p.k) { if (q.holder === b.me) out.push('turn'); else room('pass'); }
  if (id === 'toi-la-ai' && !q.tilt && q.who === b.me && q.step === p.step && q.k > p.k) out.push(q.hits > p.hits ? 'right' : 'pass');
  const stage = (d) => [d.stage, d.step, d.team, d.on].join();
  if (stage(p) !== stage(q)) room(id === 'doan-chu' ? (q.on ? 'go' : p.on ? 'buzzer' : 'ping') : id === 'bat-song' ? 'reveal' : 'ping');
  return out;
}
// The last seconds: a heartbeat, then a clock, then a faster clock. Not where that would help someone count,
// give a start signal, or spoil the night.
export function ticks(id, data, length, sec) {
  if (sec < 1 || sec > 10 || length <= 8000 || data?.show || ['dung-giay', 'phan-xa'].includes(id) || (id === 'ma-soi' && !['day', 'vote'].includes(data?.stage))) return null;
  return sec <= 3 ? 'tock' : sec <= 5 ? 'tick' : length >= 20000 && !CARDS.includes(id) ? 'beat' : null;
}
