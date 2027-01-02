// Who Am I: the phone on the forehead. Tilt the screen down: right. Tilt it up: skip.
import { G } from './strings.vi.js';

const T = G['toi-la-ai'];
const TURNED = .65, UPRIGHT = .45; // how far the screen faces the ceiling (1) or the floor (-1)
const rad = (d) => (d * Math.PI) / 180;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// iPhones, and newer Chromes, ask the person first, and only right after a tap. True once the sensor really answers.
async function canTilt() {
  const D = self.DeviceOrientationEvent; if (!D) return false;
  try { await D.requestPermission?.(); } catch {} // whatever the answer, what counts is whether the sensor speaks
  return new Promise((ok) => {
    const see = (e) => { if (e.beta != null && e.gamma != null) done(true); };
    const done = (v) => { clearTimeout(t); removeEventListener('deviceorientation', see); ok(v); };
    const t = setTimeout(() => done(false), 900);
    addEventListener('deviceorientation', see);
  });
}

const kept = new WeakMap(); // results not yet on the server survive a redraw

// The forehead itself. Runs on the holder's phone only.
function forehead({ el, live, send, h }) {
  const d = live.data, now = () => performance.now(), t0 = now() + d.startsIn, end = now() + d.turnEndsIn, turn = [live.n, d.step].join();
  const card = el.querySelector('.brow'), name = el.querySelector('[data-name]'), clock = el.querySelector('[data-clock]'), bar = el.parentNode.querySelector('.bar');
  const mine = kept.get(h)?.turn === turn && d.tilt ? kept.get(h).log : [], log = mine.length > d.log.length ? mine : [...d.log];
  kept.set(h, { turn, log });
  let armed = !d.tilt, sent = d.log.length, sending = false, stopped = false, moved = false, over = false, asked = false, touched = -1e9;

  function show() {
    const t = now(), left = Math.ceil((end - t) / 1000);
    let text, cls = '';
    if (t >= end) { text = T.over; cls = 'over'; if (!over) { over = true; if (t - end < 1000) h.sound('buzzer'); } }
    else if (t < t0) text = `${T.lift} ${Math.ceil((t0 - t) / 1000)}`;
    else if (!armed) { const last = log.at(-1); text = log.length ? (last ? T.hit : T.skipped) : T.lift; cls = log.length ? (last ? 'hit' : 'miss') : ''; }
    else { text = d.deck[log.length] ?? T.over; cls = 'on'; }
    if (name.textContent !== text) { name.textContent = text; name.style.setProperty('--len', Math.max(5, ...text.split(' ').map((w) => w.length))); name.style.setProperty('--all', Math.max(6, text.length)); }
    card.className = `brow ${cls}`;
    clock.textContent = t < t0 || t >= end ? '' : left;
    if (d.tilt && !moved && !asked && t > t0 + 1500) { asked = true; send({ step: d.step, tilt: false }); } // the sensor is silent, for example after a reload
  }
  async function push() {
    if (sending) return;
    sending = true;
    while (!stopped && sent < log.length && now() < end + 1400) { const n = log.length; if (await send({ step: d.step, log: [...log] })) sent = n; else await wait(400); }
    sending = false;
  }
  function turned(e) {
    if (e.beta == null || e.gamma == null) return;
    moved = true;
    const b = rad(e.beta), g = rad(e.gamma), z = Math.cos(b) * Math.cos(g);
    // While the page itself stays upright, turn the name to whichever edge is on top.
    if (Math.abs(z) < .5) card.style.setProperty('--turn', `${Math.round(Math.atan2(-Math.cos(b) * Math.sin(g), Math.sin(b)) / (Math.PI / 2)) * 90}deg`);
    if (!d.tilt || now() < t0 || now() >= end) return;
    if (!armed) { if (Math.abs(z) < UPRIGHT) { armed = true; show(); } return; }
    if (Math.abs(z) < TURNED || log.length >= d.deck.length) return;
    armed = false; log.push(z < 0 ? 1 : 0); h.sound(z < 0 ? 'right' : 'pass'); show(); push();
  }
  // Hands hold the phone right where the buttons of the top bar are, so here those need two taps.
  function guard(e) {
    const b = e.target.closest('button'); if (!b || now() - touched < 2500) return;
    e.stopPropagation(); touched = now();
    const was = b.textContent; b.textContent = T.twice; setTimeout(() => { b.textContent = was; }, 2500);
  }
  bar?.addEventListener('click', guard, true);
  addEventListener('deviceorientation', turned);
  const t = setInterval(show, 100); show(); push();
  return { stop() { stopped = true; clearInterval(t); removeEventListener('deviceorientation', turned); bar?.removeEventListener('click', guard, true); } };
}

const namesOf = (cards, h) => `<p class="whonames">${cards.map((c) => `<span class="${c.hit ? 'hit' : ''}">${h.esc(c.name)}</span>`).join('')}</p>`;
const hits = (cards) => cards.filter((c) => c.hit).length;

export const toiLaAi = {
  poll: 700, quiet: true,
  // While tilting, results stay inside the holder's page: only a new turn, or the switch to tapping, draws it again.
  key: ({ data: d }, me) => [d.step, d.on, d.tilt, d.who === me && d.tilt ? '' : d.k].join(),
  html({ data: d }, h) {
    const me = h.view.me, mine = d.who === me, n = (id) => h.esc(h.name(id));
    if (!d.who) return '';
    if (d.on && mine) return '<div class="brow"><div><b data-name></b><i data-clock></i></div></div>';
    const wearing = `<div class="wearing" aria-hidden="true">${h.face(d.who)}<b>?</b></div>`;
    if (d.on) return `${wearing}<h2>${T.look(n(d.who))}</h2><p class="clock" data-clock></p><p>${T.help}</p><p class="big">${T.hits(d.hits)}</p>
      ${d.tilt ? h.btn('send', T.takeOver, 'link', { value: { step: d.step, tilt: false } }) : `<p class="pair" data-judge>${h.btn('send', T.skip, 'plain', { value: { step: d.step, k: d.k, hit: false } })}${h.btn('send', T.right, 'yes', { value: { step: d.step, k: d.k, hit: true } })}</p>`}`;
    const last = d.last ? `<div class="before"><strong>${d.last.missed ? T.missed(n(d.last.id)) : T.got(n(d.last.id), hits(d.last.cards))}</strong>${namesOf(d.last.cards.slice(-8), h)}</div>` : '';
    if (!mine) return `${last}${wearing}<h2>${T.turn(n(d.who))}</h2><p>${T.soon}</p>${d.next ? `<p class="hint">${T.next(n(d.next))}</p>` : ''}`;
    return `${last}${wearing}<h2>${T.yours}</h2><ul class="how"><li>${T.how[0]}</li><li>${T.how[1]}</li><li>${T.how[2]}</li></ul><button type="button" class="go wide" data-lift>${T.go(d.turnLength / 1000)}</button>`;
  },
  start(x) {
    const { el, live: { data: d }, h, send } = x;
    if (d.on && d.who === h.view.me) return forehead(x);
    const lift = el.querySelector('[data-lift]');
    lift?.addEventListener('click', async () => { lift.disabled = true; const tilt = await canTilt(); if (lift.isConnected && !(await send({ step: d.step, go: true, tilt }))) lift.disabled = false; });
    if (!d.on) return;
    const clock = el.querySelector('[data-clock]'), judge = el.querySelector('[data-judge]'), from = performance.now() + d.startsIn, end = performance.now() + d.turnEndsIn;
    const show = () => { const now = performance.now(); clock.textContent = now < from ? T.soonUp : now >= end ? T.over : Math.ceil((end - now) / 1000); judge?.toggleAttribute('inert', now < from || now >= end); };
    const t = setInterval(show, 200); show();
    return { stop: () => clearInterval(t), update: (l) => { const p = el.querySelector('.big'); if (p) p.textContent = T.hits(l.data.hits); } };
  },
  show: (s, h) => `<details class="more"><summary>${T.all}</summary>${Object.entries(s.answers).map(([id, a]) => `<p><strong>${h.esc(h.name(id))}</strong></p>${a.cards.length ? namesOf(a.cards, h) : `<p>${T.hits(0)}</p>`}`).join('')}</details>`,
  note: (id, s) => T.hits(hits(s.answers[id]?.cards ?? [])),
};
