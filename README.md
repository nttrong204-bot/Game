# Party game hub (working name: Nhất Bét)

Short party games for a group in one place, each person on their own phone. In Vietnamese.
Every game works from two people up. Friends open the link, type a room code, and are ranked first to last after every round.

## Try it on your own Wi-Fi

Needs [Node.js](https://nodejs.org) 20 or newer. No accounts.

    npm run dev

Open the first address on the computer. Friends on the same Wi-Fi open the second one. Rooms are gone when you stop it.

## Put it online

1. **GitHub**: put this folder in a repository.
2. **Supabase**: create a project. In SQL Editor, paste `supabase/schema.sql` and press Run. In Settings > API Keys, copy a secret key (`sb_secret_...`).
3. **Vercel**: import the repository. `vercel.json` already holds the build settings. Add two environment variables: `SUPABASE_URL` (`https://....supabase.co`) and `SUPABASE_SECRET_KEY`. Deploy.

The secret key belongs only in Vercel's settings, never in the code. A free Supabase project pauses after about a week without use, so open it the day before a party.

## Where things are

| Path | What |
| --- | --- |
| `public/strings.vi.js` | every word on screen and every game's rules |
| `public/critters.js` | the characters |
| `public/qr.js` | the QR code that brings a friend into the room |
| `askTeams`, `pickTeam`, `drawPhone` in `lib/room.js` | choosing your own team, and drawing one phone out of all |
| `data/talk-cards.js` | the questions of Deep Talk |
| `public/sound.js` | every sound effect (made from notes and noise, no files), and when it plays: `cues()` for what happens in the room, `ticks()` for the last seconds |
| `public/icons.js` | the colour and picture of each game. A new game needs a line here |
| `public/style.css` | the whole look; the colours are at the top |
| `THIRD-PARTY.md` | licences of the pictures and the confetti |
| `public/screens.js` | the playing screen of each game |
| `public/catalog.js` | players and round time, used by the finder |
| `lib/games/` | the rules of each game, with how to add one in `index.js` |
| `public/screens-more.js` | the same for Color Hunt and the newer games |
| `public/screens-who.js`, `data/who-names.js` | Who Am I: the phone on the forehead, and the names it shows |
| `public/screens-cards.js` | the same for Tiến Lên, Blackjack and Poker, with the drawing of a card |
| `lib/tien-len.js`, `public/tien-len.js` | what beats what in Tiến Lên. Two equal copies: change both, a test compares them |
| `data/` | picture puzzles, words, colours, number questions, choices, scales, the photo list, Guessing questions |
| `public/photos/` | photos for Guessing. Sources and licences: `PHOTO-CREDITS.md` |
| `lib/room.js`, `lib/score.js` | room, teams, rounds, ranking |
| `demo/` | the six-phone demo page, not part of the website |

`npm test` checks the rules.

## Good to know

- Phones ask the server for news every 0.7 to 1.5 seconds. That is simple and survives a locked screen.
- Each phone receives only its own secrets. Reaction, stopwatch and flying results are measured on the phone, so a determined cheater could fake those three.
- Color Hunt reads the colour on the phone and sends only a small thumbnail. It is dropped from the room when the next round ends or the game is closed.
- Rooms, including the true and false statements people write, are deleted three days after last use, when the next room is created.
- Point values and rules are a first version.

## Card games and the score table

Tiến Lên, Blackjack and Poker deal on the server. A phone gets its own cards only; for the others it gets how many there are. Points are for play only.

A game with `tally()` has a score table: points won or lost in each hand and their total (`lib/score.js`, shown by `sheet()` in `public/app.js`). In the ranking of the whole evening each hand counts by place, like any other round, so 1000 poker chips do not drown the rest.

Who is slow: a turn lasts 25 or 30 seconds, then the app passes, checks or folds. After a missed turn the next ones last 10 seconds until the person plays again. A phone that is off gets 5 seconds, so a closed phone holds nobody up. Whoever leaves in the middle of a hand folds (Poker), pays as if they had played nothing (Tiến Lên), or stands (Blackjack). Values are in `lib/games/turns.js` and at the top of each game.

Tiến Lên seats four and Poker nine. With more in the room, people take turns, and the others watch.

## Who Am I

The phone on the forehead reads its own tilt (`deviceorientation`): screen to the floor is right, screen to the ceiling is skip, upright shows the next name. iPhones allow this only on https and after the person agrees. Without it, the others tap Đúng or Bỏ qua on their phones; anyone can switch to that during a turn. Names are in `data/who-names.js`.

## Guessing

Questions are in `data/questions.js`, one line each: question, right answer, at least three wrong ones. `npm test` checks their form. Photo questions are made from `data/photos.js`.

The song theme holds the hits of 2026, because 2027 has no year list yet. To renew it, replace the lines under `song`, change `SONG_YEAR`, and change the label in `public/strings.vi.js` (a test keeps them equal).

Sources used: songs from [VnExpress](https://vnexpress.net/10-ca-khuc-noi-bat-trong-lang-nhac-viet-2026-5161514.html), [Kênh14](https://kenh14.vn/mv-nhieu-view-nhat-viet-nam-2026-top-1-bo-xa-ca-son-tung-m-tp-hieuthuhai-21526123018495463.chn) and [VOH](https://voh.com.vn/nhac/lan-song-xanh-2026-the-he-doc-ban-cong-bo-danh-sach-de-cu-688322.html); artists from [Znews](https://znews.vn/ten-that-cua-ca-si-viet-post1054147.html), [VTC News](https://vtcnews.vn/bi-mat-dang-sau-nghe-danh-cua-sao-viet-nguoi-vi-thich-kpop-nguoi-lai-vi-con-ar605308.html) and Toplist; dishes from Vinpearl and FPT Shop guides; films and games from Wikipedia's best-selling lists and FPT. Some well-known facts (film characters, for example) were written without a source.
