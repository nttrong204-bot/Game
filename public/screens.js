// The playing screen of each game. A screen is:
//   poll                 how often to ask for news while playing, in ms (default 1500)
//   key(live, me)        optional: the screen is drawn again only when this text changes
//   watch                optional: true if people who are not in this round may see the screen too
//   quiet                optional: hide the "2 of 4 are done" line
//   html(live, h)        the markup, drawn once
//   start({ el, live, send, h, redraw })   optional: runs after drawing. Returns { update(live), stop() }
//   show(shown, h)       what everyone sees above the ranking after the round
//   note(id, shown, h)   the small text beside a player or team in the ranking
import { climb } from './sound.js';
import { G } from './strings.vi.js';
import { gameIcon } from './icons.js';
import { MORE } from './screens-more.js';
import { CARDS } from './screens-cards.js';
import { toiLaAi } from './screens-who.js';

const COLORS = ['#2b2f52', '#c2392f', '#1c5fa8', '#f4a62a'];
const answerForm = (h, label) => `<form data-form="answer" class="answer"><input id="${h.id('answer')}" name="answer" aria-label="${label}" placeholder="${label}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="60"><button class="go">${h.S.send}</button></form><p class="msg" data-msg role="status"></p>`;
const focusSoon = (el) => { const i = el.querySelector('input'); if (i && matchMedia('(hover:hover)').matches === false) i.focus({ preventScroll: true }); };

function drawLines(cv, lines) {
  const c = cv.getContext('2d'), k = cv.width / 1000;
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  c.lineCap = c.lineJoin = 'round'; c.lineWidth = 11 * k;
  for (const [color, ...p] of lines) {
    c.strokeStyle = COLORS[color] ?? COLORS[0];
    c.beginPath(); c.moveTo(p[0] * k, p[1] * k);
    if (p.length === 2) c.lineTo(p[0] * k + .1, p[1] * k);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i] * k, p[i + 1] * k);
    c.stroke();
  }
}

const count = (s) => Math.max(3, [...new Intl.Segmenter().segment(s)].length);
const nhinHinh = {
  key: (live) => !!live.mine,
  html: (live, h) => `<p class="ask">${G['nhin-hinh'].ask}</p><p class="puzzle" style="--n:${count(live.data.pictures)}">${h.esc(live.data.pictures)}</p>
    <p class="shape" aria-label="${live.data.shape.join(', ')}">${live.data.shape.map((n) => `<span>${'<i></i>'.repeat(n)}</span>`).join('')}</p>
    ${live.mine ? `<p class="big">${G['nhin-hinh'].right}</p><p>${h.S.sec(live.mine.at)}</p>` : answerForm(h, G['nhin-hinh'].answer)}`,
  start: ({ el }) => focusSoon(el),
  show: (s, h) => `<p class="puzzle small">${h.esc(s.pictures)}</p><p class="big">${h.esc(s.answer)}</p>`,
  note: (id, s, h) => (s.answers[id] ? h.S.sec(s.answers[id].at) : h.S.noAnswer),
};

const doanChu = {
  poll: 900,
  key: ({ data: d }) => [d.team, d.guesser, d.on, d.k].join(),
  html({ data: d }, h) {
    const T = G['doan-chu'], me = h.view.me, solo = h.view.current.live.teams[d.team].length === 1;
    const scores = `<p class="chips">${d.queue.map((t) => `<span class="tag ${t}">${h.esc(h.name(t))}: ${d.scores[t]?.hits ?? (t === d.team ? d.hits : 0)}</span>`).join('')}</p>`;
    const who = `<p class="ask">${solo ? '' : `${h.S.team[d.team]}. `}${d.guesser === me ? T.youGuess : h.esc(T.guesser(h.name(d.guesser)))}</p>`;
    if (!d.on) return `${who}${d.guesser === me ? h.btn('send', T.go, 'go wide', { value: { go: true } }) : `<p>${T.wait}</p>`}${scores}`;
    return `${who}<p class="clock" data-clock></p>${d.guesser === me ? `<p class="word">?</p><p>${T.listen}</p>${h.btn('send', T.skip, 'plain wide', { value: { k: d.k, hit: false } })}` : `<p class="word">${h.esc(d.word)}</p>
      ${d.judge ? `<p>${T.clue}</p><p class="pair">${h.btn('send', T.skip, 'plain', { value: { k: d.k, hit: false } })}${h.btn('send', T.hit, 'yes', { value: { k: d.k, hit: true } })}</p>` : `<p>${T.watch}</p>`}`}
      <p class="big">${T.hits(d.hits)}</p>${scores}`;
  },
  start({ el, live }) {
    const end = live.data.turnEndsIn == null ? null : performance.now() + live.data.turnEndsIn;
    const show = () => { const c = el.querySelector('[data-clock]'); if (c && end) c.textContent = Math.max(0, Math.ceil((end - performance.now()) / 1000)); };
    show();
    const t = setInterval(show, 250);
    return { stop: () => clearInterval(t) };
  },
  show: () => '',
  note: (id, s, h) => `${G['doan-chu'].hits(s.answers[id]?.hits ?? 0)}`,
};

const thatBia = {
  poll: 1000,
  // While writing, only my own state redraws the form, so typing survives other people finishing.
  key: ({ data: d, mine }, me) => d.stage + JSON.stringify(d.marks ?? 0) + !!mine + !!d.wrote?.includes(me),
  html(live, h) {
    const T = G['that-bia'], d = live.data, S = h.S;
    if (d.stage === 'write') {
      const count = `<p data-wrote>${T.wrote(d.wrote.length, h.view.players.filter((p) => !p.left).length)}</p>`;
      if (d.wrote.includes(h.view.me)) return `<p class="big">${S.waitOthers}</p>${count}`;
      const field = (kind, i, label, hint) => `<label>${label} ${i + 1}<input id="${h.id(kind + i)}" name="${kind}${i}" maxlength="100" placeholder="${hint}" autocomplete="off"></label>`;
      return `<h2>${T.write}</h2><p>${T.privacy}</p><form data-form="facts" class="facts">
        ${[0, 1, 2].map((i) => field('yes', i, T.yes, i ? '' : T.yesHint)).join('')}${[0, 1].map((i) => field('no', i, T.no, i ? '' : T.noHint)).join('')}
        <p class="msg" data-msg role="status"></p><button class="go wide">${T.save}</button></form>${h.btn('send', h.view.current.live.teams[h.view.current.live.unit].length > 1 ? T.skip : T.skipAlone, 'link', { value: { skip: true } })}${count}`;
    }
    return `<h2>${T.about(h.esc(h.name(d.team)))}</h2>${d.free ? `<p class="big">${T.free(d.free)}</p>` : ''}<ul class="sheet">${d.facts.map((text, i) => {
      const m = d.marks[i] ?? {};
      const pick = (label, on, value, cls = '') => h.btn('send', label, 'pick ' + cls, { value: { i, ...value } }, `aria-pressed="${on}"${live.mine ? ' disabled' : ''}`);
      return `<li><p>${h.esc(text)}</p><div>${pick(T.truth, m.truth === true, { truth: true }, 'yes')}${pick(T.lie, m.truth === false, { truth: false }, 'no')}</div>
        ${d.people.length < 2 ? '' : `<div role="group" aria-label="${T.whose}"><span>${T.whose}</span>${d.people.map((p) => pick(h.esc(h.name(p)), m.who === p, { who: p })).join('')}</div>`}</li>`;
    }).join('')}</ul>${live.mine ? `<p class="big">${S.waitOthers}</p>` : h.btn('send', T.done, 'go wide', { value: { done: true } })}`;
  },
  show(s, h) {
    const T = G['that-bia'];
    return Object.entries(s.sheets).map(([team, facts]) => `<details${team === h.myTeam ? ' open' : ''}><summary>${h.esc(h.name(team))}: ${T.score(s.scores[team])}</summary>${s.free[team] ? `<p>${T.free(s.free[team])}</p>` : ''}<ul class="reveal">${facts.map((f) =>
      `<li><b class="${f.truth ? 'yes' : 'no'}">${f.truth ? T.truth : T.lie}</b> ${h.esc(f.text)} <em>${h.esc(h.name(f.by))}</em> ${f.mark.truth === f.truth ? '✓' : '✗'}${f.mark.who === f.by ? '✓✓' : ''}</li>`).join('')}</ul></details>`).join('');
  },
  note: (id, s) => G['that-bia'].score(s.scores[id] ?? 0),
};
const FLY = { w: 360, h: 480, x: 90, gap: 150, every: 190, speed: 135, g: 1150, flap: -340, r: 13, pole: 46 };
const coBay = {
  quiet: true, // everyone plays to the end, so no count of who is done
  html: () => `<div class="sky"><canvas width="${FLY.w}" height="${FLY.h}" tabindex="0" aria-label="${G['co-bay'].tap}"></canvas></div>`,
  start({ el, live, send, h }) {
    const cv = el.querySelector('canvas'), c = cv.getContext('2d'), { gaps } = live.data;
    const over = performance.now() + live.endsIn;
    const gapY = (i) => 90 + (gaps[i % gaps.length] / 1000) * (FLY.h - 180 - 60) + 30;
    const poleX = (i) => FLY.x + 220 + i * FLY.every - dist;
    let y, v, dist, score, alive, ms, best = null, sent = null, last = performance.now(), carry = 0, raf, wing = 0;
    const reset = () => { y = FLY.h / 2 - 20; v = 0; dist = 0; score = 0; ms = 0; alive = 'wait'; };
    const better = (a, b) => !b || a.score > b.score || (a.score === b.score && a.ms > b.ms);
    const report = () => {
      if (ms > 0 && better({ score, ms }, best)) best = { score, ms: Math.round(ms) };
      if (best && better(best, sent)) { sent = best; send(best, true); }
    };
    const flap = (e) => {
      e?.preventDefault();
      if (performance.now() > over) return;
      if (alive === 'down') { if (performance.now() - fell < 350) return; reset(); }
      alive = 'fly'; v = FLY.flap; wing = 1; h.sound('flap');
    };
    let fell = 0;
    // Fixed steps, so the flight is the same on a slow and a fast phone.
    const step = (dt) => {
      if (alive !== 'fly') return;
      ms += dt * 1000; v += FLY.g * dt; y += v * dt; dist += FLY.speed * dt; wing = Math.max(0, wing - dt * 4);
      const had = score; score = Math.max(0, Math.floor((dist - 220 - FLY.pole / 2) / FLY.every) + 1); if (score > had) h.sound('point', climb(score));
      let hit = y > FLY.h - 40 || y < -30;
      const near = Math.round((dist - 220) / FLY.every);
      for (const i of [near - 1, near, near + 1]) if (i >= 0) {
        const px = poleX(i);
        if (Math.abs(px - FLY.x) < FLY.pole / 2 + FLY.r - 3 && Math.abs(y - gapY(i)) > FLY.gap / 2 - FLY.r + 3) hit = true;
      }
      if (hit) { alive = 'down'; fell = performance.now(); h.sound('fall'); report(); }
    };
    const draw = () => {
      const sky = c.createLinearGradient(0, 0, 0, FLY.h); sky.addColorStop(0, '#6fc3f7'); sky.addColorStop(1, '#fff1c9');
      c.fillStyle = sky; c.fillRect(0, 0, FLY.w, FLY.h);
      c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(285, 85, 34, 0, 7); c.fill();
      c.fillStyle = '#8fd0a0'; c.beginPath(); c.moveTo(0, FLY.h);
      for (let x = 0; x <= FLY.w; x += 12) c.lineTo(x, FLY.h - 90 - 26 * Math.sin((x + dist * .25) / 60)); c.lineTo(FLY.w, FLY.h); c.fill();
      const first = Math.max(0, Math.floor((dist - 280) / FLY.every));
      for (let i = first; i < first + 5; i++) {
        const px = poleX(i), g = gapY(i);
        if (px < -60 || px > FLY.w + 60) continue;
        for (const [a, b] of [[0, g - FLY.gap / 2], [g + FLY.gap / 2, FLY.h]]) {
          for (const dx of [-12, 12]) {
            c.fillStyle = '#3d8b3d'; c.fillRect(px + dx - 11, a, 22, b - a); c.fillStyle = '#7cc05a'; c.fillRect(px + dx - 7, a, 5, b - a);
            c.fillStyle = '#2b6a30'; for (let k = Math.ceil(a / 48) * 48; k < b; k += 48) c.fillRect(px + dx - 12, k, 24, 4);
          }
        }
      }
      c.fillStyle = '#5aa04a'; c.fillRect(0, FLY.h - 26, FLY.w, 26);
      c.save(); c.translate(FLY.x, y); c.rotate(Math.max(-.4, Math.min(.9, v / 600)));
      c.strokeStyle = '#e8722c'; c.lineWidth = 3; c.beginPath(); c.moveTo(-10, 6); c.lineTo(-34, 12); c.moveTo(-10, 8); c.lineTo(-32, 17); c.stroke();
      c.fillStyle = '#fff'; c.strokeStyle = '#33203a'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 2, 18, 11, 0, 0, 7); c.fill(); c.stroke();
      c.lineWidth = 9; c.beginPath(); c.moveTo(12, -2); c.quadraticCurveTo(20, -14, 26, -12); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke();
      c.fillStyle = '#e8722c'; c.beginPath(); c.moveTo(29, -16); c.lineTo(50, -10); c.lineTo(29, -8); c.fill();
      c.fillStyle = '#33203a'; c.beginPath(); c.arc(27, -13, 1.8, 0, 7); c.fill();
      c.fillStyle = '#d9e3ea'; c.strokeStyle = '#33203a'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, -2); c.lineTo(-14, wing > .4 ? 20 : -24); c.lineTo(-10, 2); c.closePath(); c.fill(); c.stroke();
      c.restore();
      c.fillStyle = '#33203a'; c.textAlign = 'center'; c.font = '700 44px "Paytone One", sans-serif'; c.fillText(score, FLY.w / 2, 60);
      c.font = '600 18px "Be Vietnam Pro", sans-serif';
      if (alive !== 'fly') c.fillText(G['co-bay'].tap, FLY.w / 2, FLY.h / 2 + 60);
      if (best) c.fillText(G['co-bay'].best(best.score), FLY.w / 2, 88);
    };
    const loop = (now) => {
      carry = Math.min(.1, carry + (now - last) / 1000); last = now;
      while (carry >= 1 / 120) { step(1 / 120); carry -= 1 / 120; }
      draw();
      if (now < over) raf = requestAnimationFrame(loop); else report();
    };
    reset(); raf = requestAnimationFrame(loop);
    const keys = (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') flap(e); };
    cv.addEventListener('pointerdown', flap); cv.addEventListener('keydown', keys); cv.focus({ preventScroll: true });
    // A phone that stops drawing (locked screen) still hands in its best run.
    const end = setTimeout(report, Math.max(0, live.endsIn - 30));
    return { stop() { cancelAnimationFrame(raf); clearTimeout(end); } };
  },
  show: () => '',
  note: (id, s, h) => (s.answers[id] ? G['co-bay'].score(s.answers[id].score) : h.S.noAnswer),
};

const veDoan = {
  poll: 700, quiet: true,
  // A guesser's page stays as it is from word to word, so that the keyboard stays open.
  key: ({ data: d, mine }) => [d.stage, d.drawer, !!mine, !!d.word, d.ready, d.word && d.k].join(),
  html(live, h) {
    const T = G['ve-doan'], d = live.data;
    const canvas = `<canvas class="paper${d.word && !live.mine ? ' pen' : ''}" width="600" height="600"></canvas>`;
    if (live.mine) return `<p class="big">${G['nhin-hinh'].right}</p>${canvas}`;
    const row = d.stage ? '' : `<div class="passing"><span class="chips" data-scores>${this.scores(d, h)}</span><button type="button" class="plain" data-skip>${T.skip}</button></div>`;
    if (d.ready) return `<p class="big">${h.S.waitOthers}</p><canvas class="paper" width="600" height="600"></canvas>`;
    if (d.word) return `<p class="ask">${T.draw}: <b class="big">${h.esc(d.word)}</b></p>${canvas}<p class="tools">${T.colors.map((n, i) => `<button type="button" data-color="${i}" aria-label="${n}" aria-pressed="${!i}" style="--c:${COLORS[i]}"></button>`).join('')}<button type="button" class="plain" data-clear>${T.clear}</button></p>${d.stage ? `<button type="button" class="go wide" data-ready>${T.ready}</button>` : ''}${row}<p class="msg" data-msg role="status"></p>`;
    return `<p class="ask">${h.esc((d.stage ? T.drew : T.guess)(h.name(d.drawer)))}</p>${canvas}${answerForm(h, G['nhin-hinh'].answer)}${row}`;
  },
  scores: (d, h) => Object.entries(d.scores).map(([t, n]) => `<span class="tag ${t}">${h.esc(h.name(t))}: ${n}</span>`).join(''),
  start({ el, live, send, h }) {
    let k = live.data.k;
    const cv = el.querySelector('canvas'), skip = el.querySelector('[data-skip]'), input = el.querySelector('input');
    if (skip) skip.onclick = async () => { skip.disabled = true; await send({ k, pass: true }); skip.disabled = false; };
    const score = (l) => { const p = el.querySelector('[data-scores]'), now = p && veDoan.scores(l.data, h); if (p && p.innerHTML !== now) p.innerHTML = now; };
    let lines = live.data.lines.map((l) => [...l]);
    drawLines(cv, lines);
    if (!live.data.word || live.mine || live.data.ready) return { update(l) { drawLines(cv, l.data.lines); score(l); if (l.data.k !== k) { k = l.data.k; if (input) input.value = ''; } } };
    let color = 0, line = null, queue = [], from = 0, sending = false;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((n) => Math.max(0, Math.min(1000, Math.round(n * 1000)))); };
    cv.onpointerdown = (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); line = [color, ...at(e)]; lines.push(line); from = 1; drawLines(cv, lines); };
    cv.onpointermove = (e) => {
      if (!line) return;
      const [x, y] = at(e);
      if (Math.hypot(x - line.at(-2), y - line.at(-1)) < 9) return;
      line.push(x, y); drawLines(cv, lines);
    };
    // Sends what is new. A long line goes in pieces that share one point.
    const cut = () => { if (line && line.length > from) { queue.push([line[0], ...line.slice(from)]); from = line.length - 2; if (from < 1) from = 1; } };
    cv.onpointerup = cv.onpointercancel = () => { if (line && !(from > 1 && from === line.length - 2)) cut(); line = null; };
    const flush = async () => {
      if (line && line.length - from > 2) cut();
      if (sending || !queue.length) return;
      sending = true; const now = queue; queue = [];
      if (!(await send({ k, lines: now }))) queue = [...now, ...queue].slice(-200);
      sending = false;
    };
    const t = setInterval(flush, 500);
    el.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if ('ready' in b.dataset) { b.disabled = true; if (line) { cut(); line = null; } while (sending || queue.length) { await flush(); await new Promise((r) => setTimeout(r, 60)); } return void send({ ready: true }); }
      if (b.dataset.color) { color = +b.dataset.color; for (const o of el.querySelectorAll('[data-color]')) o.setAttribute('aria-pressed', o === b); }
      if ('clear' in b.dataset) { lines = []; queue = []; line = null; drawLines(cv, lines); send({ k, clear: true }); }
    };
    return { update: score, stop() { clearInterval(t); el.onclick = null; } };
  },
  show(s, h) {
    const T = G['ve-doan'], art = (lines, text) => `<figure><canvas class="paper" width="300" height="300" data-lines='${h.esc(JSON.stringify(lines))}'></canvas><figcaption>${text}</figcaption></figure>`;
    if (s.duel) return `<div class="gallery">${Object.entries(s.lines).map(([t, lines]) => art(lines, `${h.esc(s.words[t])}, ${h.esc(h.name(s.drawers[t]))}`)).join('')}</div>`;
    return Object.entries(s.log).map(([t, log]) => `<details${t === h.myTeam ? ' open' : ''}><summary>${h.esc(h.name(t))}: ${T.hits(log.filter((x) => x.hit).length)}</summary><p class="whonames">${log.map((x) => `<span class="${x.hit ? 'hit' : ''}">${h.esc(x.word)}</span>`).join('')}</p><div class="gallery">${log.filter((x) => x.lines).map((x) => art(x.lines, h.esc(x.word))).join('')}</div></details>`).join('');
  },
  shown: (el) => { for (const cv of el.querySelectorAll('[data-lines]')) drawLines(cv, JSON.parse(cv.dataset.lines)); },
  note: (id, s, h) => (s.answers[id]?.hits != null ? G['ve-doan'].hits(s.answers[id].hits) : s.answers[id] ? h.S.sec(s.answers[id].at) : h.S.noAnswer),
};

const phanXa = {
  html: (live, h) => (live.mine ? `<p class="big">${live.mine.early ? G['phan-xa'].early : h.S.sec(live.mine.ms)}</p>` : `<button type="button" class="pad" data-pad>${G['phan-xa'].wait}</button>`),
  key: (live) => !!live.mine,
  start({ el, live, send, h }) {
    const pad = el.querySelector('[data-pad]'); if (!pad) return;
    let green = null, sent = false;
    const t = setTimeout(() => { pad.classList.add('on'); pad.textContent = G['phan-xa'].now; requestAnimationFrame((n) => { green = n; }); }, live.data.wait);
    const tap = (e) => { e.preventDefault(); if (sent) return; sent = true; clearTimeout(t); h.sound(green === null ? 'wrong' : 'step'); const ms = e.timeStamp - green; send(green === null ? { early: true } : { ms: Math.max(0, ms) }); };
    pad.addEventListener('pointerdown', tap); pad.addEventListener('keydown', (e) => { if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) tap(e); });
    return { stop: () => clearTimeout(t) };
  },
  show: () => '',
  note: (id, s, h) => (s.answers[id] ? (s.answers[id].early ? G['phan-xa'].early : h.S.sec(s.answers[id].ms)) : h.S.noAnswer),
};

const dungGiay = {
  key: (live) => !!live.mine,
  html(live, h) {
    const T = G['dung-giay'], goal = (live.data.target / 1000).toFixed(1).replace('.', ',');
    return `<p class="ask">${T.target}</p><p class="clock">${goal}</p>${live.mine ? `<p class="big">${h.S.sec(live.mine.ms)}</p><p>${T.off(Math.abs(live.mine.ms - live.data.target))}</p>` : `<p class="big" data-run>0,0</p><button type="button" class="pad on" data-pad>${T.stop}</button>`}`;
  },
  start({ el, h, send }) {
    const pad = el.querySelector('[data-pad]'); if (!pad) return;
    const run = el.querySelector('[data-run]'), t0 = h.begun('stop'); let sent = false;
    const t = setInterval(() => { const s = (performance.now() - t0) / 1000; run.textContent = s < 2 ? s.toFixed(1).replace('.', ',') : '?'; }, 50);
    const tap = (e) => { e.preventDefault(); if (sent) return; sent = true; h.sound('step'); send({ ms: Math.min(16000, e.timeStamp - t0) }); };
    pad.addEventListener('pointerdown', tap); pad.addEventListener('keydown', (e) => { if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) tap(e); });
    return { stop: () => clearInterval(t) };
  },
  show: (s) => `<p class="ask">${G['dung-giay'].target}</p><p class="big">${(s.target / 1000).toFixed(1).replace('.', ',')}</p>`,
  note: (id, s, h) => (s.answers[id] ? `${h.S.sec(s.answers[id].ms)}, ${G['dung-giay'].off(Math.abs(s.answers[id].ms - s.target))}` : h.S.noAnswer),
};

const soDocNhat = {
  key: (live) => !!live.mine,
  html: (live, h) => (live.mine ? `<p class="big">${G['so-doc-nhat'].yours(live.mine.pick)}</p>` : `<p class="ask">${G['so-doc-nhat'].pick}</p>${live.data.duel ? `<p>${G['so-doc-nhat'].duel}</p>` : ''}<div class="numbers">${Array.from({ length: live.data.top }, (_, i) => h.btn('send', i + 1, 'num', { value: i + 1 })).join('')}</div>`),
  show: () => '',
  note: (id, s, h) => (s.answers[id] ? G['so-doc-nhat'].chose(s.answers[id].pick) : h.S.noAnswer),
};

let speaking = false, spoken = '';
const maSoi = {
  poll: 1000,
  key: ({ data: d }, me) => [d.stage, d.night, d.alive.length, d.mine, JSON.stringify(d.packPicks ?? 0), Object.keys(d.seen ?? {}).length, d.alive.includes(me), speaking].join(),
  html({ data: d }, h) {
    const T = G['ma-soi'], me = h.view.me, alive = d.alive.includes(me), n = (id) => h.esc(h.name(id)), stage = d.stage + d.night;
    const tap = (label, cls, value) => h.btn('send', label, cls, { value: { stage, ...value } });
    const names = (ids, cls = '') => `<div class="names">${ids.map((id) => h.btn('send', `${h.face(id)}<span>${n(id)}</span>`, 'person ' + cls, { value: { stage, who: id } }, `aria-pressed="${d.mine === id}"`)).join('')}</div>`;
    const others = d.alive.filter((id) => id !== me), clock = '<p class="clock" data-clock></p>';
    const seen = Object.entries(d.seen ?? {}).map(([id, w]) => `<li>${T.seen(n(id), w)}</li>`).join('');
    const foot = `<details class="peek"><summary>${T.peek}</summary><p><b>${T.role[d.role]}</b>. ${T.job[d.role]}</p>${d.pack ? `<p>${T.pack(d.pack.map(n).join(', '))}</p>` : ''}${seen ? `<ul>${seen}</ul>` : ''}</details>${h.view.hostId === me ? `<button type="button" class="link" data-speak aria-pressed="${speaking}">${T.speak}</button>` : ''}`;
    const dead = alive ? '' : `<p class="big">${T.dead}</p>`;
    const list = (ids) => ids.map((id) => `<div class="fell">${h.face(id)}<p>${T.died(n(id), T.role[d.out[id]])}</p></div>`).join('');

    if (d.stage === 'role') return `<p class="ask">${T.yourRole}</p><h1 class="role is-${d.role}">${T.role[d.role]}</h1><p>${T.job[d.role]}</p>${d.pack?.length > 1 ? `<p>${T.pack(d.pack.map(n).join(', '))}</p>` : ''}
      ${d.mine ? `<p class="big">${h.S.waitOthers}</p>` : tap(T.ok, 'go wide', {})}<p class="hint">${T.inPlay}: ${Object.entries(d.roles.reduce((o, r) => ({ ...o, [r]: (o[r] ?? 0) + 1 }), {})).map(([r, c]) => `${c} ${T.role[r].toLowerCase()}`).join(', ')}</p>`;
    if (d.stage === 'night') {
      if (!alive) return `<h2>${T.night(d.night)}</h2>${dead}<p>${T.sleep}</p>`;
      const targets = d.role === 'wolf' ? d.alive.filter((id) => !d.pack.includes(id)) : d.role === 'guard' ? d.alive.filter((id) => id !== d.lastGuarded) : others;
      const locked = d.role === 'seer' && d.mine;
      return `<h2>${T.night(d.night)}</h2>${clock}<p class="ask">${T.ask[d.role]}</p>${locked ? `<p class="big">${T.seen(n(d.mine), d.seen[d.mine])}</p>` : names(targets)}
        ${d.packPicks && d.pack.length > 1 ? `<p>${T.agree}</p><p>${Object.entries(d.packPicks).filter(([, b]) => b).map(([a, b]) => T.wolfPick(n(a), n(b))).join('. ')}</p>` : ''}${['villager', 'witch'].includes(d.role) ? `<p class="hint">${T.justGuess}</p>` : ''}${foot}`;
    }
    if (d.stage === 'witch') {
      if (d.role !== 'witch' || !alive) return `<h2>${T.night(d.night)}</h2>${clock}${dead}<p class="big">${T.sleep}</p>`;
      if (d.mine) return `<h2>${T.witchTurn}</h2>${clock}<p>${T.used}</p>`;
      return `<h2>${T.witchTurn}</h2>${clock}${d.heal ? `<p>${d.victim ? T.bitten(n(d.victim)) : T.noBite}</p>${d.victim ? tap(T.heal, 'yes wide', { heal: true }) : ''}` : ''}${d.poison ? `<p class="ask">${T.poison}</p>${names(others)}` : ''}${tap(T.pass, 'plain wide', {})}`;
    }
    if (d.stage === 'dawn') return `<h2>${T.dawn}</h2>${d.died.length ? list(d.died) : `<p class="big">${T.nobody}</p>`}${dead}`;
    if (d.stage === 'day') return `<h2>${T.day}</h2>${clock}<div class="crowd">${d.alive.map((id) => `<li>${h.face(id)}<span>${n(id)}</span></li>`).join('')}</div>${dead || (d.mine ? `<p class="big">${h.S.waitOthers}</p>` : `<p>${T.dayHint}</p>${tap(T.ready, 'go wide', {})}`)}<p data-tapped></p>${foot}`;
    if (d.stage === 'vote') return `<h2>${T.vote}</h2>${clock}${dead || `${names(others)}${h.btn('send', T.skip, 'plain wide', { value: { stage, who: 'none' } }, `aria-pressed="${d.mine === 'none'}"`)}`}<p data-tapped></p>${foot}`;
    return `${d.hanged ? `<div class="fell">${h.face(d.hanged)}<h2>${T.hanged(n(d.hanged), T.role[d.out[d.hanged]])}</h2></div>` : `<h2>${T.noHang}</h2>`}<ul>${Object.entries(d.tally).map(([a, b]) => `<li>${T.voteLine(n(a), b === 'none' ? T.none : n(b))}</li>`).join('')}</ul>${dead}`;
  },
  start({ el, live, h, redraw }) {
    el.classList.toggle('dark', ['night', 'witch'].includes(live.data.stage));
    const T = G['ma-soi'], d = live.data, end = performance.now() + d.turnEndsIn;
    const show = () => { const c = el.querySelector('[data-clock]'); if (c) c.textContent = Math.max(0, Math.ceil((end - performance.now()) / 1000)); };
    show();
    const t = setInterval(show, 250);
    const read = () => {
      if (!speaking || !self.speechSynthesis || spoken === d.stage + d.night) return;
      spoken = d.stage + d.night;
      const dead = (d.died ?? []).map((id) => T.died(h.name(id), T.role[d.out[id]])).join(' ');
      const text = d.stage === 'dawn' ? `${T.dawn}. ${dead || T.nobody}` : d.stage === 'day' ? T.day : d.stage === 'verdict' ? (d.hanged ? T.hanged(h.name(d.hanged), T.role[d.out[d.hanged]]) : T.noHang) : T.say[d.stage];
      const u = new SpeechSynthesisUtterance(text); u.lang = 'vi-VN'; speechSynthesis.speak(u);
    };
    if (h.view.hostId === h.view.me) read();
    const b = el.querySelector('[data-speak]');
    if (b) b.onclick = () => { speaking = !speaking; spoken = ''; read(); redraw(); };
    return {
      update(l) { const p = el.querySelector('[data-tapped]'); if (p) p.textContent = (l.data.stage === 'vote' ? T.voted : T.readyN)(l.data.tapped, l.data.alive.length); },
      stop: () => clearInterval(t),
    };
  },
  show: (s) => `<p class="big">${G['ma-soi'].wins[s.winner] ?? ''}</p>`,
  note: (id, s) => G['ma-soi'].role[s.roles[id]],
};

const khoaiNong = {
  poll: 500, quiet: true,
  key: ({ data: d }) => d.k,
  html({ data: d }, h) {
    const T = G['khoai-nong'], me = h.view.me, n = (id) => h.esc(h.name(id));
    const topic = `<p class="topic"><small>${T.topic}</small><b>${h.esc(d.topic)}</b></p>`;
    const back = d.mayReturn ? h.btn('send', T.back(n(d.prev)), 'link', { value: { k: d.k, back: true } }) : '';
    if (d.holder === me) return `${topic}<h2>${T.yours}</h2>${back}<button type="button" class="go spud" data-pass disabled>${gameIcon('khoai-nong')}<small>${T.say}</small>${T.pass}</button>`;
    return `${topic}<div class="carry">${h.face(d.holder)}<i aria-hidden="true">${gameIcon('khoai-nong')}</i></div><h2>${T.holds(n(d.holder))}</h2><p class="${d.next === me ? 'big' : ''}">${d.next === me ? T.youNext : T.next(n(d.next))}</p>${back}`;
  },
  start({ el, live, send, h }) {
    // The next person's button wakes up a moment later, so that one tap too many does not pass it on again.
    const b = el.querySelector('[data-pass]'), ready = setTimeout(() => { if (b) b.disabled = false; }, 500);
    if (b) b.onclick = async () => { b.disabled = true; if (!(await send({ k: live.data.k }))) b.disabled = false; };
    // An even tick from the host's phone. It must not speed up: nobody may hear how long is left.
    const host = h.view.hostId === h.view.me, tick = host && setInterval(() => h.sound('tick'), 600);
    return { stop() { clearTimeout(ready); clearInterval(tick); } };
  },
  show: (s, h) => `<p class="big">${G['khoai-nong'].boom(h.esc(h.name(s.lost)))}</p><p>${G['khoai-nong'].topic}: <b>${h.esc(s.topic)}</b></p>`,
  note: (id, s) => `${id === s.lost ? `${G['khoai-nong'].lost}, ` : ''}${G['khoai-nong'].words(s.answers[id]?.words ?? 0)}`,
};

export const SCREENS = {
  'nhin-hinh': nhinHinh, 'doan-chu': doanChu, 'that-bia': thatBia, 'co-bay': coBay, 'ma-soi': maSoi, 've-doan': veDoan,
  'phan-xa': phanXa, 'dung-giay': dungGiay, 'so-doc-nhat': soDocNhat, ...MORE, ...CARDS,
  'toi-la-ai': toiLaAi, 'khoai-nong': khoaiNong,
};
