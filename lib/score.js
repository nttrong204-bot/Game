// Scoring: every round has a finishing order.
// `order` is a list of places, each a list of ids (two ids = a tie). In a team
// game the ids are teams, and every member gets what the team gets.
// One point for each player (or team) who finished behind you.

export function roundResult(order, who) {
  const total = order.flat().length;
  let ahead = 0;
  return order.flatMap((ids, i) => {
    const place = ahead + 1;
    ahead += ids.length;
    const last = order.length > 1 && i === order.length - 1;
    const penalty = order.length > 1 && (who === 'last' ? last : who === 'notFirst' ? i > 0 : false);
    return ids.map((id) => ({ id, place, last, penalty, points: total - ahead }));
  });
}

// sessions: [{ who, rounds: [{ order, teams: { t0: [playerId] } | null }] }]
// perPlayer: hand a team's result to its members, for a table across games.
// byPts: add up the card points each round carries (pts) instead of counting who finished behind.
export function standings(ids, sessions, perPlayer = false, byPts = false) {
  const rows = new Map(ids.map((id) => [id, { id, points: 0, firsts: 0, lasts: 0, penalties: 0, rounds: 0 }]));
  if (byPts) for (const s of sessions) for (const r of s.rounds) for (const [id, n] of Object.entries(r.pts ?? {})) if (rows.has(id)) rows.get(id).points += n;
  for (const s of sessions) for (const r of s.rounds) for (const x of roundResult(r.order, s.who)) {
    for (const id of perPlayer && r.teams ? r.teams[x.id] : [x.id]) {
      const row = rows.get(id);
      if (!row) continue;
      if (!byPts) row.points += x.points;
      row.rounds += 1;
      if (x.place === 1) row.firsts += 1;
      if (x.last) row.lasts += 1;
      if (x.penalty) row.penalties += 1;
    }
  }
  // Points, then most first places, then fewest last places.
  const cmp = (a, b) => b.points - a.points || b.firsts - a.firsts || a.lasts - b.lasts;
  const list = [...rows.values()].sort(cmp);
  list.forEach((row, i) => { row.rank = i && cmp(list[i - 1], row) === 0 ? list[i - 1].rank : i + 1; });
  return list;
}
