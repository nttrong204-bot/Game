// Lowest unique number: pick a number nobody else picks. The lowest one wins.
export default {
  type: 'solo',
  min: 3, max: 12, seconds: 20,
  begin: ({ ids }) => ({ top: ids.length + 2 }),
  view: (live) => ({ top: live.data.top }),
  input({ live, value, fail }) {
    if (!Number.isInteger(value) || value < 1 || value > live.data.top) fail('bad_action');
    return { pick: value };
  },
  order(live, ids) {
    const pick = (id) => live.inputs[id]?.pick;
    const alone = ids.filter((id) => pick(id) && ids.filter((o) => pick(o) === pick(id)).length === 1);
    return [...alone.sort((a, b) => pick(a) - pick(b)).map((id) => [id]), ids.filter((id) => !alone.includes(id))];
  },
  reveal: (live) => ({ answers: live.inputs }),
};
