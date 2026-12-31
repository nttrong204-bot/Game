# Party game hub (working name: Nhất Bét)

Short party games for a group in one place, each person on their own phone. In Vietnamese.
Friends open the link, type a room code, and are ranked first to last after every round.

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
| `public/screens.js` | the playing screen of each game |
| `public/catalog.js` | players and round time, used by the finder |
| `lib/games/` | the rules of each game, with how to add one in `index.js` |
| `data/` | picture puzzles, words to draw, words to guess |
| `lib/room.js`, `lib/score.js` | room, teams, rounds, ranking |
| `demo/` | the six-phone demo page, not part of the website |

`npm test` checks the rules.

## Good to know

- Phones ask the server for news every 0.7 to 1.5 seconds. That is simple and survives a locked screen.
- Each phone receives only its own secrets. Reaction, stopwatch and flying results are measured on the phone, so a determined cheater could fake those three.
- Rooms, including the true and false statements people write, are deleted three days after last use, when the next room is created.
- Point values and rules are a first version.
