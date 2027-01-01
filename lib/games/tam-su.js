// Deep Talk: a deck of questions. In turns everyone draws one card and answers it out loud.
// Nobody wins: "calm" keeps the game out of every ranking. One round: everyone has had one card.
//
// Stages: draw > talk for each person.
import { TALK } from '../../data/talk-cards.js';

const DRAW = 60000, TALKING = 900000, SWAPS = 2; // a card nobody draws comes by itself; a talk has all the time it needs
const LEVELS = Object.keys(TALK);
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function draw(d, used, rng) {
  let left = TALK[d.level].filter((t) => !used.includes(t));
  if (!left.length) { used.splice(0, used.length, ...used.filter((t) => !TALK[d.level].includes(t))); left = TALK[d.level].filter((t) => t !== d.card); }
  d.card = rng.pick(left); used.push(d.card); d.step += 1;
}
const enter = (d, stage, at) => Object.assign(d, { stage, step: d.step + 1, until: at + (stage === 'draw' ? DRAW : TALKING) });
function next(live, here, at) {
  const d = live.data;
  do d.who = d.queue.shift(); while (d.who && !here.has(d.who));
  Object.assign(d, { card: null, over: false, swaps: SWAPS });
  if (d.who) return void enter(d, 'draw', at);
  d.stage = 'end';
  for (const id of live.ids) live.inputs[id] = { ok: true };
}

export default {
  type: 'hosted', calm: true,
  min: 2, max: 12, seconds: 14400, // safety stop only
  time: () => 600,
  options: ['mix', ...LEVELS],
  // Mixed: the first round is light, the second closer, and from the third on deep.
  begin({ ids, turns, option, rng }) {
    turns.lap = (turns.lap ?? 0) + 1;
    const queue = shuffle(ids, rng);
    return { level: option === 'mix' ? LEVELS[Math.min(turns.lap, LEVELS.length) - 1] : option, who: queue.shift(), queue, stage: 'draw', step: 0, card: null, over: false, swaps: SWAPS, log: [], until: DRAW };
  },
  // While someone talks the phone may go dark, so only leaving the room ends their turn.
  stepDue: ({ data: d }, here, at, members) => d.stage !== 'end' && (d.over || at >= d.until || !(d.stage === 'talk' ? members : here).has(d.who)),
  step(live, here, { at, rng, used }) {
    const d = live.data;
    if (d.stage === 'draw' && here.has(d.who)) { draw(d, used, rng); return void enter(d, 'talk', at); }
    if (d.card) d.log.push({ id: d.who, text: d.card });
    next(live, here, at);
  },
  view: ({ data: d }, id) => ({ stage: d.stage, step: d.step, level: d.level, who: d.who, next: d.queue[0] ?? null, card: d.card, swaps: d.swaps, left: d.queue.length, on: false }),
  input({ live: { data: d }, id, host, value, used, rng, at, fail }) {
    if (value?.step !== d.step) fail('too_late');
    if (id !== d.who && !(host && value.next && d.stage === 'talk')) fail('bad_action'); // the host may move on for someone
    if (d.stage === 'draw' && value.draw) { draw(d, used, rng); enter(d, 'talk', at); return; }
    if (d.stage !== 'talk') fail('bad_action');
    if (value.next) { d.over = true; return; }
    if (!value.swap || !d.swaps) fail('bad_action');
    d.swaps -= 1; draw(d, used, rng);
  },
  order: (live, ids) => [ids],
  reveal: ({ data: d }) => ({ log: d.log, level: d.level }),
};
