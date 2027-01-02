// What the finder needs to know about each game, in the order it is shown.
// time = seconds for one round. test/room.test.mjs checks this against lib/games.
// calm: nobody wins, so there is nothing to set about points or penalties.
// card: a card game with its own points, so the host sets only how many hands to play.
// options: what the host can choose before starting, the first one is the default.
export const CATALOG = [
  { id: 'tien-len', type: 'hosted', min: 2, max: 6, time: 300, card: true },
  { id: 'poker', type: 'hosted', min: 2, max: 9, time: 180, card: true },
  { id: 'blackjack', type: 'hosted', min: 2, max: 12, time: 60, card: true },
  { id: 'toi-la-ai', type: 'solo', min: 2, max: 12, time: 130, options: ['mix', 'star', 'hero', 'animal', 'job'] },
  { id: 'khoai-nong', type: 'solo', min: 2, max: 12, time: 45, options: ['mix', 'food', 'vietnam', 'life', 'world', 'party'] },
  { id: 'guessing', type: 'solo', min: 2, max: 12, time: 75, options: ['mix', 'artist', 'song', 'dish', 'film', 'game'] },
  { id: 'tam-su', type: 'hosted', min: 2, max: 12, time: 600, calm: true, options: ['mix', 'light', 'close', 'deep'] },
  { id: 'bat-song', type: 'solo', min: 2, max: 12, time: 100 },
  { id: 'color-hunt', type: 'solo', min: 2, max: 12, time: 60 },
  { id: 'nhin-hinh', type: 'solo', min: 2, max: 12, time: 25 },
  { id: 'doan-chu', type: 'team', min: 2, max: 12, time: 70 },
  { id: 'that-bia', type: 'team', min: 2, max: 12, time: 330 },
  { id: 've-doan', type: 'team', min: 2, max: 12, time: 60 },
  { id: 'co-bay', type: 'solo', min: 2, max: 12, time: 30 },
  { id: 'doc-vi', type: 'solo', min: 2, max: 12, time: 90 },
  { id: 'gan-nhat', type: 'solo', min: 2, max: 12, time: 20 },
  { id: 'khac-mau', type: 'solo', min: 2, max: 12, time: 25 },
  { id: 'nho-day', type: 'solo', min: 2, max: 12, time: 60 },
  { id: 'tap-so', type: 'solo', min: 2, max: 12, time: 45 },
  { id: 'phan-xa', type: 'solo', min: 2, max: 12, time: 9 },
  { id: 'dung-giay', type: 'solo', min: 2, max: 12, time: 15 },
  { id: 'so-doc-nhat', type: 'solo', min: 2, max: 12, time: 20 },
  { id: 'that-thach', type: 'hosted', min: 2, max: 12, time: 480, options: ['both', 'truth'] },
  { id: 'gian-diep', type: 'hosted', min: 2, max: 12, time: 300 },
  { id: 'ma-soi', type: 'hosted', min: 2, max: 12, time: 900 },
];
