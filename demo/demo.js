// Several phones on one page, sharing a room in memory. Not part of the website.
import { mount } from '../public/app.js';
import { createService } from '../lib/service.js';
import { memoryStore } from '../lib/store-memory.js';

const NAMES = ['Bạn', 'Minh', 'Lan', 'Huy', 'Tú', 'Mai'];
const store = memoryStore();
const service = createService(store);
const row = document.querySelector('.row'), nav = document.querySelector('nav'), auto = document.getElementById('auto');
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
function show(phone) { for (const p of phones) { p.el.classList.toggle('on', p === phone); p.tab.setAttribute('aria-pressed', p === phone); } }
show(phones[0]);

const host = await api({ op: 'create', name: NAMES[0] });
const code = host.view.code;
phones[0].storage.set('seat', { code, token: host.token });
for (const p of phones.slice(1)) p.storage.set('seat', { code, token: (await api({ op: 'join', code, name: p.name })).token });
const everyone = () => phones.forEach((p) => p.app?.look());
for (const p of phones) p.app = mount(p.el, { api, storage: p.storage, onNews: () => setTimeout(everyone, 30) });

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
  if (!data?.drawers || !phones.slice(1).some((p) => Object.values(data.drawers).includes(p.app.view.me))) return;
  data.word = Object.keys(DRAWINGS)[(live.n - 1) % 3];
  await store.save(code, row.version, row.state);
}
async function robot(p) {
  const v = p.app.view, c = v?.current, live = c?.live;
  if (!live) { p.busy = ''; return; }
  if (c.gameId === 've-doan' && live.phase === 'ready') return stageDrawing(live);
  if (live.phase !== 'play' || !live.playing) return;
  const d = live.data, me = v.me, seat = p.storage.get('seat');
  const key = [c.gameId, live.n, v.step, d.stage, d.team, d.on, d.k, d.night, JSON.stringify(d.packPicks ?? 0)].join();
  if (p.busy === key) return; p.busy = key;
  const send = (value) => (auto.checked ? api({ op: 'act', ...seat, action: { type: 'input', n: live.n, value } }) : Promise.reject());
  const secret = (await store.get(code)).state.current?.live?.data ?? {};
  if (c.gameId === 'nhin-hinh') later(rand(9000, 26000), () => send(secret.answer));
  if (c.gameId === 'phan-xa') later(d.wait + rand(260, 650), () => send({ ms: rand(240, 600) }));
  if (c.gameId === 'dung-giay') later(d.target, () => send({ ms: d.target + rand(-900, 900) }));
  if (c.gameId === 'so-doc-nhat') later(rand(1500, 6000), () => send(1 + Math.floor(Math.random() * d.top)));
  if (c.gameId === 'co-bay') later(rand(6000, 24000), () => send({ score: Math.floor(rand(0, 7)), ms: Math.round(rand(2000, 9000)) }));
  if (c.gameId === 'doan-chu') {
    if (d.guesser === me && !d.on) later(1800, () => send({ go: true }));
    else if (d.on && live.unit === d.team && d.guesser !== me) later(rand(2500, 6000), () => send({ k: d.k, hit: Math.random() < .75 }));
  }
  if (c.gameId === 've-doan') {
    if (d.word) { let t = 800; for (const line of DRAWINGS[secret.word] ?? []) { later(t, () => send({ lines: [line] })); t += rand(700, 1500); } }
    else later(rand(12000, 24000), () => send(secret.word));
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
setInterval(() => { if (auto.checked) phones.slice(1).forEach(robot); }, 400);
