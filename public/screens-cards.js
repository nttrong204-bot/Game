// Tiến Lên, Blackjack and Poker. What a screen is: see screens.js.
// watch: people who are not in this hand see the table too (never a hidden card: the server does not send them).
import { G } from './strings.vi.js';
import { combo, beats, anytime, rank, suit } from './tien-len.js';

const PIPS = [
  '<path d="M16 2c5 6 12 10 12 16a6 6 0 0 1-10.500 4c.3 3 1.200 5.500 3.500 8H11c2.300-2.500 3.200-5 3.500-8A6 6 0 0 1 4 18C4 12 11 8 16 2z"/>',
  '<path d="M16 2a6.500 6.500 0 0 1 5.600 9.800A6.500 6.500 0 1 1 17.600 21c.3 3.500 1.200 6 3.400 9H11c2.200-3 3.100-5.500 3.400-9a6.500 6.500 0 1 1-4-9.200A6.500 6.500 0 0 1 16 2z"/>',
  '<path d="M16 2l11 14-11 14L5 16z"/>',
  '<path d="M16 29C8 22 3 17 3 11a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2c0 6-5 11-13 18z"/>',
];
const FACES = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const SUITS = ['bích', 'chuồn', 'rô', 'cơ'];
export const cardName = (c) => `${FACES[rank(c)]} ${SUITS[suit(c)]}`;
const inner = (c) => `<b>${FACES[rank(c)]}</b><svg viewBox="0 0 32 32" aria-hidden="true">${PIPS[suit(c)]}</svg>`;
const look = (c, cls) => `pc ${suit(c) > 1 ? 'red' : ''} ${cls}`;
const card = (c, cls = '', more = '') => `<span class="${look(c, cls)}" role="img" aria-label="${cardName(c)}" ${more}>${inner(c)}</span>`;
const back = (cls = '') => `<span class="pc back ${cls}" aria-hidden="true"></span>`;
const cards = (list, cls = '', mark = []) => `<span class="cards ${cls}">${list.map((c) => card(c, mark.includes(c) ? 'use' : '')).join('')}</span>`;
const num = (n) => n.toLocaleString('vi');

// A clock in the line that says whose turn it is.
const clock = '<b class="left" data-clock></b>';
function ticking(el, live) {
  const end = performance.now() + live.data.turnEndsIn, c = el.querySelector('[data-clock]');
  const show = () => { if (c) c.textContent = Math.max(0, Math.ceil((end - performance.now()) / 1000)); };
  show();
  const t = setInterval(show, 250);
  return () => clearInterval(t);
}
const seat = (h, id, { cls = '', badge = '', text = '' }) => `<li class="${cls}"><div>${h.face(id)}${badge}</div><strong>${h.esc(h.name(id))}</strong><small>${text}</small></li>`;
// Up to six in one row, then two rows.
const many = (n) => (n > 4 ? `many" style="--n:${n > 6 ? Math.ceil(n / 2) : n}"` : '"');
const msg = '<p class="msg" data-msg role="status"></p>';
// Everyone else in playing order, starting with the person after me.
const others = (seats, me) => { const i = seats.indexOf(me); return i < 0 ? seats : [...seats.slice(i + 1), ...seats.slice(0, i)]; };

// --- Tiến Lên ---
const picked = new Map(); // the cards someone has lifted, kept while others play: { round, set }
const tienLen = {
  poll: 900, quiet: true, watch: true,
  key: ({ data: d }) => `${d.stage}.${d.move}`,
  html({ data: d }, h) {
    const T = G['tien-len'], me = h.view.me, n = (id) => h.esc(h.name(id)), mine = d.turn === me, list = d.hand ?? [];
    const row = `<ul class="seats">${others(d.seats, me).map((id) => {
      const at = d.done.indexOf(id), text = at >= 0 ? T.out(at + 1) : d.cong.includes(id) ? T.cong : d.gone.includes(id) ? T.gone : d.passed.includes(id) ? T.passed : id === d.turn ? T.thinking : '';
      return seat(h, id, { cls: `${id === d.turn ? 'now' : ''} ${d.passed.includes(id) || at >= 0 || d.cong.includes(id) || d.gone.includes(id) ? 'dim' : ''}`, badge: d.left[id] ? `<em aria-label="${T.cardsN(d.left[id])}">${d.left[id]}</em>` : '', text });
    }).join('')}</ul>`;
    if (d.white) return `${row}<div class="felt"><p class="big">${T.white(n(d.white.id))}</p><p>${T.whites[d.white.why]}</p>${cards(d.white.cards, 'small')}</div>`;
    const felt = `<div class="felt">${d.top ? `<p>${d.top.bomb ? `<b class="chop">${T.chop}</b> ` : ''}${d.top.by === me ? T.youPlayed : T.by(n(d.top.by))}</p>${cards(d.top.cards, d.top.cards.length > 6 ? 'small' : '')}` : `<p>${d.first != null ? T.firstLead(cardName(d.first)) : T.lead(d.turn === me ? T.you : n(d.turn))}</p>`}</div>`;
    const say = !d.hand ? T.watching : !list.length ? T.finished(d.done.indexOf(me) + 1) : d.cong.includes(me) ? T.youCong : mine ? T.yourTurn : d.passed.includes(me) ? T.youPassed : T.turnOf(n(d.turn));
    const can = list.length && !d.cong.includes(me);
    return `${row}${felt}${msg}<p class="turn ${mine ? 'mine' : ''}" role="status"><span>${say}</span>${clock}</p>
      ${list.length ? `<div class="hand">${list.map((c) => `<button type="button" data-c="${c}" class="${look(c, '')}" aria-label="${cardName(c)}" aria-pressed="false">${inner(c)}</button>`).join('')}</div>` : ''}
      ${can ? `<p class="pair">${h.btn('send', T.pass, 'plain', { value: { move: d.move, pass: true } }, mine && d.top ? '' : 'disabled')}<button type="button" class="go" data-play disabled>${T.play}</button></p>` : ''}`;
  },
  start({ el, live, send, h }) {
    const d = live.data, stop = ticking(el, live), go = el.querySelector('[data-play]');
    if (!go) return { stop };
    const key = h.id('hand'), round = `${h.view.code}.${h.view.step}.${live.n}`, old = picked.get(key);
    const set = new Set(old?.round === round ? old.set : []); for (const c of set) if (!d.hand.includes(c)) set.delete(c);
    picked.set(key, { round, set });
    const top = d.top && combo(d.top.cards), all = [...el.querySelectorAll('[data-c]')];
    const show = () => {
      for (const b of all) b.setAttribute('aria-pressed', set.has(+b.dataset.c));
      const c = combo(set), mine = d.turn === h.view.me;
      go.disabled = !c || !(mine ? (!top || beats(c, top)) && (d.first == null || set.has(d.first)) : d.top?.by !== h.view.me && anytime(c, top));
    };
    el.querySelector('.hand').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; const c = +b.dataset.c; if (!set.delete(c)) set.add(c); show(); };
    go.onclick = async () => { go.disabled = true; if (!await send({ move: d.move, cards: [...set] }) && go.isConnected) show(); };
    show();
    return { stop };
  },
  show(s, h) {
    const T = G['tien-len'], n = (id) => h.esc(h.name(id)), rest = Object.entries(s.hands).filter(([id, l]) => l.length && id !== s.white?.id);
    return `${s.white ? `<p class="big">${T.white(n(s.white.id))}</p><p>${T.whites[s.white.why]}</p>${cards(s.hands[s.white.id], 'small')}` : ''}${s.pays.length ? `<ul class="pays">${s.pays.map((p) => `<li><span>${T.pays[p.why](n(p.from), n(p.to))}</span><em>${p.pts}</em></li>`).join('')}</ul>` : ''}
      ${rest.length ? `<details class="more"><summary>${T.leftOver}</summary>${rest.map(([id, l]) => `<p><strong>${n(id)}</strong></p>${cards(l, 'small')}`).join('')}</details>` : ''}`;
  },
  note(id, s) {
    const T = G['tien-len'], left = s.hands[id]?.length;
    return s.white ? (s.white.id === id ? T.whites[s.white.why] : '') : s.cong.includes(id) ? T.cong : s.gone.includes(id) ? T.gone : left ? T.cardsN(left) : T.empty;
  },
};

// --- Blackjack ---
const won = (n, h) => (n ? h.S.plus(n) : G.blackjack.push);
const points = (x, T) => (x.natural ? T.natural : x.n > 21 ? T.bust(x.n) : x.n);
const blackjack = {
  poll: 900, quiet: true, watch: true,
  key: ({ data: d }) => JSON.stringify([d.stage, d.move, d.bet, d.mine, d.stage === 'bet' ? 0 : d.others, d.ready]),
  html({ data: d }, h) {
    const T = G.blackjack, me = h.view.me, rest = d.seats.filter((id) => id !== me), end = d.stage === 'dealer';
    const row = `<ul class="seats ${many(rest.length)}>${rest.map((id) => {
      const l = d.others[id], text = d.stage === 'bet' ? (d.ready.includes(id) ? T.ready : T.betting) : !l ? T.skipped : end ? won(l.reduce((n, x) => n + x.won, 0), h) : l.map((x) => points(x, T)).join(' / ');
      return seat(h, id, { cls: d.stage !== 'bet' && !l ? 'dim' : '', badge: d.stage === 'play' && l && d.ready.includes(id) ? '<em>✓</em>' : '', text });
    }).join('')}</ul>`;
    const inGame = d.seats.includes(me);
    if (d.stage === 'bet') return `${row}<h2>${T.howMuch}</h2><p class="turn"><span>${d.bet == null ? T.betHint : d.bet ? T.youBet(d.bet) : T.youSkip}</span>${clock}</p>
      ${d.bet == null && inGame ? `<div class="bets">${d.bets.map((n) => h.btn('send', `<b>${n}</b>`, `chip c${n} ${d.was === n ? 'was' : ''}`, { value: { bet: n } }, `aria-label="${T.betN(n)}"`)).join('')}</div>${h.btn('send', T.skip, 'plain', { value: { bet: 0 } })}` : ''}${msg}`;
    const dealer = `<div class="felt"><p>${T.dealer}: <b>${d.dealerN > 21 ? T.bust(d.dealerN) : d.dealerN}</b></p><span class="cards ${d.dealer.length > 6 ? 'small' : ''} ${end ? 'deal' : ''}">${d.dealer.map((c, i) => card(c, '', `style="--i:${Math.max(0, i - 1)}"`)).join('')}${end ? '' : back()}</span></div>`;
    const k = d.mine?.findIndex((x) => !x.closed) ?? -1;
    const hands = (d.mine ?? []).map((x, i) => `<div class="bet ${i === k && d.mine.length > 1 ? 'now' : ''}"><p>${d.mine.length > 1 ? T.handN(i + 1) : T.yours}: <b>${points(x, T)}</b> <small>${T.betN(x.bet)}</small>${end ? ` <em class="${x.won > 0 ? 'up' : x.won < 0 ? 'down' : ''}">${won(x.won, h)}</em>` : ''}</p>${cards(x.cards, d.mine.length > 1 || x.cards.length > 5 ? 'small' : '')}</div>`).join('');
    const act = (go, text, cls) => h.btn('send', text, cls, { value: { k, n: d.mine[k].cards.length, go } });
    const moves = d.stage === 'play' && k >= 0 ? `${msg}<p class="pair moves">${act('stand', T.stand, 'plain')}${act('hit', T.hit, 'go')}</p>${d.mine[k].canDouble || d.mine[k].canSplit ? `<p class="pair moves">${d.mine[k].canSplit ? act('split', T.split, 'plain') : ''}${d.mine[k].canDouble ? act('double', T.double, 'plain') : ''}</p>` : ''}` : '';
    const say = end ? T.dealerPlays : k >= 0 ? T.yourMove : d.mine ? h.S.waitOthers : inGame ? T.youSkip : T.watching;
    return `${row}${dealer}<div class="mines">${hands}</div><p class="turn ${k >= 0 && !end ? 'mine' : ''}" role="status"><span>${say}</span>${end ? '' : clock}</p>${moves}`;
  },
  start: ({ el, live }) => ({ stop: ticking(el, live) }),
  show: (s) => (s.dealer.length ? `<div class="board"><p>${G.blackjack.dealer}: <b>${s.dealerN > 21 ? G.blackjack.bust(s.dealerN) : s.dealerN}</b></p>${cards(s.dealer, 'small')}</div>` : ''),
  note: (id, s) => (s.hands[id] ? s.hands[id].map((x) => points(x, G.blackjack)).join(' / ') : G.blackjack.skipped),
};

// --- Poker ---
const poker = {
  poll: 900, quiet: true, watch: true,
  key: ({ data: d }) => `${d.stage}.${d.move}`,
  html({ data: d }, h) {
    const T = G.poker, me = h.view.me, n = (id) => h.esc(h.name(id)), rest = others(d.seats, me), o = d.can, myMove = d.turn === me;
    const did = (id) => (d.folded.includes(id) ? T.did.fold() : !d.stacks[id] ? T.allIn : d.did[id] ? T.did[d.did[id].a](num(d.did[id].n ?? 0)) : id === d.turn ? T.thinking : d.bet[id] ? T.blind(num(d.bet[id])) : '');
    const row = `<ul class="seats ${many(rest.length)}>${rest.map((id) => seat(h, id, { cls: `${id === d.turn ? 'now' : ''} ${d.folded.includes(id) ? 'dim' : ''}`, badge: id === d.button ? `<em title="${T.button}">D</em>` : '', text: d.holes?.[id] ? cards(d.holes[id], 'tiny') : `${num(d.stacks[id])}<br><i>${did(id) || '&nbsp;'}</i>` })).join('')}</ul>`;
    const use = d.use ?? [];
    const board = `<div class="felt"><p>${T.pot}: <b>${num(d.pot)}</b></p><span class="cards">${[0, 1, 2, 3, 4].map((i) => (d.board[i] == null ? '<span class="pc none"></span>' : card(d.board[i], use.includes(d.board[i]) ? 'use' : ''))).join('')}</span></div>`;
    const own = d.hole ? `<div class="own ${d.folded.includes(me) ? 'dim' : ''}">${cards(d.hole, '', use)}<div><strong>${T.hands[d.made]}</strong><span>${T.stack(num(d.stacks[me]))}</span>${d.button === me ? `<small>${T.youButton}</small>` : ''}${d.bet[me] ? `<small>${T.inFront(num(d.bet[me]))}</small>` : ''}</div></div>` : '';
    const say = d.stage === 'run' ? T.run : !d.hole ? T.watching : d.folded.includes(me) ? T.youFolded : myMove ? T.yourTurn : d.turn ? T.turnOf(n(d.turn)) : '';
    const go = (v, text, cls) => h.btn('send', text, cls, { value: { move: d.move, ...v } });
    const quick = o?.raise && [[T.min, o.min], [T.half, d.now + Math.round((d.pot + o.call) / 2)], [T.full, d.now + d.pot + o.call], [T.allIn, o.max]].map(([t, v]) => [t, Math.max(o.min, Math.min(o.max, v))]);
    const moves = o ? `<div data-main><p class="pair moves">${go({ go: 'fold' }, T.fold, 'plain')}${go({ go: 'call' }, o.call ? T.call(num(o.call)) : T.check, 'yes')}${o.raise ? `<button type="button" class="go" data-open>${T.raise}</button>` : ''}</p></div>
      ${o.raise ? `<div class="raise" data-raise hidden><input type="range" min="${o.min}" max="${o.max}" step="10" value="${o.min}" aria-label="${T.raiseTo}"><p class="pair moves">${quick.map(([t, v]) => `<button type="button" class="plain" data-to="${v}">${t}</button>`).join('')}</p><p class="pair moves"><button type="button" class="plain" data-close>${T.back}</button><button type="button" class="go" data-send></button></p></div>` : ''}` : '';
    return `${row}${board}${own}${msg}<p class="turn ${myMove ? 'mine' : ''}" role="status"><span>${say}</span>${d.stage === 'run' ? '' : clock}</p>${moves}`;
  },
  start({ el, live, send }) {
    const d = live.data, stop = ticking(el, live), box = el.querySelector('[data-raise]');
    if (!box) return { stop };
    const range = box.querySelector('input'), ok = box.querySelector('[data-send]'), T = G.poker; let to = d.can.min;
    const show = () => { ok.textContent = to === d.can.max ? T.allInN(num(to)) : T.toN(num(to)); range.value = to; };
    const flip = (on) => { box.hidden = !on; el.querySelector('[data-main]').hidden = on; el.classList.toggle('raising', on); };
    range.oninput = () => { to = +range.value > d.can.max - 10 ? d.can.max : +range.value; show(); };
    box.onclick = (e) => { const b = e.target.closest('[data-to]'); if (b) { to = +b.dataset.to; show(); } };
    el.querySelector('[data-open]').onclick = () => flip(true);
    box.querySelector('[data-close]').onclick = () => flip(false);
    ok.onclick = async () => { ok.disabled = true; await send({ move: d.move, go: 'raise', to }); if (ok.isConnected) ok.disabled = false; };
    show();
    return { stop };
  },
  show(s, h) {
    const T = G.poker, n = (id) => h.esc(h.name(id)), won = Object.entries(s.won ?? {}).filter(([, x]) => x).map(([id]) => id), open = Object.keys(s.hands);
    const use = won.flatMap((id) => s.hands[id]?.use ?? []);
    return `<div class="board"><p>${T.pot}: <b>${num(s.pot)}</b></p>${s.board.length ? cards(s.board, 'small', use) : ''}</div>${open.length ? `<ul class="opened">${open.map((id) => `<li class="${won.includes(id) ? 'won' : ''}">${cards(s.hands[id].cards, 'small', won.includes(id) ? use : [])}<div><strong>${n(id)}</strong><small>${T.hands[s.hands[id].name]}</small></div></li>`).join('')}</ul>` : ''}`;
  },
  note: (id, s) => { const T = G.poker; return s.folded.includes(id) ? T.foldedNote : s.hands[id] ? T.hands[s.hands[id].name] : s.won?.[id] ? T.noShow : ''; },
};

export const CARDS = { 'tien-len': tienLen, blackjack, poker };
