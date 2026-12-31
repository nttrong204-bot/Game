// The players: one round, buck-toothed animal in twelve costumes. All drawn here, no image files.
// Each costume: [colour for bars and backgrounds, clothes, hat or things in front].
const FUR = '#e99a2c', DARK = '#a9602c', FOOT = '#dd7029', INK = '#33203a';
const top = (fill, y = 68) => `<path d="M24 ${y}H80V92q0 8-8 8H24z" fill="${fill}"/>`;
const COSTUMES = [
  // nón lá
  ['#7a4a2b', top('#8a5636') + '<path d="M44 68h28v32H44z" fill="#ffd5a5"/><path d="M24 74h20v26H24zM68 74h12v18q0 8-8 8h-4z" fill="#6d4228"/>',
    '<path d="M52 2 94 37q-42 10-84 0z" fill="#f3e0b0"/><path d="M52 2 94 37q-14 4-28 5z" fill="#e0c588"/><path d="M36 15q16 5 32 0M23 26q29 8 58 0" fill="none" stroke="#c9a968" stroke-width="2"/><path d="M27 38q-2 26 14 30" fill="none" stroke="#c2392f" stroke-width="3"/>'],
  // pháp sư
  ['#36426b', top('#36426b') + '<path d="M52 72q18-4 28 0v20q0 8-8 8H56z" fill="#ffd5a5"/><path d="M24 68h56v5H24z" fill="#4d5d93"/>',
    '<path d="M28 33 46 1q14 0 12 12l16 19z" fill="#36426b"/><path d="M30 28q22-7 42-2l4 8H26z" fill="#6071a8"/><rect x="14" y="31" width="76" height="9" rx="4.5" fill="#36426b"/><path d="m53 13 2 4 5 .6-3.5 3.2 1 4.7-4.5-2.3-4.5 2.3 1-4.7L46 17.6l5-.6z" fill="#ffb81c"/>'],
  // đầu bếp
  ['#c2392f', top('#f4f1ea') + '<path d="M24 66h56v8q-28 8-56 0z" fill="#c2392f"/><g fill="#33203a"><circle cx="48" cy="83" r="2"/><circle cx="60" cy="83" r="2"/><circle cx="48" cy="92" r="2"/><circle cx="60" cy="92" r="2"/></g>',
    '<path d="M30 22a13 13 0 0 1 8-20 16 16 0 0 1 28 0 13 13 0 0 1 8 20v14H30z" fill="#f4f1ea"/><path d="M58 0q8 0 8 2a13 13 0 0 1 8 20v14H60z" fill="#dcd7ca"/><path d="M30 28h44v9H30z" fill="#dcd7ca"/>'],
  // cướp biển
  ['#5b3268', top('#1f7a86') + '<path d="M24 80h56v9H24z" fill="#7b3320"/><rect x="48" y="78" width="14" height="13" rx="2" fill="#ffb81c"/><rect x="52" y="82" width="6" height="5" fill="#7b3320"/>',
    '<path d="M42 44h13v7q-6 6-13 0z" fill="#33203a"/><path d="M24 40 80 45v3L24 43z" fill="#33203a"/><path d="M14 36Q16 6 52 6t38 30q-38-9-76 0z" fill="#5b3268"/><path d="M14 36q38-9 76 0" fill="none" stroke="#e3a23a" stroke-width="4"/><circle cx="52" cy="17" r="6" fill="#fff"/><path d="M48 20h8v6h-8z" fill="#fff"/><path d="M49 16h2v3h-2zM54 16h2v3h-2z" fill="#5b3268"/>'],
  // phi hành gia
  ['#5f87b8', top('#e8eef4') + '<rect x="42" y="76" width="24" height="14" rx="4" fill="#5f87b8"/><circle cx="49" cy="83" r="3" fill="#c2392f"/><circle cx="59" cy="83" r="3" fill="#ffb81c"/>',
    '<path fill-rule="evenodd" d="M20 50a32 36 0 0 1 64 0v14q0 6-6 6H26q-6 0-6-6zM32 50v10q0 5 5 5h34q5 0 5-5V50a22 24 0 0 0-44 0z" fill="#e8eef4"/><path d="M64 33q8 5 8 15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/><path d="M50 14V4" stroke="#5f87b8" stroke-width="4"/><circle cx="50" cy="4" r="4" fill="#c2392f"/>'],
  // ếch
  ['#2f9e44', top('#2f9e44', 64) + '<ellipse cx="58" cy="83" rx="15" ry="13" fill="#8ce08a"/>',
    '<path fill-rule="evenodd" d="M24 66V48a28 28 0 0 1 56 0v18zM36 47v11q0 7 7 7h27q6 0 6-7V47q-1-11-20-11t-20 11z" fill="#2f9e44"/><circle cx="36" cy="20" r="11" fill="#2f9e44"/><circle cx="68" cy="20" r="11" fill="#2f9e44"/><circle cx="37" cy="19" r="7" fill="#fff"/><circle cx="69" cy="19" r="7" fill="#fff"/><circle cx="39" cy="19" r="3.5" fill="#33203a"/><circle cx="71" cy="19" r="3.5" fill="#33203a"/>'],
  // ninja
  ['#463a55', top('#463a55', 60) + '<path d="M24 80h56v7H24z" fill="#c2392f"/><path d="M40 60 58 80 74 60z" fill="#2f2740"/>',
    '<path d="M24 41V48a28 28 0 0 1 56 0V41a28 28 0 0 0-56 0z" fill="#463a55"/><path d="M24 47a28 28 0 0 1 56 0l-2-7H26z" fill="#463a55"/><path d="M24 36q28-10 56 0v6q-28-8-56 0z" fill="#c2392f"/><path d="M24 36 6 28l5 10-9 5 22 0z" fill="#9c2820"/>'],
  // cao bồi
  ['#8a3f24', top('#36426b') + '<path d="M44 74h24v26H44z" fill="#f4f1ea"/><path d="M24 64h56L55 84z" fill="#c2392f"/><path d="m73 78 2 4 4 .5-3 3 .7 4.5-3.7-2-3.7 2 .7-4.5-3-3 4-.5z" fill="#ffb81c"/>',
    '<path d="M6 26q4 10 24 6Q32 4 44 6q8 4 16 0 14-2 16 26 18 4 20-8 6 20-20 20H26Q4 44 6 26z" fill="#8a3f24"/><path d="M30 30q22 7 46 0l.500 6q-24 7-47 0z" fill="#5d2614"/>'],
  // nhà vua
  ['#9c2c50', top('#9c2c50') + '<path d="M24 66h56v9H24z" fill="#fff"/><g fill="#33203a"><circle cx="34" cy="70" r="1.8"/><circle cx="48" cy="71" r="1.8"/><circle cx="62" cy="70" r="1.8"/><circle cx="74" cy="71" r="1.8"/></g><path d="M50 75h14v25H50z" fill="#ffb81c"/>',
    '<path d="M28 34 24 8l14 11L52 2l14 17L80 8l-4 26z" fill="#ffb81c"/><path d="M52 2l14 17L80 8l-4 26H60z" fill="#e39a10"/><circle cx="52" cy="25" r="4" fill="#c2392f"/><circle cx="37" cy="27" r="3" fill="#1f7a86"/><circle cx="67" cy="27" r="3" fill="#1f7a86"/>'],
  // thợ lặn
  ['#1f7a86', top('#1b4a5a') + '<path d="M24 78h56v6H24z" fill="#ffb81c"/>',
    '<rect x="37" y="37" width="42" height="21" rx="9" fill="#a9e2ea" opacity=".55"/><rect x="37" y="37" width="42" height="21" rx="9" fill="none" stroke="#1f7a86" stroke-width="5"/><path d="M24 44h13v6H24z" fill="#1b4a5a"/><path d="M86 62V14" stroke="#ffb81c" stroke-width="7" stroke-linecap="round"/><path d="M86 22v-8" stroke="#c2392f" stroke-width="7" stroke-linecap="round"/><path d="M86 62q0 8-14 5" fill="none" stroke="#ffb81c" stroke-width="5"/>'],
  // áo dài, khăn đóng
  ['#d9822b', top('#1c5fa8') + '<path d="M54 68v32" stroke="#ffcf5c" stroke-width="3"/><g fill="#ffcf5c"><circle cx="38" cy="83" r="5"/><circle cx="69" cy="85" r="5"/></g><g fill="#1c5fa8"><circle cx="38" cy="83" r="2"/><circle cx="69" cy="85" r="2"/></g><path d="M42 64h26v7H42z" fill="#ffcf5c"/>',
    '<path d="M24 32q0-20 28-20t28 20q0 8-4 7-24-9-48 0-4 1-4-7z" fill="#1c5fa8"/><path d="M26 28q26-12 52 0M29 21q23-10 46 0" fill="none" stroke="#ffcf5c" stroke-width="3"/>'],
  // cầu thủ
  ['#8f4aa8', top('#ffc21a') + '<path d="M24 88h56v4q0 8-8 8H24z" fill="#8f4aa8"/><path d="M47 73h9v13h-4V77h-5z" fill="#8f4aa8"/>',
    '<circle cx="30" cy="25" r="8" fill="#a9602c"/><circle cx="74" cy="25" r="8" fill="#a9602c"/><path d="M25 40q3-10 9-14h36q6 5 9 14z" fill="#8f4aa8"/><circle cx="88" cy="90" r="11" fill="#fff" stroke="#33203a" stroke-width="2"/><path d="m88 84 5 4-2 6h-6l-2-6z" fill="#33203a"/>'],
];

export const COUNT = COSTUMES.length;
export const tintOf = (n) => COSTUMES[n % COUNT][0];
export function critter(n) {
  const [, clothes, hat] = COSTUMES[n % COUNT];
  return `<svg class="critter" viewBox="0 0 104 108" aria-hidden="true"><ellipse cx="17" cy="70" rx="12" ry="25" transform="rotate(10 17 70)" fill="${DARK}"/><circle cx="71" cy="99" r="8" fill="${FOOT}"/><path d="M24 100V48a28 28 0 0 1 56 0v44q0 8-8 8z" fill="${FUR}"/><ellipse cx="58" cy="84" rx="15" ry="13" fill="#ffd5a5"/>${clothes}<circle cx="33" cy="99" r="8.5" fill="${FUR}"/><circle cx="52" cy="99" r="8.5" fill="${FUR}"/><path d="M41 41q5-4 9-1M64 40q5-3 9 1" fill="none" stroke="${DARK}" stroke-width="3" stroke-linecap="round"/><g fill="${INK}"><ellipse cx="47" cy="49" rx="3.5" ry="4.8"/><ellipse cx="69" cy="49" rx="3.5" ry="4.8"/></g><path d="M54 60h4.5v6.5H55q-1 0-1-1zM58.5 60H63v5.5q0 1-1 1h-3.5z" fill="#fff"/><ellipse cx="53" cy="57" rx="7" ry="5" fill="#ffe9c4"/><ellipse cx="64" cy="57" rx="7" ry="5" fill="#ffe9c4"/><path d="M52 51q6.5-3 13 0-1 6-6.5 6T52 51z" fill="#8a4a22"/>${hat}</svg>`;
}
export const TEAM_TINT = { t0: '#c2392f', t1: '#1c5fa8', t2: '#6d3f9c' };
export const flag = (team) => `<svg class="critter" viewBox="0 0 104 108" aria-hidden="true"><path d="M24 8v94" stroke="#8a5636" stroke-width="9" stroke-linecap="round"/><path d="M28 12h66L78 35l16 23H28z" fill="${TEAM_TINT[team]}"/><path d="M28 47h58l8 11H28z" fill="#000" opacity=".18"/></svg>`;
