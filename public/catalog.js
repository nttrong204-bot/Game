// What the finder needs to know about each game, in the order it is shown.
// time = seconds for one round. test/room.test.mjs checks this against lib/games.
export const CATALOG = [
  { id: 'nhin-hinh', type: 'solo', min: 2, max: 12, time: 40 },
  { id: 'doan-chu', type: 'team', min: 4, max: 12, time: 70 },
  { id: 'that-bia', type: 'team', min: 4, max: 12, time: 90 },
  { id: 've-doan', type: 'team', min: 4, max: 12, time: 60 },
  { id: 'co-bay', type: 'solo', min: 2, max: 12, time: 30 },
  { id: 'ma-soi', type: 'hosted', min: 5, max: 12, time: 900 },
  { id: 'phan-xa', type: 'solo', min: 2, max: 12, time: 9 },
  { id: 'dung-giay', type: 'solo', min: 2, max: 12, time: 15 },
  { id: 'so-doc-nhat', type: 'solo', min: 3, max: 12, time: 20 },
];
