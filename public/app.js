// The phone's side: home, finder, lobby, rounds, ranking. Each game's own screen is in screens.js.
import { S, G } from './strings.vi.js';
import { CATALOG } from './catalog.js';
import { SCREENS } from './screens.js';
import { critter, flag, tintOf, TEAM_TINT, COUNT } from './critters.js';
import { gameIcon, colorOf, icon } from './icons.js';
import { qr } from './qr.js';
import { play as playSound, wake as wakeSound, cues, ticks } from './sound.js';
import confetti from './vendor/confetti.js';

const SPIN_MS = 4500; // as in lib/room.js
const LUCKY_MS = 6000; // one phone after another lights up, slower and slower
const TIMES = [15, 30, 60, 90, 0];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let mounts = 0;

export function mount(root, { api, storage, link = () => null, code: startCode = '', onNews, onView, audible = () => true }) {
  const uid = 'm' + ++mounts;
  const seatOf = () => storage.get('seat') ?? null; // { code, token }
  const ui = {
    screen: 'home', view: null, version: null, msg: '', offline: false, sure: null,
    find: { people: 4, type: '', goal: 'rounds', target: { rounds: 5, points: 10 }, time: 0 }, touched: false,
    game: null, tab: 'room', rest: '', wheel: null, wheelSeen: 0, lucky: null, luckySeen: 0, askSeen: 0, option: {}, who: 'last', prefill: startCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4),
  };
  // A scanned code for another room wins over the seat this phone had before.
  if (ui.prefill.length === 4 && seatOf() && seatOf().code !== ui.prefill) storage.set('seat', null);
  let timer = null, play = null, drawn = '', spot = '', stopped = false, asking = false, sureTimer = null, wake = null;

  root.classList.add('hub');
  root.innerHTML = '<div class="over lucky" hidden><div role="status"></div></div><div class="over" hidden><div class="menu" role="dialog" aria-modal="true" aria-label="' + S.menu + '"></div></div><main></main><p class="toast" role="status" hidden></p>';
  const [luck, over, main, toast] = root.children, menu = over.firstChild;

  const sound = (name, how) => { if (!storage.get('mute') && audible()) playSound(name, how); };

  // --- helpers for markup ---
  const values = new Map(); let nextValue = 0;
  const forgetButtons = (area) => area.querySelectorAll('[data-v]').forEach((b) => values.delete(b.dataset.v));
  const h = {
    S, esc, id: (n) => `${uid}-${n}`,
    btn(act, label, cls = '', data = {}, extra = '') {
      const key = String(nextValue++); values.set(key, data);
      return `<button type="button" class="${cls}" data-act="${act}" data-v="${key}" ${extra}>${label}</button>`;
    },
    // A team of one goes by its member's name. Players the app adds itself are b1, b2, ...
    name: (id) => { const one = alone(id); return one ? h.name(one) : S.team[id] ?? S.bot[id] ?? ui.view?.players.find((p) => p.id === id)?.name ?? ''; },
    face: (id) => face(id), sound,
    // When this phone first showed this round, so that loading the page again does not restart its clock.
    begun(what) {
      const v = ui.view, key = [v.code, v.step, v.current.live.n, what].join('.'), old = storage.get('begun');
      if (old?.key !== key) storage.set('begun', { key, at: Date.now() });
      return performance.now() - Math.max(0, old?.key === key ? Date.now() - old.at : 0);
    },
    get view() { return ui.view; },
    get myTeam() { return ui.view?.current?.last?.teams && Object.keys(ui.view.current.last.teams).find((t) => ui.view.current.last.teams[t].includes(ui.view.me)); },
  };
  // Everyone keeps the costume they got when they joined.
  const alone = (id) => { const c = ui.view?.current, t = (c?.live ?? c?.last)?.teams?.[id]; return t?.length === 1 ? t[0] : null; };
  const looks = (id) => id in S.bot ? COUNT - id.slice(1) : Math.max(0, ui.view?.players.findIndex((p) => p.id === id) ?? 0) % COUNT;
  const tint = (id) => (alone(id) ? tintOf(looks(alone(id))) : TEAM_TINT[id] ?? tintOf(looks(id)));
  const face = (id) => (alone(id) ? critter(looks(alone(id))) : id in TEAM_TINT ? flag(id) : critter(looks(id)));
  const isHost = () => ui.view?.hostId === ui.view?.me;
  const here = () => ui.view.players.filter((p) => !p.left);
  const tags = (p) => [p.id === ui.view.me && S.you, p.id === ui.view.hostId && S.host, p.out && S.out, p.away && S.away].filter(Boolean).join(', ');
  const err = (e) => S.errors[e?.code] ?? S.errors.other;
  const msg = () => `<p class="msg" data-msg role="status">${esc(ui.msg)}</p>`;
  const sure = (act, label, data) => h.btn(act, ui.sure === act + (data?.id ?? '') ? S.confirm : label, 'plain', { ...data, sure: act + (data?.id ?? '') });
  const stepper = (label, key, value, min, max, show = value) => `<div class="field"><span>${label}</span><div class="stepper" role="group" aria-label="${label}">${h.btn('step', '−', '', { key, by: -1, min, max }, `aria-label="${S.less}"${value <= min ? ' disabled' : ''}`)}<output>${show}</output>${h.btn('step', '+', '', { key, by: 1, min, max }, `aria-label="${S.more}"${value >= max ? ' disabled' : ''}`)}</div></div>`;
  const choice = (label, key, now, list) => `<div class="field wide"><span>${label}</span><div class="choice" role="group" aria-label="${label}">${list.map(([v, text]) => h.btn('choose', text, '', { key, v }, `aria-pressed="${v === now}"`)).join('')}</div></div>`;

  // A native list: on a phone it opens as the system's own picker and takes one line here.
  const picker = (label, key, now, list) => `<label class="line"><span>${label}</span><select id="${h.id(key)}" data-pick="${key}">${list.map(([v, text]) => `<option value="${v}"${v === now ? ' selected' : ''}>${text}</option>`).join('')}</select></label>`;
  const tabs = (act, now, list, cls = 'tabs') => `<div class="${cls}" role="group">${list.map(([v, text]) => h.btn(act, text, '', { v }, `data-tab="${v}" aria-pressed="${v === now}"`)).join('')}</div>`;
  // The two halves of the home page and of the lobby, within reach of a thumb.
  const foot = () => `<nav class="foot">${[['room', ui.view ? 'people' : 'home', S.tabs[ui.view ? 'room' : 'home']], ['games', 'play', S.tabs.games]].map(([v, pic, text]) => h.btn('tab', `${icon(pic)}<span>${text}</span>`, '', { v }, `data-tab="${v}"${v === ui.tab ? ' aria-current="page"' : ''}`)).join('')}</nav>`;
  function ranking(rows, { note, teams } = {}) {
    const n = Math.max(1, ...rows.map((r) => r.points));
    return `<ol class="rank">${rows.map((r) => `<li class="${(alone(r.id) ?? r.id) === ui.view.me ? 'me' : ''}"><b>${r.rank}</b>${face(r.id)}<div><strong>${esc(h.name(r.id))}</strong>${teams?.[r.id]?.length > 1 ? `<small>${teams[r.id].map((id) => esc(h.name(id))).join(', ')}</small>` : ''}<i style="width:${(r.points / n) * 100}%;background:${tint(r.id)}"></i></div><em>${S.points(r.points)}</em></li>`).join('')}</ol>`;
  }
  // Card games: who won or lost how much in every hand, the newest one first.
  function sheet(c) {
    const n = c.sheet.length, hands = [...c.sheet.keys()].reverse(), cell = (v) => (v == null ? '<td></td>' : `<td class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v ? S.plus(v) : 0}</td>`);
    return `<div class="sheetbox"><table><thead><tr><th scope="col">${S.sheet}</th><th scope="col">${S.total}</th>${hands.map((i) => `<th scope="col">${S.handN(i + 1)}</th>`).join('')}</tr></thead>
      <tbody>${c.standings.map((r) => `<tr class="${r.id === ui.view.me ? 'me' : ''}"><th scope="row"><div><b>${n ? r.rank : ''}</b>${face(r.id)}<span>${esc(h.name(r.id))}</span></div></th>${cell(r.points).replace('class="', 'class="sum ')}${hands.map((i) => cell(c.sheet[i][r.id])).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function podium(rows) {
    const top = rows.filter((r) => r.rank <= 3).slice(0, 3);
    const seats = [top[1], top[0], top[2]].filter(Boolean);
    return `<div class="podium">${seats.map((r) => `<div class="r${r.rank}">${face(r.id)}<strong>${esc(h.name(r.id))}</strong><b>${r.rank}</b></div>`).join('')}</div>`;
  }

  // --- screens ---
  // The river behind the title and the lobby.
  const river = `<svg class="river" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="322" cy="70" r="46" fill="#fff3b8"/><circle cx="322" cy="70" r="33" fill="#ffd23f"/>
    <g fill="#fff"><path d="M-6 42a15 15 0 0 1 21-14 21 21 0 0 1 39 5 13 13 0 0 1 5 25H4a14 14 0 0 1-10-16z"/><path d="M232 46a10 10 0 0 1 14-9 14 14 0 0 1 26 3 9 9 0 0 1 3 17h-36a10 10 0 0 1-7-11z" opacity=".8"/></g>
    <g transform="translate(0 34)"><path d="M-60 210q50-62 110-36 44-56 108-14 56-40 104 4 50-44 112-8 40-14 86 26v60H-60z" fill="#5fc48f"/>
    <path d="M-60 222q70-36 130-12 70-34 140 0 70-30 130 0 60-24 120 10v80H-60z" fill="#2f9f74"/>
    <g fill="#1f7f5e"><path d="m26 156 20 44H6zM26 176l24 40H2zM352 150l21 46h-42zM352 172l26 44h-52zM386 168l17 38h-34z"/></g></g></svg>`;
  const wave = '<svg class="wave" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10q25-14 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0v14H0z"/></svg>';
  const scene = () => `<div class="scene" aria-hidden="true"><div class="crew">${[7, 3, 8, 5, 1].map(critter).join('')}</div><div class="log"></div>${wave}</div>`;
  const logo = () => `<h1 class="logo">${icon('crown')}${S.app.split(' ').map((w) => `<span>${w}</span>`).join(' ')}</h1>`;
  const nameField = () => `<label><span>${S.yourName}</span><input id="${h.id('name')}" name="name" maxlength="16" autocomplete="nickname" value="${esc(storage.get('name') ?? '')}"></label>`;

  const homeView = () => (ui.tab === 'games' ? finder() : `<header class="hero">${river}${logo()}<p>${S.tagline}</p>${scene()}</header>
    <section class="join"><div class="sheetcard">${nameField()}${msg()}
      ${ui.prefill ? '' : h.btn('create', S.create, 'go wide')}
      <form data-form="join" class="row"><input id="${h.id('code')}" name="code" value="${esc(ui.prefill)}" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${S.code}" placeholder="${S.code}"><button class="${ui.prefill ? 'go' : 'dark'}">${S.join}</button></form>
      ${ui.prefill ? h.btn('create', S.create, 'link wide') : ''}</div></section>`) + foot();

  function finder() {
    const f = ui.find;
    if (ui.view && !ui.touched) f.people = Math.min(12, Math.max(2, here().length));
    const list = fits();
    const goalText = f.goal === 'points' ? S.ptsN(f.target.points) : S.roundsN(f.target.rounds);
    return `<section class="find">
      <div class="spinrow"><h2>${S.found(list.length)}</h2>${list.length > 1 && (!ui.view || isHost()) ? h.btn('spin', `${wheelIcon}<span>${S.spin}</span>`, 'go spin') : ''}</div>
      <div class="tabs" role="group" aria-label="${S.type}">${[['', S.any], ...Object.entries(S.types)].map(([v, text]) => h.btn('choose', text, '', { key: 'type', v }, `aria-pressed="${v === f.type}"`)).join('')}</div>
      <details class="more"><summary>${S.moreOptions}<small>${S.peopleN(f.people)}, ${goalText}${f.time ? `, ${S.secs(f.time)}` : ''}</small></summary>
      ${stepper(S.people, 'people', f.people, 2, 12)}
      ${picker(S.time, 'time', f.time, TIMES.map((t) => [t, t ? S.secs(t) : S.anyTime]))}
      ${targets()}</details>
      ${list.length ? '' : `<p role="status">${S.none}</p>`}
      <ul class="games">${list.map((g) => `<li>${h.btn('open', `${gameIcon(g.id)}<strong>${G[g.id].name}</strong>`, 'game', { id: g.id }, `style="--g:${colorOf(g.id)}"`)}</li>`).join('')}</ul></section>`;
  }
  function targets(g) {
    const f = ui.find;
    if (g?.card) return stepper(S.hands, 'target', f.target.rounds, 1, 30, S.roundsN(f.target.rounds));
    return `${picker(S.goal, 'goal', f.goal, Object.entries(S.goals))}${stepper(S.target[f.goal], 'target', f.target[f.goal], 1, f.goal === 'points' ? 50 : 20, f.goal === 'points' ? S.ptsN(f.target.points) : S.roundsN(f.target.rounds))}`;
  }

  const calm = (id) => !!CATALOG.find((g) => g.id === id)?.calm;
  const fits = () => { const f = ui.find; return CATALOG.filter((g) => f.people >= g.min && f.people <= g.max && (!f.type || g.type === f.type) && (!f.time || g.time <= f.time)); };
  const wheelIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fff"/>${['#d8392c', '#0c68ab', '#0f7d4f', '#8a3ab0'].map((c, i) => `<path d="M12 12V3a9 9 0 0 1 9 9z" fill="${c}" transform="rotate(${i * 90} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="2.500" fill="#fff"/></svg>`;
  function wheelView() {
    const { ids, pick } = ui.wheel, n = ids.length, part = 360 / n, at = (deg, r) => `${(100 + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(100 - r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
    const slices = ids.map((id, i) => `<g transform="rotate(${i * part} 100 100)">${n === 1 ? '<circle cx="100" cy="100" r="96" class="w0"/>' : `<path d="M100 100L${at(-part / 2, 96)}A96 96 0 0 1 ${at(part / 2, 96)}z" class="w${n % 4 === 1 && i === n - 1 ? 2 : i % 4}"/>`}<text x="100" y="0" transform="rotate(90 100 100) translate(-88 103.500)">${G[id].name}</text></g>`).join('');
    const game = G[ids[pick]], can = !ui.view || isHost();
    return `${ui.view ? roomBar() : `<header class="bar"><b>${S.app}</b></header>`}<section class="stage wheel"><h2 data-head>${S.spinning}</h2><div class="dial"><svg viewBox="0 0 200 200" role="img" aria-label="${S.wheel}"><g data-disc>${slices}</g><circle cx="100" cy="100" r="11" fill="#fff" stroke="var(--ink)" stroke-width="4"/></svg><i aria-hidden="true"></i></div>
      <div data-result hidden role="status">${gameIcon(ids[pick])}<h1>${game.name}</h1><p>${game.line}</p>${can ? `${h.btn('open', S.playThis, 'go wide', { id: ids[pick] })}<p class="pair">${h.btn('spin', S.spinAgain, 'plain')}${h.btn('closeWheel', S.pickMyself, 'plain')}</p>` : `<p>${S.waitHost}</p>${h.btn('closeWheel', S.close, 'plain')}`}</div></section>`;
  }
  function turnWheel() {
    const { ids, pick, start } = ui.wheel, disc = main.querySelector('[data-disc]'), gone = performance.now() - start;
    const end = 360 * 6 - (pick * 360) / ids.length, quiet = still(), loud = !ui.view || isHost();
    disc.style.transform = `rotate(${end}deg)`;
    const finish = () => { if (loud) sound('jackpot'); main.querySelector('[data-head]').textContent = S.landed; main.querySelector('[data-result]').hidden = false; };
    if (gone >= SPIN_MS || quiet) { finish(); return {}; }
    const a = disc.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${end}deg)` }], { duration: SPIN_MS, easing: 'cubic-bezier(.12,.7,.1,1)' });
    a.currentTime = gone;
    // A click for every slice that passes the pointer.
    let slice = 0;
    const turn = setInterval(() => { const m = new DOMMatrix(getComputedStyle(disc).transform), k = Math.round((Math.atan2(m.b, m.a) * ids.length) / (2 * Math.PI)); if (k !== slice) { slice = k; if (loud) sound('spin'); } }, 50);
    const t = setTimeout(() => { clearInterval(turn); finish(); }, SPIN_MS - gone);
    return { stop() { clearTimeout(t); clearInterval(turn); } };
  }
  // The draw of one phone: the light jumps from phone to phone and stays on one. The screen lies over everything.
  function closeLucky() { clearInterval(ui.lucky?.timer); ui.lucky = null; forgetButtons(luck); luck.hidden = true; luck.firstChild.innerHTML = ''; }
  function drawLucky({ ids, pick, n, ago }) {
    closeLucky(); ui.luckySeen = n; ui.menu = false;
    const start = performance.now() - ago, box = luck.firstChild, steps = Math.max(1, Math.round(12 / ids.length)) * ids.length + pick, me = ui.view.me, name = h.name(ids[pick]);
    const show = (on, big, more = '') => { forgetButtons(luck); box.className = on ? 'lit' : ''; box.innerHTML = `${on ? face(me) : `<div class="crew">${ids.map((id) => `<span data-id="${id}">${face(id)}</span>`).join('')}</div>`}<h1>${big}</h1>${more}`; };
    let last = -2;
    luck.hidden = false;
    const tick = () => {
      const t = (performance.now() - start) / LUCKY_MS, k = t < 0 ? -1 : t >= 1 ? steps : still() ? -1 : Math.floor(steps * t ** (1 / 1.5));
      if (k === last) return; const first = last === -2; last = k;
      if (k === steps && t >= 1) {
        clearInterval(ui.lucky.timer);
        const mine = ids[pick] === me, close = `<p class="pair">${isHost() ? h.btn('draw', S.spinAgain, 'plain') : ''}${h.btn('closeLucky', S.close, 'go')}</p>`;
        if (mine) { show(true, S.luckyYou, close); if (!first) { sound('jackpot'); navigator.vibrate?.([200, 80, 200, 80, 400]); } } else show(false, esc(S.luckyIs(name)), close);
        box.classList.toggle('won', mine);
        box.querySelector(`[data-id="${ids[pick]}"]`)?.classList.add('on');
        return;
      }
      if (k < 0) { show(false, S.luckyReady); return; }
      const on = ids[k % ids.length];
      if (on === me) { show(true, S.luckyMaybe); sound('tick', { pitch: 2 ** (Math.min(k, 18) / 18) }); }
      else { if (box.className === 'lit' || first) show(false, S.spinning); box.querySelector('h1').textContent = S.spinning; box.querySelectorAll('[data-id]').forEach((el) => el.classList.toggle('on', el.dataset.id === on)); }
    };
    ui.lucky = { timer: setInterval(tick, 30) };
    if (ago < 0 && isHost()) sound('riser');
    tick();
  }
  function spinHere(ids, pick, n, ago = 0) { ui.wheel = { ids, pick, n, start: performance.now() - ago }; ui.wheelSeen = n; ui.game = null; }

  function teamsPanel() {
    if (here().length < 4) return `<p class="hint">${S.oneEach}</p>`;
    const v = ui.view, ids = ['t0', 't1', 't2'].slice(0, v.teamCount), none = here().filter((p) => !ids.includes(v.teams[p.id]));
    const person = (p) => (isHost() || p.id === v.me ? h.btn('do', `${face(p.id)}${esc(p.name)}`, 'person', { type: 'moveTeam', id: p.id }) : `<span class="person">${face(p.id)}${esc(p.name)}</span>`);
    return `<h3>${S.teamsTitle}</h3>${isHost() ? h.btn('do', S.askTeams, 'yes wide', { type: 'askTeams' }) : ''}${isHost() ? `<div class="choice">${[2, 3].map((n) => h.btn('do', S.teamsN(n), '', { type: 'splitTeams', count: n }, `aria-pressed="${n === v.teamCount}"${here().length < n * 2 ? ' disabled' : ''}`)).join('')}${h.btn('do', S.shuffle, '', { type: 'splitTeams', count: v.teamCount })}</div>` : ''}
      <div class="teams">${ids.map((t) => `<div class="team ${t}"><h4>${S.team[t]}</h4>${v.teams[v.me] === t ? '' : h.btn('do', S.joinTeam, 'joinit', { type: 'pickTeam', team: t }, `aria-label="${S.joinTeam} ${S.team[t]}"`)}${here().filter((p) => v.teams[p.id] === t).map(person).join('')}</div>`).join('')}</div>
      ${none.length ? `<p>${S.noTeam}: ${none.map((p) => esc(p.name)).join(', ')}</p>` : ''}<p class="hint">${isHost() ? S.moveHint : S.pickHint}</p>`;
  }

  function gameView() {
    const g = CATALOG.find((x) => x.id === ui.game), t = G[g.id], f = ui.find, n = ui.view ? here().length : 0;
    return `<header class="bar">${h.btn('back', S.back, 'plain')}${ui.view ? `<b>${S.room} ${ui.view.code}</b>` : ''}</header>
      <section class="cover">${gameIcon(g.id)}<div><h1>${t.name}</h1><p>${t.line}</p></div><p class="chips"><b>${S.types[g.type]}</b><b>${icon('time')}${S.secs(g.time)}</b><b>${icon('people')}${S.range(g.min, g.max)}</b></p></section>
      <section class="panel detail">${ui.view && g.type === 'team' ? teamsPanel() : ''}
      ${ui.view && isHost() ? `${g.options ? picker(t.option, 'option', ui.option[g.id] ?? g.options[0], g.options.map((o) => [o, t.options[o]])) : ''}${g.calm ? '' : targets(g)}
        ${g.calm ? '' : picker(S.penalty, 'who', ui.who, Object.entries(S.who))}
        ${g.calm || ui.who === 'none' ? '' : `<label class="line"><span>${S.penaltyWhat}</span><input id="${h.id('penalty')}" name="penalty" maxlength="60" placeholder="${S.penaltyHint}" value="${esc(storage.get('penalty') ?? '')}"></label>`}` : ''}
      <details class="more"${ui.view && isHost() ? '' : ' open'}><summary>${S.rules}</summary><ul class="rules">${t.rules.map((x) => `<li>${x}</li>`).join('')}</ul></details>
      ${ui.view && !isHost() ? `<p class="hint">${S.onlyHost}</p>` : ui.view ? `<div class="dock">${msg()}${n < g.min || n > g.max ? `<p>${S.roomHas(n)} ${S.errors.need_players}</p>` : ''}${h.btn('start', S.start, 'go wide', { id: g.id }, n < g.min || n > g.max ? 'disabled' : '')}</div>`
        : `${nameField()}<div class="dock">${msg()}${h.btn('create', S.createAndPlay, 'go wide')}</div>`}</section>`;
  }

  const meOut = () => !!ui.view.players.find((p) => p.id === ui.view.me)?.out;
  const roomBar = () => `<header class="bar">${ui.view.current ? h.btn('exit', S.exit, 'plain out') : ''}${!ui.view.current && ui.tab === 'games' ? `<b class="code">${ui.view.code}</b>` : ''}${ui.view.current ? `<span>${G[ui.view.current.gameId].name}</span>` : `<span>${S.app}</span>`}${h.btn('menu', S.menu, 'plain')}</header>${ui.offline ? `<p class="offline">${S.offline}</p>` : ''}`;

  function lobbyView() {
    const v = ui.view;
    if (ui.tab === 'games') return roomBar() + finder() + foot();
    return `${roomBar()}<section class="lobby">${river}<p>${S.code}</p><p class="roomcode" aria-label="${[...v.code].join(' ')}">${[...v.code].map((c) => `<span aria-hidden="true">${c}</span>`).join('')}</p><p class="row center">${h.btn('qr', S.qr, 'dark')}${link(v.code) ? h.btn('invite', S.invite, 'plain') : h.btn('copy', S.copyCode, 'plain')}</p>
      <h2>${S.inRoom(here().length)}</h2>${here().length > 1 ? `<p class="row center small">${isHost() ? h.btn('draw', S.draw, 'plain') : ''}${here().length > 3 ? h.btn('teams', S.pickTeam, 'plain') : ''}</p>` : ''}<ul class="crowd">${here().map((p) => `<li${p.away ? ' class="away"' : ''}>${face(p.id)}<span>${esc(p.name)}</span><small>${tags(p)}</small></li>`).join('')}</ul>${isHost() ? h.btn('tab', S.pickGame, 'go wide', { v: 'games' }) : `<p class="wait">${S.waitHost}</p>`}
      ${v.night.rounds ? `<details class="more"><summary>${S.night}</summary>${ranking(v.night.standings)}<h3>${S.played}</h3><ul class="played">${v.history.map((x) => `<li><strong>${G[x.gameId].name}</strong> ${esc(x.winners.length ? S.wins(x.winners.map(h.name).join(', '), x.rounds) : S.roundsN(x.rounds))}</li>`).join('')}</ul></details>` : ''}</section>
      ${foot()}`;
  }

  const medal = (n) => (n <= 3 ? icon(['gold', 'silver', 'bronze'][n - 1]) : '');
  function restView() {
    const v = ui.view, c = v.current, { last } = c, scr = SCREENS[c.gameId];
    if (calm(c.gameId)) return `${roomBar()}<section class="panel">${scr.show(last.shown, h)}</section>
      <div class="dock">${msg()}${isHost() ? `<p class="pair">${h.btn('do', S.finish, 'plain', { type: 'endGame' })}${h.btn('do', S.nextLap, 'go', { type: 'nextRound' })}</p>` : `${meOut() ? h.btn('do', S.sitIn, 'go wide', { type: 'sitIn' }) : `<p class="hint">${S.waitNext}</p>`}`}</div>`;
    const mine = last.rows.find((r) => r.id === (last.teams ? h.myTeam : v.me)), hit = last.rows.filter((r) => r.penalty);
    const over = c.goal === 'points' ? c.standings[0].points >= c.target : c.played >= c.target;
    const same = last.rows.every((r) => r.place === 1), place = mine && S.place(mine.place, mine.last);
    const won = mine?.place === 1 && !same;
    const first = c.standings.filter((r) => r.rank === 1);
    const champion = first.length === c.standings.length ? S.noChampion : S.champion(first.map((r) => h.name(r.id)).join(', '));
    const tab = ui.rest || 'round'; // the answers first, also after the last round
    const round = () => `<section class="panel">${scr.show(last.shown, h)}<ol class="round">${last.rows.map((r) => `<li class="${r.penalty ? 'hit' : ''}"><b>${same || r.last ? '' : medal(r.place)}<span>${S.place(r.place, r.last)}</span></b>${face(r.id)}<div><strong>${esc(h.name(r.id))}</strong><small>${esc(scr.note(r.id, last.shown, h))}</small></div><em>${S.plus(r.points)}</em></li>`).join('')}</ol>
      ${hit.length && c.who !== 'none' ? `<p class="fineall"><b>${esc(c.penalty || S.penaltyDefault)}</b>: ${esc(hit.map((r) => h.name(r.id)).join(', '))}</p>` : ''}</section>`;
    const board = () => c.sheet ? `<section class="stand">${over ? `<h2>${esc(champion)}</h2>` : ''}${sheet(c)}<p class="hint">${S.goalRounds(c.played, c.target)}. ${S.sheetHow}</p></section>` : `<section class="stand">${over ? `<h2>${esc(champion)}</h2>` : ''}${podium(c.standings)}${ranking(c.standings, { teams: last.teams })}<p class="hint">${c.goal === 'points' ? S.goalPoints(c.target) : S.goalRounds(c.played, c.target)}. ${S.how}</p></section>`;
    return `${roomBar()}<section class="verdict ${won ? 'win' : mine?.penalty && !same ? 'lose' : ''}">${mine ? `<div class="star">${face(mine.id)}</div>` : ''}<div><p>${S.result(c.played)}${over ? `. ${esc(champion)}` : ''}</p><h1>${!mine ? S.satOut : same ? S.allSame : last.teams?.[mine.id].length > 1 ? S.teamWas(h.name(mine.id), place) : S.youWere(place)}</h1>${mine?.penalty ? `<p class="fine">${esc(c.penalty || S.penaltyDefault)}</p>` : ''}</div></section>
      ${tabs('rest', tab, [['round', S.thisRound], ['board', c.sheet ? S.sheet : S.board]], 'tabs two-tabs')}${tab === 'round' ? round() : board()}
      <div class="dock">${msg()}${isHost() ? `<p class="pair">${h.btn('do', over ? S.again : S.finish, 'plain', { type: over ? 'nextRound' : 'endGame' })}${h.btn('do', over ? S.finish : S.next, 'go', { type: over ? 'endGame' : 'nextRound' })}</p>` : `${meOut() ? h.btn('do', S.sitIn, 'go wide', { type: 'sitIn' }) : `<p class="hint">${S.waitNext}</p>`}`}</div>`;
  }

  function liveView() {
    const v = ui.view, c = v.current, l = c.live;
    if (l.phase === 'ready') return `${roomBar()}<section class="stage ready"><p class="big">${S.round(l.n)}. ${S.ready}</p><div class="burst">${gameIcon(c.gameId)}</div><p class="count" data-count></p><h1>${G[c.gameId].name}</h1><p>${G[c.gameId].line}</p></section>`;
    if (!l.playing && (meOut() || !SCREENS[c.gameId].watch)) return `${roomBar()}<section class="stage"><p class="big">${meOut() ? S.youOut : S.sitting}</p>${meOut() ? h.btn('do', S.sitIn, 'go wide', { type: 'sitIn' }) : ''}</section>`;
    return `${roomBar()}<div class="time"><i></i></div><section class="stage" data-game="${c.gameId}">${SCREENS[c.gameId].html(l, h)}</section><p class="done" data-done></p>`;
  }

  function qrView() {
    const v = ui.view, url = link(v.code);
    return `<header class="bar"><b class="code">${v.code}</b><span>${S.qrInvite}</span>${h.btn('menu', S.close, 'plain')}</header><section class="panel scan">${qr(url ?? v.code, S.qr)}
      <p class="roomcode" aria-label="${[...v.code].join(' ')}">${[...v.code].map((c) => `<span aria-hidden="true">${c}</span>`).join('')}</p><p>${url ? S.qrHow : S.qrDemo}</p>
      <p class="pair">${url ? h.btn('invite', S.invite, 'dark') : ''}${h.btn('copy', S.copyCode, 'plain')}</p><p class="hint" role="status">${S.inRoom(here().length)}</p></section>`;
  }
  // Every way out of a game, with what each one does to the others.
  function exitView() {
    const way = (act, title, text, cls, data) => h.btn(act, `<strong>${title}</strong><small>${text}</small>`, `way ${cls}`, data);
    return `<header class="bar"><span>${G[ui.view.current.gameId].name}</span>${h.btn('menu', S.close, 'plain')}</header><section class="panel ways"><h2>${S.exitTitle}</h2>${msg()}
      ${isHost() ? way('endGame', S.stop, S.stopText, 'plain') : ''}${meOut() ? '' : way('do', S.sitOut, S.sitOutText, 'plain', { type: 'sitOut' })}${way('leave', S.leave, S.leaveText, 'plain')}${h.btn('menu', S.stay, 'go wide')}</section>`;
  }
  function menuView() {
    const v = ui.view;
    if (ui.menu === 'qr') return qrView();
    if (ui.menu === 'exit' && v.current) return exitView();
    if (ui.menu === 'teams' && !v.current) return `<header class="bar"><b class="code">${v.code}</b><span>${S.pickTeam}</span>${h.btn('menu', S.close, 'plain')}</header><section class="panel">${teamsPanel()}${msg()}${h.btn('menu', S.doneTeams, 'go wide')}</section>`;
    return `<header class="bar"><b class="code">${v.code}</b><span>${S.menu}</span>${h.btn('menu', S.close, 'plain')}</header><section class="panel"><h2>${S.inRoom(here().length)}</h2>
      <ul class="people">${here().map((p) => `<li${p.away ? ' class="away"' : ''}>${face(p.id)}<strong>${esc(p.name)}</strong><small>${tags(p)}</small>${isHost() && p.id !== v.me ? sure('kick', S.kick, { id: p.id }) : ''}</li>`).join('')}</ul>${msg()}
      ${h.btn('qr', S.qrInvite, 'dark wide')}
      ${isHost() && !v.current?.live && here().length > 1 ? h.btn('draw', S.draw, 'plain') : ''}
      ${h.btn('mute', S.sound(!storage.get('mute')), 'plain')}
      ${v.current?.sheet?.length ? `<details class="more" open><summary>${S.sheet}</summary>${sheet(v.current)}</details>` : ''}
      ${v.current ? `<details class="more"><summary>${S.rules}: ${G[v.current.gameId].name}</summary><ul class="rules">${G[v.current.gameId].rules.map((x) => `<li>${x}</li>`).join('')}</ul></details>` : ''}
      ${isHost() ? (v.current ? sure('endGame', S.stop) : '') : `${sure('claimHost', S.claim)}<p class="hint">${S.claimHint}</p>`}${sure('leave', S.leave)}</section>`;
  }

  // --- drawing ---
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  function cheer() {
    if (still()) return;
    root.querySelector('.cheer')?.remove();
    const cv = document.createElement('canvas'); cv.className = 'cheer'; cv.style.height = `${root.clientHeight}px`; root.append(cv);
    const fire = confetti.create(cv, { resize: true }), colors = ['#ffc933', '#ff5a4e', '#2bb7c9', '#8a3ab0', '#ffffff'];
    fire({ particleCount: 70, angle: 60, spread: 60, startVelocity: 42, origin: { x: 0, y: .55 }, colors });
    fire({ particleCount: 70, angle: 120, spread: 60, startVelocity: 42, origin: { x: 1, y: .55 }, colors }).then(() => cv.remove());
  }
  function pageKey() {
    const c = ui.view?.current, l = c?.live;
    if (!ui.view) return seatOf() ? 'loading' : ui.game ? 'game' : ui.wheel ? 'wheel.' + ui.wheel.n : 'home.' + ui.tab;
    if (l?.phase === 'play' && (l.playing || (SCREENS[c.gameId].watch && !ui.view.players.find((p) => p.id === ui.view.me)?.out))) return `play.${c.gameId}.${l.n}.${SCREENS[c.gameId].key?.(l, ui.view.me) ?? ''}`;
    if (l) return `${l.phase}.${l.n}`;
    return c ? 'rest.' + c.played : ui.game ? 'game' : ui.wheel ? 'wheel.' + ui.wheel.n : 'lobby.' + ui.tab;
  }
  // The menu lies over the page, so a round goes on underneath and keeps its clock and typed words.
  function drawMenu() {
    const was = !over.hidden, now = !!(ui.menu && ui.view);
    forgetButtons(menu);
    const open = was && !!menu.querySelector('details[open]');
    menu.innerHTML = now ? menuView() : '';
    if (open) menu.querySelector('details')?.setAttribute('open', '');
    over.hidden = !now; main.inert = now; root.classList.toggle('covered', now);
    if (now && !was) menu.querySelector('[data-act=menu]').focus({ preventScroll: true });
    if (was && !now) main.querySelector('[data-act=menu]')?.focus({ preventScroll: true });
  }
  function draw(force) { drawMain(force); drawMenu(); ui.msg = ''; }
  function drawMain(force) {
    const key = pageKey(), l = ui.view?.current?.live;
    if (!key.startsWith('rest.')) ui.rest = '';
    if (!force && key === drawn && key.startsWith('play.')) return patch(l);
    if (play?.stop) play.stop();
    play = null;
    // Keep what someone is typing, and where they were on the page.
    const fields = new Map([...main.querySelectorAll('input:not([type=file])')].map((i) => [i.id, [i.value, i === document.activeElement, i.selectionStart]]));
    const top = root.scrollTop, same = key === drawn;
    const open = [...main.querySelectorAll('details')].map((d) => d.open);
    forgetButtons(main);
    const game = ui.view?.current?.gameId ?? ui.game;
    main.style.setProperty('--g', colorOf(game));
    main.innerHTML = key === 'loading' ? `<p class="big loading">${ui.offline ? S.offline : S.loading}</p>` : key.startsWith('home.') ? homeView() : key.startsWith('wheel.') ? wheelView() : key === 'game' ? gameView()
      : key.startsWith('lobby.') ? lobbyView() : l ? liveView() : restView();
    if (same) {
      for (const i of main.querySelectorAll('input:not([type=file])')) { const f = fields.get(i.id); if (f) { i.value = f[0]; if (f[1]) { i.focus({ preventScroll: true }); i.setSelectionRange(f[2], f[2]); } } }
      main.querySelectorAll('details').forEach((d, k) => { if (k in open) d.open = open[k]; });
    }
    const form = main.querySelector('form[data-form=facts]'), draft = form && storage.get('draft');
    if (draft && draft.code === ui.view.code) for (const i of form.querySelectorAll('input')) i.value ||= draft.text[i.name] ?? '';
    // A redraw inside the same round, or the same page, keeps its place.
    const now = key.startsWith('play.') ? ['play', l.n, l.data.stage, l.data.night, l.data.step].join() : key;
    root.scrollTop = now === spot ? top : 0;
    if (now !== spot && !still()) main.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    if (now !== spot) root.querySelector('.cheer')?.remove();
    if (now !== spot && key.startsWith('rest.') && main.querySelector('.win')) cheer();
    spot = now;
    drawn = key;
    if (key.startsWith('play.')) {
      const el = main.querySelector('.stage'), n = l.n;
      play = SCREENS[ui.view.current.gameId].start?.({ el, live: l, h, redraw: () => draw(true), send: (value, quiet) => send(n, value, quiet) }) ?? {};
      patch(l);
    } else if (key.startsWith('wheel.')) play = turnWheel();
    else if (key.startsWith('rest.')) SCREENS[ui.view.current.gameId].shown?.(main);
  }
  function patch(l) {
    play?.update?.(l);
    const done = main.querySelector('[data-done]');
    if (done && !(l.data.stage || 'on' in l.data || SCREENS[ui.view.current.gameId].quiet)) done.textContent = S.doneCount(l.done.length, l.total);
    const wrote = main.querySelector('[data-wrote]');
    if (wrote) wrote.textContent = G['that-bia'].wrote(l.data.wrote.length, here().length);
  }
  let second = 0;
  const clock = setInterval(() => {
    const l = ui.view?.current?.live; if (!l) return;
    const count = main.querySelector('[data-count]'), bar = main.querySelector('.time i'), now = performance.now();
    const left = count && String(Math.max(1, Math.ceil((l.startsAt - now) / 1000)));
    if (count && count.textContent !== left) { if (isHost() && +left < 4) sound('count'); count.textContent = left; if (!still()) count.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.5,1)' }); }
    if (bar) { const left = l.data?.turnEndsIn != null ? l.turnEndsAt - now : 'on' in (l.data ?? {}) ? null : l.endsAt - now; bar.parentNode.hidden = left === null; const part = Math.max(0, Math.min(1, left / (l.data?.turnLength ?? (l.data?.turnEndsIn != null ? 30000 : l.length)))); bar.style.transform = `scaleX(${part})`; bar.classList.toggle('low', part < .25);
      const sec = left === null ? 0 : Math.ceil(left / 1000);
      if (sec !== second) { second = sec; const name = isHost() && ticks(ui.view.current.gameId, l.data, l.data?.turnLength ?? l.length, sec); if (name) sound(name); } }
  }, 100);

  function say(text) { toast.textContent = text; toast.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { toast.hidden = true; }, 3500); }
  function complain(e) {
    const el = (ui.menu ? menu : main).querySelector('[data-msg]');
    if (el) { el.textContent = err(e); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } else say(err(e));
  }

  // --- talking to the server ---
  function take(out) {
    if (out.same || stopped) return;
    const num = (x) => +String(x ?? 0).split('.')[0];
    if (ui.version && num(out.version) < num(ui.version)) return; // an older answer that arrived late
    const l = out.view.current?.live, now = performance.now(), was = ui.view?.current?.live;
    if (l) { l.startsAt = now + l.startsIn; l.endsAt = now + l.endsIn; l.turnEndsAt = now + (l.data?.turnEndsIn ?? 0); l.length = was && was.n === l.n && was.length >= l.endsIn && was.stage === l.data?.stage ? was.length : l.endsIn; l.stage = l.data?.stage; }
    if (!ui.view?.current && out.view.current) { ui.game = null; ui.menu = false; }
    const w = out.view.wheel;
    if (!w) ui.wheel = null;
    else if (w.n !== ui.wheelSeen) { if (w.ago < 60000) spinHere(w.ids, w.pick, w.n, w.ago); else ui.wheelSeen = w.n; } // an old spin is not replayed
    const ask = out.view.ask;
    if (ask && ask.n !== ui.askSeen) { ui.askSeen = ask.n; if (ask.ago < 60000) { ui.menu = 'teams'; } } else if (!ask && ui.menu === 'teams' && out.view.current) ui.menu = false;
    for (const c of cues(ui.view, out.view)) sound(...[c].flat());
    if (ui.menu === 'exit' && !out.view.current) ui.menu = false;
    ui.view = out.view; ui.version = out.version; ui.offline = false;
    keepAwake();
    draw();
    const lucky = out.view.lucky;
    if (!lucky) { if (ui.lucky) closeLucky(); } else if (lucky.n !== ui.luckySeen) { if (lucky.ago < 20000) { drawLucky(lucky); drawMenu(); } else ui.luckySeen = lucky.n; }
    onView?.(ui.view);
  }
  const forget = () => { storage.set('seat', null); ui.view = ui.version = null; ui.menu = false; ui.game = ui.wheel = null; ui.tab = 'room'; ui.wheelSeen = ui.luckySeen = ui.askSeen = 0; closeLucky(); drawn = ''; };
  async function look() {
    const seat = seatOf();
    if (!seat || asking || stopped) return;
    asking = true;
    try { const out = await api({ op: 'view', ...seat, since: ui.version }); if (ui.offline) { ui.offline = false; draw(!drawn.startsWith('play.')); } take(out); }
    catch (e) {
      if (['no_room', 'no_seat'].includes(e?.code)) { forget(); ui.msg = err(e); draw(true); }
      else if (!ui.offline) { ui.offline = true; if (!drawn.startsWith('play.')) draw(true); }
    }
    asking = false;
    plan();
  }
  function plan() {
    clearTimeout(timer);
    if (stopped || !seatOf() || document.hidden) return;
    const l = ui.view?.current?.live, now = performance.now();
    let wait = l?.phase === 'play' ? SCREENS[ui.view.current.gameId].poll ?? 1500 : 1500;
    // Ask again right when a round starts, a turn runs out, or time is up.
    if (l && !ui.offline) for (const t of [l.startsAt + 40, l.turnEndsAt + 60, l.endsAt + 1260]) if (t > now) wait = Math.min(wait, t - now);
    timer = setTimeout(look, ui.offline ? 3000 : wait);
  }
  async function act(action) {
    const seat = seatOf();
    try {
      const out = await api({ op: 'act', ...seat, action: { step: ui.view?.step, ...action } });
      if (out.left) { forget(); draw(true); } else take(out);
      onNews?.(); plan();
      return true;
    } catch (e) {
      if (e?.code === 'too_late' && action.type !== 'input') { look(); return false; }
      if (['no_room', 'no_seat'].includes(e?.code)) { forget(); draw(true); }
      complain(e);
      if (['guess_wrong', 'clue_word'].includes(e?.code)) sound('wrong');
      if (e?.code === 'too_late') look();
      return false;
    }
  }
  const send = (n, value, quiet) => act({ type: 'input', n, value }).then((ok) => ok || (quiet && true));
  async function enter(body) {
    const name = main.querySelector('[name=name]')?.value ?? '';
    storage.set('name', name);
    try {
      const out = await api({ ...body, name });
      storage.set('seat', { code: out.view.code, token: out.token });
      ui.version = null; ui.tab = 'room'; ui.prefill = ''; ui.touched = false;
      take(out); onNews?.(); plan();
    } catch (e) { complain(e); }
  }
  async function keepAwake() {
    if (wake || !ui.view?.current || !navigator.wakeLock) return;
    try { wake = true; wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch { wake = null; }
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); say(S.copied); } catch { say(S.copyFail(text)); } }

  const on = {
    step({ key, by, min, max }) {
      const f = ui.find, clamp = (n) => Math.max(min, Math.min(max, n));
      if (key === 'people') { f.people = clamp(f.people + by); ui.touched = true; } else { const goal = CATALOG.find((g) => g.id === ui.game)?.card ? 'rounds' : f.goal; f.target[goal] = clamp(f.target[goal] + by); }
      draw(true);
    },
    choose({ key, v }) { if (key === 'time') v = +v; if (key === 'who') ui.who = v; else if (key === 'option') ui.option[ui.game] = v; else ui.find[key] = v; draw(true); },
    open({ id }) { ui.game = id; ui.wheel = null; draw(true); },
    spin() {
      const ids = fits().map((g) => g.id);
      if (ui.view) return act({ type: 'spin', ids });
      const some = ids.sort(() => Math.random() - .5).slice(0, 12); // no room yet: only this phone sees it
      spinHere(some, Math.floor(Math.random() * some.length), ui.wheelSeen + 1); draw(true);
    },
    tab({ v }) { ui.tab = v; draw(true); },
    rest({ v }) { ui.rest = v; draw(true); },
    closeWheel() { ui.wheel = null; ui.tab = 'games'; draw(true); },
    back() { ui.game = null; draw(true); },
    exit() { ui.menu = 'exit'; drawMenu(); },
    teams() { ui.menu = 'teams'; drawMenu(); },
    draw: () => act({ type: 'drawPhone' }),
    closeLucky,
    qr() { ui.menu = 'qr'; ui.sure = null; drawMenu(); },
    menu() { ui.menu = !ui.menu; ui.sure = null; drawMenu(); },
    mute() { storage.set('mute', !storage.get('mute')); drawMenu(); sound('right'); },
    create: () => enter({ op: 'create' }),
    invite() { const url = link(ui.view.code); if (navigator.share) navigator.share({ title: S.app, url }).catch(() => {}); else copy(url); },
    copy: () => copy(ui.view.code),
    start({ id }) {
      const penalty = main.querySelector('[name=penalty]')?.value ?? '';
      storage.set('penalty', penalty);
      const { target } = ui.find, goal = CATALOG.find((g) => g.id === id)?.card ? 'rounds' : ui.find.goal;
      return act({ type: 'startGame', id, option: ui.option[id], goal, target: target[goal], who: ui.who, penalty });
    },
    do: (action) => { if (action.type === 'sitOut') ui.menu = false; return act(action); },
    kick: ({ id }) => act({ type: 'kick', id }), claimHost: () => act({ type: 'claimHost' }), leave: () => act({ type: 'leave' }),
    endGame: async () => { ui.menu = false; ui.tab = 'games'; drawMenu(); await act({ type: 'endGame' }); },
    send: ({ value }) => send(ui.view.current.live.n, value),
  };
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) root.addEventListener(type, wakeSound, { capture: true, passive: true });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    // In Werewolf Night a tap that can be heard would tell who is awake.
    const secret = ui.view?.current?.live?.phase === 'play' && ui.view.current.gameId === 'ma-soi' && main.contains(e.target);
    if ((b ?? e.target.closest('button:not([data-pad]):not([data-i]):not([data-n]),summary')) && !secret && !b?.disabled && b?.dataset.act !== 'mute') sound('tap');
    if (!b || b.disabled) return;
    const { sure: ask, ...data } = values.get(b.dataset.v) ?? {};
    if (ask && ui.sure !== ask) { ui.sure = ask; clearTimeout(sureTimer); sureTimer = setTimeout(() => { ui.sure = null; drawMenu(); }, 3000); return drawMenu(); }
    ui.sure = null;
    const slow = ['create', 'spin', 'draw', 'start', 'do', 'send', 'kick', 'leave', 'endGame', 'claimHost'].includes(b.dataset.act);
    if (slow) b.disabled = true;
    await on[b.dataset.act](data);
    if (slow && b.isConnected) b.disabled = false;
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.menu) on.menu(); });
  root.addEventListener('input', (e) => { const f = e.target.closest('form[data-form=facts]'); if (f) storage.set('draft', { code: ui.view.code, text: Object.fromEntries(new FormData(f)) }); });
  root.addEventListener('change', (e) => { const key = e.target.dataset?.pick; if (key) on.choose({ key, v: e.target.value }); });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, kind = form.dataset.form, data = Object.fromEntries(new FormData(form));
    if (kind === 'join') return enter({ op: 'join', code: data.code });
    if (kind === 'clue') return send(ui.view.current.live.n, { stage: 'clue', step: ui.view.current.live.data.step, clue: data.clue });
    if (kind === 'prompt') { if (await send(ui.view.current.live.n, { step: ui.view.current.live.data.step, kind: form.dataset.kind, add: data.add })) main.querySelector(`form[data-kind=${form.dataset.kind}] input`)?.focus(); return; }
    if (kind === 'facts') { if (await send(ui.view.current.live.n, { yes: [data.yes0, data.yes1, data.yes2], no: [data.no0, data.no1] })) storage.set('draft', null); return; }
    if (kind === 'answer' && data.answer.trim()) { const ok = await send(ui.view.current.live.n, data.answer); if (!ok) form.querySelector('input')?.select(); }
  });
  const seen = () => { if (!document.hidden) look(); };
  document.addEventListener('visibilitychange', seen);
  draw(true); look();
  return { look, get view() { return ui.view; }, stop() { stopped = true; clearTimeout(timer); clearInterval(clock); closeLucky(); play?.stop?.(); document.removeEventListener('visibilitychange', seen); } };
}
