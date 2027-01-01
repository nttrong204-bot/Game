// Two lies, three truths, in teams. Everyone writes three true things and two false ones about
// themselves. Each team then sees another team's statements, mixed and without names, marks them
// true or false, and can say whose they are for a bonus.
// Statements stay in the room and are deleted with it. Who wrote what is sent only at the reveal.
import { rankBy } from './rank.js';

export const POINTS = { truth: 1, person: 2 };
const TRUE_COUNT = 3, FALSE_COUNT = 2, SHOWN = 5, WRITE = 240000, GUESS = 90000;
const shuffle = (list, rng) => { for (let i = list.length - 1; i > 0; i--) { const j = rng.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
const writers = (live, here) => live.ids.filter((id) => here.has(id));
const target = (live, team) => { const t = Object.keys(live.teams); return t[(t.indexOf(team) + 1) % t.length]; };
// Whoever writes nothing gives those points away, so skipping never pays.
const missing = (data, team) => SHOWN - data.sheets[team].length;
// Naming the person counts only when there is more than one person to choose from.
const scoreOf = (data, team) => data.sheets[team].reduce((n, f, i) => {
  const m = data.marks[team][i] ?? {};
  return n + (m.truth === f.truth ? POINTS.truth : 0) + (data.many[team] && m.who === f.by ? POINTS.person : 0);
}, missing(data, team) * POINTS.truth);

export default {
  type: 'team',
  min: 2, max: 12, seconds: WRITE / 1000, // replaced by the guessing time once everyone has written
  time: () => (WRITE + GUESS) / 1000, // the first round, with writing
  // A team with too few unseen statements left writes new ones. Whoever skipped is asked again only when alone in the team.
  begin({ teams, store }) {
    const fresh = (id) => store[id].some((f) => !f.shown);
    const wrote = Object.values(teams).flatMap((ids) => {
      const have = ids.filter((id) => store[id]);
      const enough = have.flatMap((id) => store[id]).filter((f) => !f.shown).length >= SHOWN;
      return have.filter((id) => enough || (!store[id].length && ids.length > 1) || fresh(id));
    });
    return { stage: 'write', wrote, sheets: null, marks: {}, many: {} };
  },
  view(live, id) {
    const { data, teams } = live, team = Object.keys(teams).find((t) => teams[t].includes(id));
    if (data.stage === 'write') return { stage: 'write', wrote: data.wrote, needTrue: TRUE_COUNT, needFalse: FALSE_COUNT };
    const other = team && target(live, team);
    return { stage: 'guess', team: other, people: teams[other] ?? [], facts: (data.sheets[team] ?? []).map((f) => f.text), marks: data.marks[team] ?? {}, free: data.sheets[team] ? missing(data, team) : 0 };
  },
  input({ live, id, unit, value, store, clean, fail }) {
    const { data } = live;
    if (data.stage === 'write') {
      if (data.wrote.includes(id)) fail('too_late');
      if (value?.skip) store[id] = [];
      else {
        const read = (list, n, truth) => {
          const out = (Array.isArray(list) ? list : []).slice(0, n).map((x) => clean(x, 100)).filter(Boolean);
          if (out.length < n) fail('facts_missing');
          return out.map((text) => ({ text, truth, by: id, shown: false }));
        };
        store[id] = [...read(value?.yes, TRUE_COUNT, true), ...read(value?.no, FALSE_COUNT, false)];
      }
      data.wrote.push(id);
      return;
    }
    if (value?.done) return { done: true };
    const fact = data.sheets[unit][value?.i];
    if (!fact) fail('bad_action');
    const mark = (data.marks[unit][value.i] ??= {});
    if (typeof value.truth === 'boolean') mark.truth = value.truth;
    if (live.teams[target(live, unit)].includes(value.who)) mark.who = value.who;
  },
  stepDue: (live, here, at) => live.data.stage === 'write' && (at >= WRITE || writers(live, here).every((id) => live.data.wrote.includes(id))),
  step(live, here, { at, store, rng }) {
    const { data } = live;
    data.stage = 'guess';
    data.sheets = {};
    for (const team of Object.keys(live.teams)) {
      const all = live.teams[target(live, team)].flatMap((id) => store[id] ?? []);
      let fresh = all.filter((f) => !f.shown);
      if (fresh.length < SHOWN) { all.forEach((f) => { f.shown = false; }); fresh = all; }
      const sheet = shuffle([...fresh], rng).slice(0, SHOWN);
      sheet.forEach((f) => { f.shown = true; });
      data.sheets[team] = sheet.map(({ text, truth, by }) => ({ text, truth, by }));
      data.marks[team] = {};
      data.many[team] = live.teams[target(live, team)].length > 1;
    }
    live.endsAt = live.startsAt + at + GUESS;
  },
  order: ({ data }, teams) => rankBy(teams, (t) => (data.sheets ? -scoreOf(data, t) : 0)),
  reveal: ({ data }) => ({
    scores: Object.fromEntries(Object.keys(data.sheets ?? {}).map((t) => [t, scoreOf(data, t)])),
    free: Object.fromEntries(Object.keys(data.sheets ?? {}).map((t) => [t, missing(data, t)])),
    sheets: Object.fromEntries(Object.entries(data.sheets ?? {}).map(([t, s]) => [t, s.map((f, i) => ({ ...f, mark: data.marks[t][i] ?? {} }))])),
  }),
};
