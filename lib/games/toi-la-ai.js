// Who Am I: in turns everyone holds their own phone on their forehead. It shows who they are, the others give
// clues or answer questions, and they guess as many as they can before the time is up.
//
// The holder's phone gets its names for the turn at once and notices by itself when it is tilted, so the next
// name never waits for the network. It sends its whole list of results each time, so a lost message does no harm.
// If tilting does not work (no sensor, or not allowed), "tilt" is false and the others tap instead.
import { rankBy } from './rank.js';
import { NAMES } from '../../data/who-names.js';

const LIFT = 4000; // from the tap until the phone is on the forehead
const IDLE = 60000, OFF = 25000; // who does not start, or whose phone is off, misses the turn
const LATE = 1500; // the last result may still be on its way
const DECK = 40;
const THEMES = Object.keys(NAMES);
const turnOf = (n) => (n <= 4 ? 60000 : n <= 8 ? 45000 : 30000);
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function deal(d, used, rng) {
  const all = d.theme === 'mix' ? THEMES.flatMap((t) => NAMES[t]) : NAMES[d.theme];
  const fresh = all.filter((n) => !used.includes(n));
  // Names come back only when the new ones run out, the ones seen longest ago first.
  return [...shuffle(fresh, rng), ...used.filter((n) => all.includes(n))].slice(0, DECK);
}
const hitsOf = (x) => x?.cards.filter((c) => c.hit).length ?? 0;

export default {
  type: 'solo',
  helpers: true, // the others tap for the holder, also after their own turn
  min: 2, max: 12, seconds: 1800, // safety stop only
  time: (n) => n * 65,
  options: ['mix', ...THEMES],
  begin({ ids, option, rng }) {
    const queue = shuffle(ids, rng);
    return { theme: option, length: turnOf(ids.length), who: queue.shift(), queue, step: 0, since: 0, from: null, tilt: false, deck: [], log: [], last: null };
  },
  stepDue({ data: d }, here, at, members) {
    if (!d.who) return false;
    if (!members.has(d.who)) return true;
    if (d.from === null) return at >= d.since + (here.has(d.who) ? IDLE : OFF);
    return at >= d.from + d.length + LATE || d.log.length >= d.deck.length;
  },
  step(live, here, { at, used }) {
    const d = live.data, cards = d.log.map((hit, i) => ({ name: d.deck[i], hit: !!hit }));
    for (const name of d.deck.slice(0, d.log.length + 1)) { const i = used.indexOf(name); if (i >= 0) used.splice(i, 1); used.push(name); }
    live.inputs[d.who] = { cards };
    Object.assign(d, { last: { id: d.who, cards, missed: d.from === null }, who: d.queue.shift() ?? null, step: d.step + 1, since: at, from: null, deck: [], log: [] });
  },
  view({ data: d }, id, at) {
    const on = d.from !== null, mine = id === d.who;
    return {
      step: d.step, who: d.who, next: d.queue[0] ?? null, on, tilt: d.tilt, k: d.log.length, hits: d.log.filter(Boolean).length, last: d.last,
      turnLength: d.length, turnEndsIn: on ? d.from + d.length - at : null, startsIn: on ? d.from - at : null,
      ...(on && mine && { deck: d.deck, log: d.log }),
    };
  },
  input({ live: { data: d }, id, value, used, rng, at, fail }) {
    if (!d.who || value?.step !== d.step) fail('too_late');
    const mine = id === d.who;
    if (value.go) {
      if (!mine || d.from !== null) fail('bad_action');
      Object.assign(d, { from: at + LIFT, tilt: value.tilt === true, deck: deal(d, used, rng) });
      return;
    }
    if (d.from === null) fail('too_late');
    if (value.tilt === false) { d.tilt = false; return; }
    if (at < d.from) fail('too_late');
    if (Array.isArray(value.log)) {
      if (!mine) fail('bad_action');
      if (d.tilt && value.log.length > d.log.length) d.log = value.log.slice(0, d.deck.length).map((x) => (x ? 1 : 0));
      return;
    }
    // k stops two people tapping for the same name.
    if (mine || d.tilt) fail('bad_action');
    if (value.k !== d.log.length) fail('too_late');
    d.log.push(value.hit ? 1 : 0);
  },
  order: (live, ids) => rankBy(ids, (id) => -hitsOf(live.inputs[id])),
  reveal: (live) => ({ answers: live.inputs }),
};
