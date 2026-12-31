// Two people: the higher number wins, unless the other is exactly one lower. Three or more:
// Lowest unique number: pick a number nobody else picks. The lowest one wins.
export default {
  type: 'solo',
  min: 2, max: 12, seconds: 20,
  begin: ({ ids }) => ({ duel: ids.length === 2, top: ids.length === 2 ? 5 : ids.length + 2 }),
  view: (live) => ({ top: live.data.top, duel: live.data.duel }),
  input({ live, value, fail }) {
    if (!Number.isInteger(value) || value < 1 || value > live.data.top) fail('bad_action');
    return { pick: value };
  },
  order(live, ids) {
    const pick = (id) => live.inputs[id]?.pick;
    if (live.data.duel) {
      const [a, b] = ids, x = pick(a) ?? 0, y = pick(b) ?? 0;
      if (!b || x === y) return [ids];
      const aWins = !y || (x && (Math.abs(x - y) === 1 ? x < y : x > y));
      return aWins ? [[a], [b]] : [[b], [a]];
    }
    const alone = ids.filter((id) => pick(id) && ids.filter((o) => pick(o) === pick(id)).length === 1);
    return [...alone.sort((a, b) => pick(a) - pick(b)).map((id) => [id]), ids.filter((id) => !alone.includes(id))];
  },
  reveal: (live) => ({ duel: live.data.duel, answers: live.inputs }),
};
