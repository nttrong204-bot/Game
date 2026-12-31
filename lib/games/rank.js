// Lowest score first, equal scores share a place, no score comes last together.
export function rankBy(ids, score) {
  const groups = new Map();
  for (const id of ids) {
    const s = score(id) ?? Infinity;
    groups.set(s, [...(groups.get(s) ?? []), id]);
  }
  return [...groups].sort((a, b) => a[0] - b[0]).map((g) => g[1]);
}
