// Draw and guess. Two ways to play:
// Teams: one member draws, the rest guess, as many words as they can in 60 seconds. Every team gets the same
// words in the same order. A right answer is a point; passing brings the next word and no point.
// Two or three people (teams of one): everyone draws a different word at the same time, then
// everyone guesses the next person's drawing.
// Only the drawers' phones receive the word, and a drawing goes only to those who may see it.
import { rankBy } from './rank.js';
import { rotate } from './rotate.js';
import { DRAW } from '../../data/party-words.js';
import { plain } from '../text.js';

const MAX_NUMBERS = 6000, KEPT = 4000; // numbers in the drawing at work, and in the finished ones kept for the end, per team. So a room stays small
const TIME = 60000, LIST = 30;
const DUEL_DRAW = 40000, DUEL_GUESS = 45000;
const lost = ({ data, teams }, here) => !data.duel && Object.keys(teams).find((t) => !here.has(data.drawers[t]) && teams[t].some((id) => here.has(id)));
const wordOf = (data, team) => (data.duel ? data.words[team] : data.list[data.k[team] % LIST]);
const over = ({ data, teams, inputs }, at) => !data.duel && at >= TIME && Object.keys(teams).some((t) => !inputs[t]);
// On to the next word, with a clean sheet.
function turn(data, team, hit, at) {
  const log = data.log[team], lines = data.lines[team], kept = log.reduce((n, x) => n + (x.lines?.flat().length ?? 0), 0);
  log.push({ word: wordOf(data, team), hit, ...(hit && lines.length && kept + lines.flat().length <= KEPT && { lines }) });
  data.lines[team] = []; data.k[team] += 1;
  if (hit) data.at[team] = at;
}
const hits = (data, team) => data.log[team].filter((x) => x.hit).length;
const next = (teams, t) => { const all = Object.keys(teams); return all[(all.indexOf(t) + 1) % all.length]; };
const teamOf = (teams, id) => Object.keys(teams).find((t) => teams[t].includes(id));

export default {
  type: 'team',
  min: 2, max: 12, seconds: TIME / 1000,
  begin({ teams, used, turns, rng }) {
    if (DRAW.length - used.length < LIST) used.length = 0;
    const word = () => { const w = rng.pick(DRAW.filter((x) => !used.includes(x))); used.push(w); return w; };
    const each = (fn) => Object.fromEntries(Object.entries(teams).map(([t, ids]) => [t, fn(ids)]));
    const duel = Object.values(teams).every((ids) => ids.length === 1);
    const team = duel ? { words: each(word) } : { list: Array.from({ length: LIST }, word), k: each(() => 0), log: each(() => []), at: {} };
    return { duel, stage: duel ? 'draw' : undefined, from: 0, ready: [], ...team, drawers: each((ids) => rotate(ids, turns)), lines: each(() => []) };
  },
  view({ data, teams }, id, at) {
    const team = teamOf(teams, id);
    if (data.stage === 'guess') { const t = next(teams, team); return { stage: 'guess', drawer: data.drawers[t], lines: data.lines[t] }; }
    return {
      drawer: data.drawers[team], lines: data.lines[team] ?? [], word: id === data.drawers[team] ? wordOf(data, team) : undefined,
      ...(!data.duel && { k: data.k[team], scores: Object.fromEntries(Object.keys(teams).map((t) => [t, hits(data, t)])) }),
      ...(data.duel && { stage: 'draw', ready: data.ready.includes(id), turnEndsIn: DUEL_DRAW - at, turnLength: DUEL_DRAW }),
    };
  },
  input({ live: { data, teams }, id, unit, value, at, fail }) {
    if (!data.duel && at >= TIME) fail('too_late');
    if (!data.duel && value?.pass) { if (value.k !== data.k[unit]) fail('too_late'); turn(data, unit, false, at); return; }
    if (id === data.drawers[unit] && data.stage !== 'guess') {
      if (!data.duel && value?.k !== data.k[unit]) return; // strokes for a word that is already over
      if (value?.ready && data.duel) { if (!data.ready.includes(id)) data.ready.push(id); return; }
      if (value?.clear) { data.lines[unit] = []; return; }
      const lines = value?.lines;
      if (!Array.isArray(lines) || !lines.every((l) => Array.isArray(l) && l.length >= 3 && l.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000))) fail('bad_action');
      if (data.lines[unit].flat().length + lines.flat().length > MAX_NUMBERS) fail('draw_full');
      data.lines[unit].push(...lines);
      return;
    }
    const word = wordOf(data, data.duel ? next(teams, unit) : unit);
    if (plain(value) !== plain(word)) fail('guess_wrong');
    if (!data.duel) { turn(data, unit, true, at); return; }
    return { at: at - data.from, by: id };
  },
  // A drawer who leaves is replaced by a teammate. In a duel the drawing time ends here.
  stepDue: (live, here, at) => (live.data.stage === 'draw' ? at >= DUEL_DRAW || live.ids.every((id) => !here.has(id) || live.data.ready.includes(id)) : over(live, at) || (at < TIME && !!lost(live, here))),
  step(live, here, { at, used }) {
    const { data } = live;
    if (data.stage === 'draw') { Object.assign(data, { stage: 'guess', from: at }); live.endsAt = live.startsAt + at + DUEL_GUESS; return; }
    if (over(live, at)) {
      const seen = Math.max(...Object.values(data.k)) + 1; // words nobody saw may come back
      for (const w of data.list.slice(seen)) used.splice(used.indexOf(w), 1);
      for (const t of Object.keys(live.teams)) live.inputs[t] = { hits: hits(data, t), at: data.at[t] ?? TIME };
      return;
    }
    const t = lost(live, here);
    data.drawers[t] = live.teams[t].find((id) => here.has(id));
  },
  order: (live, teams) => rankBy(teams, (t) => (live.data.duel ? live.inputs[t]?.at : -hits(live.data, t) * TIME * 2 + (live.data.at[t] ?? 0))), // as many words: who got there first
  reveal: ({ data, inputs }) => ({ duel: data.duel, drawers: data.drawers, answers: inputs, ...(data.duel ? { words: data.words, lines: data.lines } : { log: data.log }) }),
};
