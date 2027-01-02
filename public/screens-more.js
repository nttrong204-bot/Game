// More playing screens. What a screen is: see screens.js.
import { climb } from './sound.js';
import { G } from './strings.vi.js';

const css = (rgb) => `rgb(${rgb.join(',')})`;

// --- Color Hunt ---
// Reads the middle of a photo. The half of those pixels nearest to the target counts, so a small
// object on a table still works.
async function readPhoto(file, target) {
  let img;
  try { img = await createImageBitmap(file); } catch {
    img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); URL.revokeObjectURL(img.src);
  }
  const w = img.width, hgt = img.height, cut = Math.min(w, hgt);
  const paint = (size, part) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const s = cut * part; cv.getContext('2d').drawImage(img, (w - s) / 2, (hgt - s) / 2, s, s, 0, 0, size, size);
    return cv;
  };
  const px = paint(40, .35).getContext('2d').getImageData(0, 0, 40, 40).data, all = [];
  for (let i = 0; i < px.length; i += 4) all.push([px[i], px[i + 1], px[i + 2]]);
  const far = (p) => p.reduce((n, v, i) => n + (v - target[i]) ** 2, 0);
  const near = all.sort((a, b) => far(a) - far(b)).slice(0, all.length / 2);
  const rgb = [0, 1, 2].map((k) => Math.round(near.reduce((n, p) => n + p[k], 0) / near.length));
  const small = paint(120, .8);
  let photo, q = .7;
  do { photo = small.toDataURL('image/jpeg', q); q -= .15; } while (photo.length > 12000 && q > 0);
  return { rgb, photo };
}
const colorHunt = {
  quiet: true,
  key: ({ mine }) => (mine ? [mine.score, mine.last, mine.done, mine.photo?.length].join() : ''),
  html({ data: d, mine }, h) {
    const T = G['color-hunt'], has = mine?.score != null;
    return `<p class="ask">${T.find}</p><div class="swatch" style="background:${css(d.rgb)}"><b class="big">${d.name}</b></div>
      ${has ? `<div class="shot"><img src="${mine.photo}" alt=""><i style="background:${css(mine.rgb)}"></i></div><p class="big">${T.best(mine.score)}</p>${mine.last < mine.score ? `<p>${T.last(mine.last)}</p>` : ''}` : ''}
      ${mine?.done ? `<p>${h.S.waitOthers}</p>` : `<p class="msg" data-msg role="status"></p><label class="camera ${has ? 'again' : ''}"><span data-label>${has ? T.again : T.shoot}</span><input id="${h.id('photo')}" type="file" accept="image/*" capture="environment"></label>${has ? h.btn('send', T.done, 'go wide', { value: { done: true } }) : ''}`}`;
  },
  start({ el, live, send, h }) {
    const input = el.querySelector('input[type=file]'); if (!input) return;
    input.onchange = async () => {
      const file = input.files[0]; if (!file) return;
      const label = el.querySelector('[data-label]'), was = label.textContent;
      label.textContent = G['color-hunt'].reading;
      let shot;
      try { shot = await readPhoto(file, live.data.rgb); } catch { el.querySelector('[data-msg]').textContent = h.S.errors.photo; }
      if (shot) await send(shot);
      label.textContent = was; input.value = '';
    };
  },
  show(s, h) {
    const T = G['color-hunt'], shots = Object.entries(s.answers).filter(([, a]) => a.photo);
    return `<div class="swatch low" style="background:${css(s.rgb)}"><b class="big">${s.name}</b></div><div class="gallery">${shots.map(([id, a]) => `<figure><img src="${a.photo}" alt="${h.esc(T.photoOf(h.name(id)))}"><figcaption>${h.esc(h.name(id))}, ${T.score(a.score)}</figcaption></figure>`).join('')}</div>`;
  },
  note: (id, s, h) => (s.answers[id]?.score != null ? G['color-hunt'].score(s.answers[id].score) : h.S.noAnswer),
};

// Sends a running score now and then, and once more just before time is up.
function reporter(live, send) {
  let best = null, sent = null;
  const go = () => { if (best && best !== sent) { sent = best; send(best, true); } };
  const every = setInterval(go, 3000), end = setTimeout(go, Math.max(0, live.endsIn - 30));
  return { put(run, now) { best = run; if (now) go(); }, stop() { clearInterval(every); clearTimeout(end); } };
}

// --- Odd Color ---
const khacMau = {
  quiet: true,
  html: () => '<p class="big" data-score></p><div class="tiles" data-tiles></div>',
  start({ el, live, send, h }) {
    const box = el.querySelector('[data-tiles]'), T = G['khac-mau'], out = reporter(live, send), t0 = performance.now();
    let at = live.mine?.score ?? 0, locked = 0;
    const draw = () => {
      const b = live.data.boards[at];
      el.querySelector('[data-score]').textContent = T.score(at);
      if (!b) { box.innerHTML = ''; return; }
      const light = b.lighter ? 48 : 62, odd = light + (b.lighter ? b.diff : -b.diff);
      box.style.setProperty('--n', b.size);
      box.innerHTML = Array.from({ length: b.size ** 2 }, (_, i) => `<button type="button" data-i="${i}" aria-label="${T.tile(i + 1)}" style="background:hsl(${b.hue} 55% ${i === b.odd ? odd : light}%)"></button>`).join('');
    };
    box.onpointerdown = (e) => {
      const b = e.target.closest('button'), now = performance.now();
      if (!b || now < locked || now > t0 + live.endsIn) return;
      if (+b.dataset.i === live.data.boards[at].odd) { at += 1; h.sound('step', climb(at)); out.put({ score: at, ms: now - t0 }); draw(); }
      else { h.sound('wrong'); locked = now + 1000; box.classList.add('locked'); setTimeout(() => box.classList.remove('locked'), 1000); }
    };
    draw();
    return out;
  },
  show: () => '',
  note: (id, s, h) => (s.answers[id] ? G['khac-mau'].score(s.answers[id].score) : h.S.noAnswer),
};

// --- Repeat It ---
const nhoDay = {
  quiet: true,
  html: (live, h) => `<p class="big" data-say></p><div class="lights">${G['nho-day'].colors.map((n, i) => `<button type="button" class="l${i}" data-i="${i}" aria-label="${n}"></button>`).join('')}</div><p data-info></p>`,
  key: (live) => !!live.mine?.over,
  start({ el, live, send, h }) {
    const T = G['nho-day'], { seq } = live.data, pads = [...el.querySelectorAll('.lights button')], out = reporter(live, send), t0 = performance.now();
    const text = (say, info) => { el.querySelector('[data-say]').textContent = say; el.querySelector('[data-info]').textContent = info; };
    if (live.mine?.over) { text(T.score(live.mine.score), h.S.waitOthers); pads.forEach((p) => { p.disabled = true; }); return out; }
    let best = live.mine?.score ?? 0, ms = live.mine?.ms ?? 0, len = Math.max(3, best + 1), lives = 3, step = -1, timers = [];
    const after = (t, fn) => timers.push(setTimeout(fn, t));
    const flash = (i, t) => { pads[i].classList.add('lit'); after(t, () => pads[i].classList.remove('lit')); };
    const info = () => `${T.score(best)}. ${T.lives(lives)}`;
    const watch = () => {
      step = -1; text(T.look, info());
      const gap = Math.max(300, 520 - len * 20);
      for (let k = 0; k < len; k++) after(600 + k * gap, () => flash(seq[k], gap * .65));
      after(600 + len * gap, () => { step = 0; text(T.turn, info()); });
    };
    el.querySelector('.lights').onpointerdown = (e) => {
      const b = e.target.closest('button'); if (!b || step < 0) return;
      const i = +b.dataset.i; flash(i, 160); h.sound(i !== seq[step] ? 'wrong' : step + 1 === len ? 'right' : 'tap');
      if (i !== seq[step]) {
        lives -= 1; step = -1;
        if (!lives) { out.put({ score: best, ms, over: true }, true); return text(T.score(best), h.S.waitOthers); }
        return after(400, watch);
      }
      step += 1;
      if (step < len) return;
      best = len; ms = Math.round(performance.now() - t0); len += 1; step = -1;
      const all = len > seq.length;
      out.put({ score: best, ms, ...(all && { over: true }) }, all);
      if (!all) after(500, watch);
    };
    watch();
    return { stop() { out.stop(); timers.forEach(clearTimeout); } };
  },
  show: () => '',
  note: (id, s, h) => (s.answers[id] ? G['nho-day'].score(s.answers[id].score) : h.S.noAnswer),
};

// --- 1 to 20 ---
const tapSo = {
  key: (live) => !!live.mine,
  html: (live, h) => (live.mine ? `<p class="big">${h.S.sec(live.mine.ms)}</p>` : `<p class="big" data-next>${G['tap-so'].next(1)}</p><div class="cells">${live.data.cells.map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div>`),
  start({ el, h, send }) {
    const box = el.querySelector('.cells'); if (!box) return;
    const t0 = h.begun('tap'); let next = 1;
    const tap = (b, e) => {
      if (!b || +b.dataset.n !== next) return;
      b.classList.add('gone'); next += 1; h.sound('step', climb(next - 2));
      if (next > 20) send({ ms: e.timeStamp - t0 }); else el.querySelector('[data-next]').textContent = G['tap-so'].next(next);
    };
    box.onpointerdown = (e) => tap(e.target.closest('button'), e);
    box.onkeydown = (e) => { if (e.code === 'Enter' || e.code === 'Space') tap(e.target.closest('button'), e); };
  },
  show: () => '',
  note: (id, s, h) => (s.answers[id] ? h.S.sec(s.answers[id].ms) : h.S.noAnswer),
};

// --- Closest Wins ---
const ganNhat = {
  key: (live) => !!live.mine,
  html({ data: d, mine }, h) {
    const T = G['gan-nhat'];
    return `<h2>${d.ask}</h2>${mine ? `<p class="big">${T.yours(T.num(mine.n, d.unit))}</p>` : `<form data-form="answer" class="answer"><input id="${h.id('answer')}" name="answer" inputmode="numeric" aria-label="${T.guess}" placeholder="${T.guess}" autocomplete="off" enterkeyhint="send" maxlength="14"><button class="go">${h.S.send}</button></form>${d.unit ? `<p>${d.unit}</p>` : ''}<p class="msg" data-msg role="status"></p>`}`;
  },
  show: (s) => `<p>${s.ask}</p><p class="big">${G['gan-nhat'].num(s.answer, s.unit)}</p>`,
  note: (id, s, h) => (s.answers[id] ? G['gan-nhat'].num(s.answers[id].n, s.unit) : h.S.noAnswer),
};

// --- Đọc Vị ---
const docVi = {
  poll: 1000,
  key: ({ data: d }) => d.stage + JSON.stringify(d.picks),
  html({ data: d }, h) {
    const T = G['doc-vi'], full = d.picks.filter((v) => v != null).length === d.pairs.length;
    return `<h2>${d.stage === 'self' ? T.self : h.esc(T.guess(h.name(d.about)))}</h2><ul class="duo">${d.pairs.map((pair, i) => `<li>${pair.map((text, v) => h.btn('send', text, 'pick', { value: { stage: d.stage, i, v } }, `aria-pressed="${d.picks[i] === v}"${full ? ' disabled' : ''}`)).join('')}</li>`).join('')}</ul>${full ? `<p class="big">${h.S.waitOthers}</p>` : ''}`;
  },
  show(s, h) {
    const T = G['doc-vi'], n = (id) => h.esc(h.name(id));
    return Object.keys(s.scores).map((id) => `<details${id === h.view.me ? ' open' : ''}><summary>${T.about(n(id), n(s.about[id]))}: ${T.score(s.scores[id])}</summary><ul class="reveal">${s.pairs.map((pair, i) => { const real = s.self[s.about[id]][i], ok = s.guess[id][i] === real; return `<li><b class="${ok ? 'yes' : 'no'}">${ok ? '✓' : '✗'}</b> ${pair[real]}</li>`; }).join('')}</ul></details>`).join('');
  },
  note: (id, s) => G['doc-vi'].score(s.scores[id] ?? 0),
};

// --- Guessing ---
const PHOTO_DIR = new URL('photos/', import.meta.url).href;
const credit = (q, h) => (q.by ? `<a class="credit" href="${h.esc(q.link)}" target="_blank" rel="noopener">${h.esc(G.guessing.credit(q.by, q.lic ?? 'CC BY 2.0'))}</a>` : '');
const places = (total) => Object.entries(total).sort((a, b) => b[1] - a[1]);
const guessing = {
  poll: 700,
  key: ({ data: d }) => [d.stage, d.my, d.show ? '' : d.answered].join(),
  html({ data: d, total }, h) {
    const T = G.guessing, got = d.picks?.[h.view.me];
    const photo = d.photo ? `<div class="photo${d.show ? ' low' : ''}"><img src="${PHOTO_DIR}${d.photo}.webp" alt="${T.photo}" draggable="false"></div>` : '';
    const face = (i) => Object.entries(d.picks ?? {}).filter(([, p]) => p.c === i).map(([id]) => h.esc(h.name(id))).join(', ');
    const choices = d.choices.map((c, i) => {
      const state = d.show ? (i === d.right ? 'is-right' : 'is-wrong') : d.my == null ? '' : d.my === i ? 'is-mine' : 'is-out';
      return `<button type="button" class="q${i} ${state}" data-c="${i}" ${d.show || d.my != null ? 'disabled' : ''}><i aria-hidden="true">${d.show ? (i === d.right ? '✓' : '✗') : 'ABCD'[i]}</i><span>${h.esc(c)}${face(i) ? `<small>${face(i)}</small>` : ''}</span></button>`;
    }).join('');
    const top = d.show ? places(d.total) : [];
    return `<p class="count-line">${T.count(d.k + 1, d.count)} <span>${T.options[d.theme]}</span></p><h2 class="q">${h.esc(d.ask)}</h2>${photo}${d.show ? credit(d, h) : ''}<div class="choices">${choices}</div>
      ${d.show ? `<p class="mark ${got?.got ? 'good' : ''}" role="status">${got ? (got.got ? T.right(got.got) : T.wrong) : T.slow}</p><ol class="race">${top.map(([id, n]) => `<li class="${id === h.view.me ? 'me' : ''}"><b>${top.findIndex(([, m]) => m === n) + 1}</b><span>${h.esc(h.name(id))}</span><span>${n}</span></li>`).join('')}</ol>` : `<p role="status">${d.my != null ? `${T.locked} ` : ''}${T.answered(d.answered, total)}</p>`}`;
  },
  start({ el, live, send }) {
    if (live.data.next) new Image().src = `${PHOTO_DIR}${live.data.next}.webp`; // ready before the next question
    const all = [...el.querySelectorAll('[data-c]')];
    if (!live.data.show && live.data.my == null) for (const b of all) b.onclick = async () => {
      all.forEach((x) => { x.disabled = true; x.classList.add(x === b ? 'is-mine' : 'is-out'); });
      if (!(await send({ k: live.data.k, c: +b.dataset.c }))) all.forEach((x) => { x.disabled = false; x.classList.remove('is-mine', 'is-out'); });
    };
  },
  show: (s, h) => `<details><summary>${G.guessing.list}</summary><ol class="answers">${s.list.map((q) => `<li>${q.photo ? `<img src="${PHOTO_DIR}${q.photo}.webp" alt="">` : ''}<div>${h.esc(q.ask)}<br><b>${h.esc(q.right)}</b> ${credit(q, h)}</div></li>`).join('')}</ol></details>`,
  note: (id, s) => `${G.guessing.points(s.total[id] ?? 0)}, ${G.guessing.hits(s.hits[id] ?? 0, s.list.length)}`,
};

// --- Bắt Sóng ---
const scale = (pair, inside) => `<div class="scale"><div class="track">${inside}</div><p><b>${pair[0]}</b><b>${pair[1]}</b></p></div>`;
const pin = (pos, label, cls = '') => `<i class="pin ${cls}" style="left:${pos}%"><span>${label}</span></i>`;
const batSong = {
  poll: 1000,
  key: ({ data: d, mine }) => [d.stage, !!d.clue, !!mine].join(),
  html({ data: d, mine }, h) {
    const T = G['bat-song'], name = (id) => h.esc(h.name(id)), secret = d.target != null && scale(d.pair, pin(d.target, '', 'goal'));
    if (d.stage === 'clue') {
      if (!d.pair) return `${h.face(d.givers[0])}<p class="big">${T.wait(name(d.givers[0]))}</p>`;
      return `<p class="ask">${T.yours}</p>${secret}${d.clue ? `<p class="big">${h.esc(d.clue)}</p><p>${T.sent} ${h.S.waitOthers}</p>` : `<form data-form="clue" class="answer"><input id="${h.id('clue')}" name="clue" maxlength="40" aria-label="${T.write}" placeholder="${T.hint}" autocomplete="off" enterkeyhint="send"><button class="go">${h.S.send}</button></form><p class="msg" data-msg role="status"></p>`}`;
    }
    const clue = `<p class="ask">${T.clue(name(d.giver))}</p><p class="word">${h.esc(d.clue ?? T.noClue)}</p>`;
    if (mine) return `${clue}${secret || scale(d.pair, mine.pos == null ? '' : pin(mine.pos, h.S.you, 'mine'))}<p class="big">${h.S.waitOthers}</p>`;
    return `${clue}<p>${T.place}</p>${scale(d.pair, `<input type="range" id="${h.id('pos')}" min="0" max="100" value="50" aria-label="${T.place}">`)}<button type="button" class="go wide" data-lock>${T.lock}</button>`;
  },
  start({ el, send }) {
    const b = el.querySelector('[data-lock]');
    if (b) b.onclick = async () => { b.disabled = true; if (!(await send({ stage: 'guess', pos: +el.querySelector('input').value }))) b.disabled = false; };
  },
  show(s, h) {
    const T = G['bat-song'];
    return s.givers.map((g) => {
      const { pair, clue, target } = s.sheets[g], who = Object.entries(s.answers).filter(([id, a]) => a.pos != null && (!s.duel || id !== g));
      return `<p class="ask">${T.clue(h.esc(h.name(g)))}: <b class="big">${h.esc(clue ?? T.noClue)}</b></p>${scale(pair, pin(target, '', 'goal') + who.sort((a, b) => a[1].pos - b[1].pos).map(([id, a], i) => pin(a.pos, h.esc(h.name(id)), `lane${i % 3}`)).join(''))}`;
    }).join('');
  },
  note(id, s, h) {
    const T = G['bat-song'], a = s.answers[id], g = s.duel ? s.givers.find((x) => x !== id) : s.givers[0], goal = s.sheets[g]?.target;
    if (s.sheets[id] && !s.sheets[id].clue) return T.noClue;
    if (a?.giver) { const all = Object.entries(s.answers).filter(([, x]) => x.pos != null).map(([, x]) => Math.abs(x.pos - goal)); return all.length ? T.avg(Math.round(all.reduce((x, y) => x + y, 0) / all.length)) : ''; }
    return a?.free ? T.free : a?.pos != null ? T.off(Math.abs(a.pos - goal)) : h.S.noAnswer;
  },
};

// --- Gián Điệp ---
const clueList = (clues, h) => (clues.length ? `<ul class="clues">${clues.map((c) => `<li><b>${h.esc(h.name(c.id))}</b> <span>${c.text ? h.esc(c.text) : `<em>${G['gian-diep'].spoken}</em>`}</span></li>`).join('')}</ul>` : '');
const gianDiep = {
  poll: 900,
  key: ({ data: d }) => [d.step, d.mine].join(),
  html({ data: d }, h) {
    const T = G['gian-diep'], me = h.view.me, n = (id) => h.esc(h.name(id)), alive = d.alive.includes(me), clock = '<p class="clock" data-clock></p>';
    const tap = (label, cls, value) => h.btn('send', label, cls, { value: { step: d.step, ...value } });
    const peek = `<details class="peek"><summary>${T.peek}</summary><p class="big">${h.esc(d.word)}</p></details>`, dead = alive ? '' : `<p class="big">${T.dead}</p>`;
    const clues = clueList(d.clues, h), lap = d.duel ? '' : `<p class="count-line">${T.lap(d.lap)}</p>`;
    if (d.stage === 'word') return `<p class="ask">${T.yours}</p><p class="word">${h.esc(d.word)}</p><p>${T.keep}</p><p>${d.duel ? T.duel : T.spies(d.spies)}</p>${d.mine ? `<p class="big">${h.S.waitOthers}</p>` : tap(T.ok, 'go wide', {})}`;
    if (d.stage === 'turn') {
      const next = d.next[0] ? `<p class="hint">${T.next(n(d.next[0]))}</p>` : '';
      if (d.speaker !== me) return `${lap}${h.face(d.speaker)}<h2>${T.turn(n(d.speaker))}</h2>${clock}${next}${dead}${clues}${peek}`;
      return `${lap}<h2>${T.myTurn}</h2>${clock}<p>${T.say}</p><form data-form="clue" class="answer"><input id="${h.id('clue')}" name="clue" maxlength="40" aria-label="${T.type}" placeholder="${T.type}" autocomplete="off" enterkeyhint="send"><button class="go">${T.done}</button></form><p class="msg" data-msg role="status"></p>${clues}${peek}`;
    }
    if (d.stage === 'talk') return `${lap}<h2>${T.talk}</h2>${clock}${clues}${dead || (d.mine ? `<p class="big">${h.S.waitOthers}</p>` : `<p>${T.talkHint}</p>${tap(T.ready, 'go wide', {})}`)}<p data-tapped></p>${peek}`;
    if (d.stage === 'vote' && d.duel) return `<h2>${T.duelVote}</h2>${clock}${clues}${d.mine ? `<p class="big">${T[d.mine]}</p><p>${h.S.waitOthers}</p>` : `<div class="pair">${tap(T.same, 'yes', { who: 'same' })}${tap(T.diff, 'go', { who: 'diff' })}</div>`}${peek}`;
    if (d.stage === 'vote') return `${lap}<h2>${T.vote}</h2>${clock}${dead || `<div class="names">${d.alive.filter((id) => id !== me).map((id) => h.btn('send', `${h.face(id)}<span>${n(id)}</span>`, 'person', { value: { step: d.step, who: id } }, `aria-pressed="${d.mine === id}"`)).join('')}</div>`}<p data-tapped></p>${clues}${peek}`;
    const spy = d.gone.find((g) => g.id === d.out)?.spy;
    return `${d.out ? `<div class="fell">${h.face(d.out)}<h2>${T.out(n(d.out), spy)}</h2></div>` : `<h2>${T.noOut}</h2>${d.stale === 1 ? `<p>${T.stale}</p>` : ''}`}<ul>${Object.entries(d.tally).map(([a, b]) => `<li>${T.voteLine(n(a), n(b))}</li>`).join('')}</ul>${dead}`;
  },
  start({ el, live }) {
    const T = G['gian-diep'], end = performance.now() + live.data.turnEndsIn;
    const show = () => { const c = el.querySelector('[data-clock]'); if (c) c.textContent = Math.max(0, Math.ceil((end - performance.now()) / 1000)); };
    show();
    const t = setInterval(show, 250);
    return {
      update(l) { const p = el.querySelector('[data-tapped]'); if (p) p.textContent = (l.data.stage === 'vote' ? T.voted : T.readyN)(l.data.tapped, l.data.alive.length); },
      stop: () => clearInterval(t),
    };
  },
  show(s, h) {
    const T = G['gian-diep'], e = h.esc;
    return `${s.duel ? `<p class="big">${s.spies.length ? T.wasDiff(e(s.common), e(s.odd)) : T.wasSame(e(s.common))}</p>` : `<p class="big">${T.wins[s.winner] ?? ''}</p><p>${T.word(e(s.common))}</p><p>${T.odd(e(s.odd))}</p>`}${s.clues.length ? `<details><summary>${T.clues}</summary>${clueList(s.clues, h)}</details>` : ''}`;
  },
  note: (id, s, h) => (s.duel ? G['gian-diep'].guessed(s.votes[id]) ?? h.S.noAnswer : G['gian-diep'][s.spies.includes(id) ? 'spy' : 'civil']),
};

// --- Truth or Dare ---
const thatThach = {
  poll: 1000,
  key: ({ data: d }) => [d.step, d.mine, d.own?.map((p) => p.n).join('-')].join(),
  html({ data: d }, h) {
    const T = G['that-thach'], me = h.view.me, n = (id) => h.esc(h.name(id)), clock = '<p class="clock" data-clock></p>';
    const tap = (label, cls, value, more) => h.btn('send', label, cls, { value: { step: d.step, ...value } }, more);
    const card = d.card && `<div class="card is-${d.card.kind}"><b>${T[d.card.kind]}</b><p>${h.esc(d.card.text)}</p><small>${d.card.own ? T.own : T.stock}</small></div>`;
    if (d.stage === 'write') {
      const box = (kind) => {
        const own = d.own.filter((p) => p.kind === kind);
        return `<section class="box is-${kind}"><h3>${T[kind]} <span>${own.length}</span></h3><ul>${own.map((p) => `<li><span>${h.esc(p.text)}</span>${d.mine ? '' : tap('✕', 'drop', { drop: p.n }, `aria-label="${h.esc(T.drop(p.text))}"`)}</li>`).join('')}</ul>
          ${d.mine || own.length >= d.most ? '' : `<form data-form="prompt" data-kind="${kind}" class="answer"><input id="${h.id(kind + (own.at(-1)?.n ?? 0))}" name="add" maxlength="120" aria-label="${T[kind]}" placeholder="${T.hint[kind]}" autocomplete="off" enterkeyhint="send"><button class="go">${T.add}</button></form>${tap(T.suggest, 'link', { kind, stock: true })}`}</section>`;
      };
      return `<h2>${T.write}</h2>${clock}<p>${T.hidden}</p><p class="msg" data-msg role="status"></p>${box('truth')}${box('dare')}<p data-tapped></p>${d.mine ? `<p class="big">${h.S.waitOthers}</p>${tap(T.edit, 'plain wide', { ready: false })}` : tap(T.ready, 'go wide', { ready: true })}`;
    }
    const next = d.next ? `<p class="hint">${T.next(n(d.next))}</p>` : '';
    if (d.stage === 'pick') {
      if (d.who !== me) return `${h.face(d.who)}<h2>${T.pickTheirs(n(d.who))}</h2>${clock}${next}`;
      return `<h2>${T.pickMine}</h2>${clock}<div class="two">${['truth', 'dare'].map((k) => tap(`<b>${T[k]}</b><small>${T.left(d.left[k])}</small>`, `is-${k}`, { kind: k })).join('')}</div>`;
    }
    const title = `${h.face(d.who)}<h2>${d.who === me ? T.yours : T.turn(n(d.who))}</h2>`;
    if (d.stage === 'done') return `${title}${card}<p class="big" role="status">${d.got ? T.got(d.got) : T.zero}</p>${next}`;
    return `${title}${card}${clock}${d.who === me ? `<p>${T.wait}</p>${tap(T.skip, 'plain wide', { vote: 'skip' })}` : `<p>${T.judge}</p><div class="pair">${tap(T.yes, 'yes', { vote: 'yes' }, `aria-pressed="${d.mine === 'yes'}"`)}${tap(T.no, 'no', { vote: 'no' }, `aria-pressed="${d.mine === 'no'}"`)}</div>`}<p data-tapped></p>`;
  },
  start({ el, live }) {
    const T = G['that-thach'], end = performance.now() + live.data.turnEndsIn;
    const show = () => { const c = el.querySelector('[data-clock]'); if (c) c.textContent = Math.max(0, Math.ceil((end - performance.now()) / 1000)); };
    show();
    const t = setInterval(show, 250);
    return {
      update({ data: d, total }) { const p = el.querySelector('[data-tapped]'); if (p) p.textContent = d.stage === 'write' ? `${T.total(d.total)}. ${T.readyN(d.tapped, total)}` : T.voted(d.tapped, total - 1); },
      stop: () => clearInterval(t),
    };
  },
  show: (s, h) => `<details><summary>${G['that-thach'].log}</summary><ul class="clues">${s.log.map((l) => `<li><b>${h.esc(h.name(l.id))}</b> <span>${G['that-thach'][l.kind]}: ${h.esc(l.text)}</span></li>`).join('')}</ul></details>`,
  note: (id, s) => G['that-thach'].points(s.log.find((l) => l.id === id)?.got ?? 0),
};

// --- Deep Talk ---
const tamSu = {
  poll: 1000,
  key: ({ data: d }) => d.step,
  html({ data: d }, h) {
    const T = G['tam-su'], me = h.view.me, mine = d.who === me, n = (id) => h.esc(h.name(id));
    const tap = (label, cls, value) => h.btn('send', label, cls, { value: { step: d.step, ...value } });
    const title = `<div class="teller">${h.face(d.who)}<h2>${mine ? T.yours : T.turn(n(d.who))}</h2></div>`, next = `<p class="hint">${d.next ? T.next(n(d.next)) : T.lastOne}</p>`;
    if (d.stage === 'draw') return `${title}${mine ? tap(`<b>${T.options[d.level]}</b><span>${T.draw}</span>`, 'deck', { draw: true }) : `<div class="deck"><b>${T.options[d.level]}</b><span>${T.waiting(n(d.who))}</span></div>`}${next}`;
    const pass = h.view.hostId === me;
    return `${title}<div class="talk is-${d.level}"><small>${T.options[d.level]}</small><p>${h.esc(d.card)}</p></div>${mine ? `${tap(T.done, 'go wide', { next: true })}${d.swaps ? tap(T.swap(d.swaps), 'link', { swap: true }) : ''}` : `<p>${T.listen}</p>${pass ? tap(T.pass, 'link', { next: true }) : ''}`}${next}`;
  },
  show(s, h) {
    const T = G['tam-su'];
    return `<h1>${T.lap}</h1>${s.log.length ? `<ul class="told">${s.log.map((l) => `<li>${h.face(l.id)}<div><strong>${h.esc(h.name(l.id))}</strong><span>${h.esc(l.text)}</span></div></li>`).join('')}</ul><p class="hint">${T.thanks}</p>` : `<p>${T.none}</p>`}`;
  },
  note: () => '',
};

export const MORE = {
  'tam-su': tamSu,
  'that-thach': thatThach,
  'gian-diep': gianDiep,
  guessing, 'bat-song': batSong, 'color-hunt': colorHunt, 'khac-mau': khacMau, 'nho-day': nhoDay, 'tap-so': tapSo, 'gan-nhat': ganNhat, 'doc-vi': docVi };
