// Several phones on one page, sharing a room in memory. Not part of the website.
import { mount } from '../public/app.js';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';
import { combo, beats, rank } from '../lib/tien-len.js';

const NAMES = ['Bạn', 'Minh', 'Lan', 'Huy', 'Tú', 'Mai'];
const store = memoryStore();
const service = createService(store);
const row = document.querySelector('.phones'), nav = document.querySelector('nav'), auto = document.getElementById('auto');
const api = ({ op, ...body }) => service[op](structuredClone(body));
const rand = (a, b) => a + Math.random() * (b - a);

const phones = NAMES.map((name) => {
  const el = document.createElement('div'); el.className = 'phone'; row.append(el);
  const tab = document.createElement('button'); tab.type = 'button'; tab.textContent = name; nav.append(tab);
  const data = { name, penalty: 'Uống một ngụm' };
  const storage = { get: (k) => data[k], set: (k, v) => { data[k] = v; } };
  const phone = { el, tab, storage, name };
  tab.onclick = () => show(phone);
  return phone;
});
const gear = document.createElement('button'); gear.type = 'button'; gear.textContent = 'Thêm'; gear.onclick = () => document.body.classList.toggle('opts'); nav.append(gear);
function show(phone) { for (const p of phones) { p.el.classList.toggle('on', p === phone); p.tab.setAttribute('aria-pressed', p === phone); } }
show(phones[0]);

const host = await api({ op: 'create', name: NAMES[0] });
const code = host.view.code;
phones[0].storage.set('seat', { code, token: host.token });
for (const p of phones.slice(1)) p.storage.set('seat', { code, token: (await api({ op: 'join', code, name: p.name })).token });
const everyone = () => phones.forEach((p) => p.app?.look());
for (const p of phones) p.app = mount(p.el, { api, storage: p.storage, onNews: () => setTimeout(everyone, 30), audible: () => p.el.classList.contains('on') });

// --- the others play by themselves, with rough but legal moves ---
const FACTS = {
  Minh: [['Tôi từng ngủ quên trên xe buýt tới bến cuối', 'Tôi biết đi xe một bánh', 'Tôi không ăn được hành'], ['Tôi từng gặp ma ở Đà Lạt', 'Tôi có một em sinh đôi']],
  Lan: [['Tôi từng trượt bằng lái ba lần', 'Tôi nuôi bốn con mèo', 'Tôi từng hát ở đám cưới người lạ'], ['Tôi từng nhảy dù', 'Tôi chưa bao giờ ăn phở']],
  Huy: [['Tôi sợ bươm bướm', 'Tôi từng làm mất hộ chiếu ở sân bay', 'Tôi thuộc hết bảng cửu chương 19'], ['Tôi từng ăn mười tô mì một lúc', 'Tôi học hết lớp 12 ở Pháp']],
  Tú: [['Tôi từng làm bồi bàn', 'Tôi chưa xem Titanic', 'Tôi biết chơi đàn tranh'], ['Tôi từng ở chung nhà với rắn', 'Tôi cao hai mét khi đi giày']],
  Mai: [['Tôi bị dị ứng tôm', 'Tôi từng lạc ở Hội An', 'Tôi thức dậy lúc năm giờ sáng'], ['Tôi từng đóng phim', 'Tôi có bằng lái máy bay']],
};
const arc = (x, y, r, a = 0, b = 360) => { const p = []; for (let d = a; d <= b; d += 15) p.push(Math.round(x + r * Math.cos(d * Math.PI / 180)), Math.round(y + r * Math.sin(d * Math.PI / 180))); return p; };
const DRAWINGS = {
  'ngôi nhà': [[0, 250, 480, 750, 480, 750, 850, 250, 850, 250, 480], [1, 200, 490, 500, 220, 800, 490], [2, 440, 850, 440, 640, 560, 640, 560, 850], [2, 310, 560, 390, 560, 390, 640, 310, 640, 310, 560]],
  'mặt trời': [[3, ...arc(500, 500, 170)], ...[0, 45, 90, 135, 180, 225, 270, 315].map((d) => [3, ...[220, 330].flatMap((r) => [Math.round(500 + r * Math.cos(d * Math.PI / 180)), Math.round(500 + r * Math.sin(d * Math.PI / 180))])])],
  'con cá': [[2, 250, 500, 350, 400, 500, 360, 640, 420, 720, 500, 640, 580, 500, 640, 350, 600, 250, 500], [2, 720, 500, 850, 400, 850, 600, 720, 500], [0, ...arc(350, 480, 14)]],
};
const later = (ms, fn) => setTimeout(() => fn().then(everyone, () => {}), ms);
let staged = '';
async function stageDrawing(live) { // robots can draw only a few things
  const key = 've' + live.n + live.startsAt;
  if (staged === key) return; staged = key;
  const row = await store.get(code), data = row.state.current?.live?.data;
  if (!data?.drawers || data.duel || !phones.slice(1).some((p) => Object.values(data.drawers).includes(p.app?.view?.me))) return;
  const known = Object.keys(DRAWINGS); data.list = data.list.map((_, i) => known[(live.n - 1 + i) % known.length]);
  await store.save(code, row.version, row.state);
}
function fakePhoto(rgb) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 120;
  const c = cv.getContext('2d'); c.fillStyle = '#e9e2d6'; c.fillRect(0, 0, 120, 120);
  c.fillStyle = `rgb(${rgb})`; c.beginPath(); c.arc(60, 60, 42, 0, 7); c.fill();
  return cv.toDataURL('image/jpeg', .7);
}
const WRITES = {
  Minh: [['truth', 'Bạn từng thích thầm ai trong phòng này chưa?'], ['dare', 'Hít đất 10 cái']], Lan: [['truth', 'Lần cuối bạn khóc là khi nào?'], ['dare', 'Hát một bài thiếu nhi thật to']],
  Huy: [['truth', 'Bạn nợ ai tiền mà chưa trả?'], ['dare', 'Nhảy 20 giây không có nhạc']], Mai: [['truth', 'Điều gì về bạn mà ba mẹ chưa biết?'], ['dare', 'Giả giọng thầy cô cũ của bạn']], Tú: [['truth', 'Ai trong phòng nấu ăn dở nhất?'], ['dare', 'Để người bên cạnh tạo kiểu tóc cho bạn']],
};
const VAGUE = ['ai cũng biết', 'mình mới gặp tuần trước', 'ở nhà mình cũng có', 'nhiều người thích', 'hồi nhỏ hay thấy', 'nghĩ tới là vui', 'cuối tuần hay gặp', 'mỗi người một kiểu', 'có thứ giống vậy', 'không rẻ lắm', 'mẹ mình hay nhắc', 'trên mạng đầy', 'nhìn là nhận ra', 'miền nào cũng có'];
// Tiến Lên: the lowest play that works. Keeps twos and bombs for when they are needed.
function cardPlay(hand, top, first) {
  const by = Map.groupBy(hand, rank), low = [...by.values()], sets = [1, 2, 3, 4].flatMap((n) => low.filter((g) => g.length >= n).map((g) => (top ? g.slice(-n) : g.slice(0, n))));
  for (let a = 0; a < 12; a++) for (let n = 3; a + n <= 12; n++) { const r = Array.from({ length: n }, (_, i) => by.get(a + i)); if (r.every(Boolean)) sets.push(r.map((g, i) => (top && i === n - 1 ? g.at(-1) : g[0]))); if (r.every((g) => g?.length > 1)) sets.push(r.flatMap((g) => g.slice(-2))); }
  const t = top && combo(top), fit = sets.filter((s) => (!t || beats(combo(s), t)) && (first == null || s.includes(first)));
  return t ? fit.sort((a, b) => a.length - b.length || Math.max(...a) - Math.max(...b))[0] : fit.sort((a, b) => b.length - a.length || a[0] - b[0]).find((s) => rank(s.at(-1)) < 12 && s.length < 4) ?? fit[0];
}
async function robot(p) {
  const v = p.app.view, c = v?.current, live = c?.live;
  if (!live) { p.busy = ''; return; }
  if (c.gameId === 've-doan' && live.phase === 'ready') return stageDrawing(live);
  if (live.phase !== 'play' || !live.playing) return;
  const d = live.data, me = v.me, seat = p.storage.get('seat');
  const key = [c.gameId, live.n, v.step, d.stage, d.team, d.on, d.k, d.night, d.step, JSON.stringify(d.packPicks ?? 0), d.move, d.mine?.length, c.gameId === 'blackjack' && JSON.stringify(d.mine)].join();
  if (p.busy === key) return; p.busy = key;
  const send = (value) => (auto.checked ? api({ op: 'act', ...seat, action: { type: 'input', n: live.n, value } }) : Promise.reject());
  const secret = (await store.get(code)).state.current?.live?.data ?? {};
  if (c.gameId === 'tien-len' && d.turn === me) { const play = cardPlay(d.hand, d.top?.cards, d.first); later(rand(1500, 4000), () => send({ move: d.move, ...(play && !(d.top && rank(play.at(-1)) === 12 && Math.random() < .4) ? { cards: play } : { pass: true }) })); }
  if (c.gameId === 'blackjack') {
    if (d.stage === 'bet' && d.bet == null) later(rand(1000, 4000), () => send({ bet: d.bets[Math.floor(Math.random() * 3)] }));
    const k = d.mine?.findIndex((x) => !x.closed) ?? -1;
    if (d.stage === 'play' && k >= 0) { const x = d.mine[k], n = x.cards.length; later(rand(1200, 3000), () => send({ k, n, go: x.canDouble && (x.n === 10 || x.n === 11) ? 'double' : x.n < (d.dealerN > 6 ? 17 : 13) ? 'hit' : 'stand' })); }
  }
  if (c.gameId === 'poker' && d.turn === me && d.can) {
    const o = d.can, good = { high: 0, pair: 1, two: 2, three: 3 }[d.made] ?? 4, x = Math.random();
    later(rand(1500, 4000), () => send({ move: d.move, ...(o.raise && o.min <= 160 && x < good * .15 ? { go: 'raise', to: o.min } : o.call > 60 * (good + 1) || (o.call > 20 && !good && x < .4) ? { go: 'fold' } : { go: 'call' }) }));
  }
  if (c.gameId === 'nhin-hinh') later(rand(7000, 18000), () => send(secret.answer));
  if (c.gameId === 'phan-xa') later(d.wait + rand(260, 650), () => send({ ms: rand(240, 600) }));
  if (c.gameId === 'dung-giay') later(d.target, () => send({ ms: d.target + rand(-900, 900) }));
  if (c.gameId === 'so-doc-nhat') later(rand(1500, 6000), () => send(1 + Math.floor(Math.random() * d.top)));
  if (c.gameId === 'co-bay') later(rand(6000, 24000), () => send({ score: Math.floor(rand(0, 7)), ms: Math.round(rand(2000, 9000)) }));
  if (c.gameId === 'doan-chu') {
    if (d.guesser === me && !d.on) later(1800, () => send({ go: true }));
    else if (d.on && d.judge && live.unit === d.team) later(rand(2500, 6000), () => send({ k: d.k, hit: Math.random() < .75 }));
  }
  if (c.gameId === 'toi-la-ai') {
    if (!d.on && d.who === me) later(2500, () => send({ step: d.step, go: true, tilt: false }));
    // One robot taps for whoever holds the phone.
    else if (d.on && !d.tilt && d.who !== me && v.players.find((x) => !x.left && x.id !== d.who && x.id !== phones[0].app.view.me)?.id === me) later(Math.max(0, d.startsIn) + rand(2500, 6000), () => send({ step: d.step, k: d.k, hit: Math.random() < .75 }));
  }
  if (c.gameId === 've-doan') {
    const guessing = d.stage === 'guess', word = secret.list ? secret.list[secret.k[live.unit] % secret.list.length] : secret.words?.[guessing ? Object.keys(live.teams)[(Object.keys(live.teams).indexOf(live.unit) + 1) % Object.keys(live.teams).length] : live.unit];
    if (d.ready) return;
    if (d.word) { let t = 800; const known = DRAWINGS[word] ?? DRAWINGS['ngôi nhà']; for (const line of known) { later(t, () => send({ k: d.k, lines: [line] })); t += rand(700, 1500); } if (d.stage) later(t + 500, () => send({ ready: true })); }
    else later(rand(12000, 24000), () => send(word));
  }
  if (c.gameId === 'khoai-nong' && d.holder === me) later(rand(1800, 5000), () => send({ k: d.k }));
  if (c.gameId === 'guessing' && !d.show && d.my == null) { const right = d.choices.indexOf(secret.list[d.k].right); later(rand(2000, 7500), () => send({ k: d.k, c: Math.random() < .65 ? right : Math.floor(Math.random() * 4) })); }
  if (c.gameId === 'bat-song') {
    if (d.stage === 'clue' && d.pair && !d.clue) { const [a, b] = d.pair, t = d.target; later(rand(4000, 8000), () => send({ stage: 'clue', clue: t < 15 ? `cực ${a}` : t < 40 ? `hơi ${a}` : t <= 60 ? 'lưng chừng ở giữa' : t <= 85 ? `hơi ${b}` : `cực ${b}` })); }
    if (d.stage === 'guess' && !live.mine) { const goal = secret.sheets?.[d.giver]?.target; later(rand(4000, 14000), () => send({ stage: 'guess', pos: Math.max(0, Math.min(100, Math.round(goal + rand(-22, 22)))) })); }
  }
  if (c.gameId === 'color-hunt') later(rand(9000, 30000), async () => { const rgb = d.rgb.map((v) => Math.max(0, Math.min(255, Math.round(v + rand(-35, 35))))); await send({ rgb, photo: fakePhoto(rgb) }); return send({ done: true }); });
  if (c.gameId === 'khac-mau') later(rand(18000, 24000), () => send({ score: Math.floor(rand(5, 14)), ms: Math.round(rand(12000, 17000)) }));
  if (c.gameId === 'nho-day') later(rand(15000, 40000), () => send({ score: Math.floor(rand(3, 9)), ms: Math.round(rand(9000, 15000)), over: true }));
  if (c.gameId === 'tap-so') { const ms = rand(16000, 32000); later(ms, () => send({ ms })); }
  if (c.gameId === 'gan-nhat') later(rand(5000, 11000), () => send(String(Math.max(1, Math.round(secret.answer * rand(.6, 1.5))))));
  if (c.gameId === 'doc-vi') { const i = d.pairs.findIndex((_, k) => d.picks[k] == null); p.busy = ''; if (i >= 0 && !p.wait) { p.wait = true; setTimeout(() => { p.wait = false; }, 1500); later(rand(700, 1300), () => send({ stage: d.stage, i, v: Math.round(Math.random()) })); } }
  if (c.gameId === 'tam-su' && d.who === me) later(d.stage === 'draw' ? 1800 : rand(6000, 9000), () => send({ step: d.step, [d.stage === 'draw' ? 'draw' : 'next']: true }));
  if (c.gameId === 'that-thach') {
    const put = (more) => send({ step: d.step, ...more });
    if (d.stage === 'write') {
      if (d.mine) return;
      const todo = (WRITES[p.name] ?? []).filter(([, t]) => !p.wrote?.includes(t))[0]; p.busy = '';
      if (!p.wait) { p.wait = true; setTimeout(() => { p.wait = false; }, 2600); later(rand(900, 2200), () => { if (!todo) return put({ ready: true }); (p.wrote ??= []).push(todo[1]); return put({ kind: todo[0], add: todo[1] }); }); }
    }
    if (d.stage === 'pick' && d.who === me) later(rand(2000, 5000), () => put({ kind: Math.random() < .5 ? 'truth' : 'dare' }));
    if (d.stage === 'do' && d.who !== me) later(rand(4000, 9000), () => put({ vote: Math.random() < .8 ? 'yes' : 'no' }));
  }
  if (c.gameId === 'gian-diep' && d.alive.includes(me)) {
    const any = (list) => list[Math.floor(Math.random() * list.length)], put = (more) => () => send({ step: d.step, ...more });
    if (d.stage === 'word' || d.stage === 'talk') later(rand(2500, 8000), put({}));
    if (d.stage === 'turn' && d.speaker === me) later(rand(3000, 6000), put({ clue: any(VAGUE.filter((t) => !d.clues.some((x) => x.text === t))) }));
    if (d.stage === 'vote') later(rand(2500, 8000), put({ who: d.duel ? any(['same', 'diff']) : secret.spies.some((id) => id !== me && d.alive.includes(id)) && Math.random() < .5 ? secret.spies.find((id) => id !== me && d.alive.includes(id)) : any(d.alive.filter((id) => id !== me)) }));
  }
  if (c.gameId === 'ma-soi' && d.alive.includes(me)) {
    const stage = d.stage + d.night, others = d.alive.filter((id) => id !== me && !d.pack?.includes(id)), any = (list) => list[Math.floor(Math.random() * list.length)];
    const packPick = Object.values(d.packPicks ?? {}).find(Boolean); // wolves follow each other
    const wolf = Object.keys(d.seen ?? {}).find((id) => d.seen[id] && d.alive.includes(id));
    if (d.stage === 'night') { if (d.mine && (!d.packPicks || d.mine === packPick)) return; later(rand(2000, 6000), () => send({ stage, who: packPick ?? any(others.filter((id) => id !== d.lastGuarded)) })); }
    else if (d.stage === 'vote') later(rand(2000, 9000), () => send({ stage, who: wolf ?? any([...others, 'none']) }));
    else if (d.stage === 'witch' && d.role === 'witch') later(4000, () => send({ stage, heal: !!(d.heal && d.victim) }));
    else if (['role', 'day'].includes(d.stage)) later(rand(2000, 7000), () => send({ stage }));
  }
  if (c.gameId === 'that-bia') {
    if (d.stage === 'write') { if (!d.wrote.includes(me)) later(rand(1500, 4000), () => send({ yes: FACTS[p.name][0], no: FACTS[p.name][1] })); return; }
    d.facts.forEach((_, i) => { if (!d.marks[i]) later(2000 + i * 1500, () => send({ i, truth: Math.random() < .5, who: d.people[Math.floor(Math.random() * d.people.length)] })); });
    // Leave the last word to you when you are on the same team.
    if (!live.teams[live.unit].includes(phones[0].app.view.me)) later(14000, () => send({ done: true }));
  }
}
// Two people only: the other four leave the room, and come back when the box is cleared.
const two = document.getElementById('two');
two.onchange = async () => {
  two.disabled = true;
  document.body.classList.toggle('two', two.checked);
  if (phones.slice(2).some((p) => p.el.classList.contains('on'))) show(phones[0]);
  for (const p of phones.slice(2)) {
    const seat = p.storage.get('seat');
    if (two.checked && seat) { await api({ op: 'act', ...seat, action: { type: 'leave' } }).catch(() => {}); p.storage.set('seat', null); }
    if (!two.checked && !seat) p.storage.set('seat', { code, token: (await api({ op: 'join', code, name: p.name })).token });
  }
  everyone(); two.disabled = false;
};
setInterval(() => { if (auto.checked) phones.slice(1).filter((p) => p.storage.get('seat')).forEach(robot); }, 400);
