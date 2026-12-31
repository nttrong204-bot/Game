// Picks the team member who has had the fewest turns.
export function rotate(ids, turns) {
  const id = ids.reduce((a, b) => ((turns[b] ?? 0) < (turns[a] ?? 0) ? b : a));
  turns[id] = (turns[id] ?? 0) + 1;
  return id;
}
