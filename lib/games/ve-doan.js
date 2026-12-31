// Draw and guess. Two ways to play:
// Teams: every team gets the same word, one member draws, the rest guess.
// Two or three people (teams of one): everyone draws a different word at the same time, then
// everyone guesses the next person's drawing.
// Only the drawers' phones receive the word, and a drawing goes only to those who may see it.
import { rankBy } from './rank.js';
import { rotate } from './rotate.js';
import { DRAW } from '../../data/party-words.js';
import { plain } from '../text.js';

const MAX_NUMBERS = 6000; // per team, so a room stays small
const DUEL_DRAW = 40000, DUEL_GUESS = 45000;
const lost = ({ data, teams }, here) => !data.duel && Object.keys(teams).find((t) => !here.has(data.drawers[t]) && teams[t].some((id) => here.has(id)));
const next = (teams, t) => { const all = Object.keys(teams); return all[(all.indexOf(t) + 1) % all.length]; };
const teamOf = (teams, id) => Object.keys(teams).find((t) => teams[t].includes(id));

export default {
  type: 'team',
  min: 2, max: 12, seconds: 60,
  begin({ teams, used, turns, rng }) {
    const word = () => { const w = rng.pick(DRAW.filter((x) => !used.includes(x))); used.push(w); return w; };
    const each = (fn) => Object.fromEntries(Object.entries(teams).map(([t, ids]) => [t, fn(ids)]));
    const duel = Object.values(teams).every((ids) => ids.length === 1), same = duel ? null : word();
    return { duel, stage: duel ? 'draw' : undefined, from: 0, ready: [], words: each(() => same ?? word()), drawers: each((ids) => rotate(ids, turns)), lines: each(() => []) };
  },
  view({ data, teams }, id, at) {
    const team = teamOf(teams, id);
    if (data.stage === 'guess') { const t = next(teams, team); return { stage: 'guess', drawer: data.drawers[t], lines: data.lines[t] }; }
    return {
      drawer: data.drawers[team], lines: data.lines[team] ?? [], word: id === data.drawers[team] ? data.words[team] : undefined,
      ...(data.duel && { stage: 'draw', ready: data.ready.includes(id), turnEndsIn: DUEL_DRAW - at, turnLength: DUEL_DRAW }),
    };
  },
  input({ live: { data, teams }, id, unit, value, at, fail }) {
    if (id === data.drawers[unit] && data.stage !== 'guess') {
      if (value?.ready && data.duel) { if (!data.ready.includes(id)) data.ready.push(id); return; }
      if (value?.clear) { data.lines[unit] = []; return; }
      const lines = value?.lines;
      if (!Array.isArray(lines) || !lines.every((l) => Array.isArray(l) && l.length >= 3 && l.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000))) fail('bad_action');
      if (data.lines[unit].flat().length + lines.flat().length > MAX_NUMBERS) fail('draw_full');
      data.lines[unit].push(...lines);
      return;
    }
    const word = data.words[data.duel ? next(teams, unit) : unit];
    if (plain(value) !== plain(word)) fail('guess_wrong');
    return { at: at - data.from, by: id };
  },
  // A drawer who leaves is replaced by a teammate. In a duel the drawing time ends here.
  stepDue: (live, here, at) => (live.data.stage === 'draw' ? at >= DUEL_DRAW || live.ids.every((id) => !here.has(id) || live.data.ready.includes(id)) : !!lost(live, here)),
  step(live, here, { at }) {
    const { data } = live;
    if (data.stage === 'draw') { Object.assign(data, { stage: 'guess', from: at }); live.endsAt = live.startsAt + at + DUEL_GUESS; return; }
    const t = lost(live, here);
    data.drawers[t] = live.teams[t].find((id) => here.has(id));
  },
  order: (live, teams) => rankBy(teams, (t) => live.inputs[t]?.at),
  reveal: ({ data, inputs }) => ({ duel: data.duel, words: data.words, drawers: data.drawers, lines: data.lines, answers: inputs }),
};
