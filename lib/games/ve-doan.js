// Draw and guess, in teams: every team gets the same word, one member draws, the rest guess.
// Only the drawers' phones receive the word, and a drawing goes to its own team only.
import { rankBy } from './rank.js';
import { rotate } from './rotate.js';
import { DRAW } from '../../data/party-words.js';
import { plain } from '../text.js';

const MAX_NUMBERS = 6000; // per team, so a room stays small
const lost = ({ data, teams }, here) => Object.keys(teams).find((t) => !here.has(data.drawers[t]) && teams[t].some((id) => here.has(id)));

export default {
  type: 'team',
  min: 4, max: 12, seconds: 60,
  begin({ teams, used, turns, rng }) {
    const word = rng.pick(DRAW.filter((w) => !used.includes(w)));
    used.push(word);
    const each = (fn) => Object.fromEntries(Object.entries(teams).map(([t, ids]) => [t, fn(ids)]));
    return { word, drawers: each((ids) => rotate(ids, turns)), lines: each(() => []) };
  },
  view({ data, teams }, id) {
    const team = Object.keys(teams).find((t) => teams[t].includes(id));
    return { drawer: data.drawers[team], lines: data.lines[team] ?? [], word: id === data.drawers[team] ? data.word : undefined };
  },
  input({ live: { data }, id, unit, value, at, fail }) {
    if (id === data.drawers[unit]) {
      if (value?.clear) { data.lines[unit] = []; return; }
      const lines = value?.lines;
      if (!Array.isArray(lines) || !lines.every((l) => Array.isArray(l) && l.length >= 3 && l.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000))) fail('bad_action');
      if (data.lines[unit].flat().length + lines.flat().length > MAX_NUMBERS) fail('draw_full');
      data.lines[unit].push(...lines);
      return;
    }
    if (plain(value) !== plain(data.word)) fail('guess_wrong');
    return { at, by: id };
  },
  // A drawer who leaves is replaced by a teammate.
  stepDue: (live, here) => !!lost(live, here),
  step(live, here) { const t = lost(live, here); live.data.drawers[t] = live.teams[t].find((id) => here.has(id)); },
  order: (live, teams) => rankBy(teams, (t) => live.inputs[t]?.at),
  reveal: (live) => ({ word: live.data.word, drawers: live.data.drawers, lines: live.data.lines, answers: live.inputs }),
};
