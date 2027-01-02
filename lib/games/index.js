// Every mini game's rules. To add one:
//   1. Copy a file in this folder, change it, and list it here.
//   2. Add its screen in public/screens.js (same id).
//   3. Add its name and rules in public/strings.vi.js (same id).
// A game is an object with:
// Team games also run with two or three people: then every team has one member.
//   type                       'solo': everyone against everyone. 'team': two or three teams.
//                              'hosted': the app is the host.
//   min, max, seconds          players it suits, longest time for one round
//   time(groups)               seconds one round really takes, if that depends on the number of teams
//   begin({ids,teams,used,turns,store,rng,last,past})  -> the round's data, kept on the server.
//                              last = the round before in this game, past = its tally() results so far
//   view(live, playerId, at)   what this phone may see of it while playing
//   input({live,before,id,unit,value,at,used,store,clean,fail})
//                              -> what to keep (undefined: nothing); at = ms since the start
//   order(live, units)         -> places, best first: [[id], [id, id], ...]
//   reveal(live)               what everyone sees afterwards
//   options                    optional: choices for the host, such as themes. begin() gets "option"
//   untilTime                  true: play to the end of the clock, answers can be improved
//   finished(live, units)      with untilTime: true when everyone has stopped early
//   calm                       true: no winner. The game stays out of points, penalties and rankings
//   tally(live)                optional, for card games: { playerId: points won or lost in this round }. The game then
//                              has a score table, and its ranking adds up these points. order() still gives the places
//   seats                      optional: how many can play at once. With more in the room, people take turns
//   helpers                    true: people may still send after their own team's result is in
//   stepDue(live, here, at, members) / step(live, here, {at,store,used,rng,members})
//                              for games that must move on by themselves inside a round.
//                              here = people whose phone is on, members = everyone who has not left
// "store" is an object the game keeps for as long as the room lives.
// "unit" is a player id in solo games and a team id ('t0') in team games.
import nhinHinh from './nhin-hinh.js';
import coBay from './co-bay.js';
import doanChu from './doan-chu.js';
import veDoan from './ve-doan.js';
import thatBia from './that-bia.js';
import maSoi from './ma-soi.js';
import gianDiep from './gian-diep.js';
import thatThach from './that-thach.js';
import phanXa from './phan-xa.js';
import dungGiay from './dung-giay.js';
import soDocNhat from './so-doc-nhat.js';
import colorHunt from './color-hunt.js';
import khacMau from './khac-mau.js';
import nhoDay from './nho-day.js';
import tapSo from './tap-so.js';
import ganNhat from './gan-nhat.js';
import docVi from './doc-vi.js';
import guessing from './guessing.js';
import batSong from './bat-song.js';
import tamSu from './tam-su.js';
import tienLen from './tien-len.js';
import blackjack from './blackjack.js';
import poker from './poker.js';
import toiLaAi from './toi-la-ai.js';
import khoaiNong from './khoai-nong.js';

export const GAMES = {
  'nhin-hinh': nhinHinh, 'doan-chu': doanChu, 'that-bia': thatBia, 'co-bay': coBay, 've-doan': veDoan,
  'ma-soi': maSoi, 'gian-diep': gianDiep, 'that-thach': thatThach, 'phan-xa': phanXa, 'dung-giay': dungGiay, 'so-doc-nhat': soDocNhat,
  'color-hunt': colorHunt, 'khac-mau': khacMau, 'nho-day': nhoDay, 'tap-so': tapSo, 'gan-nhat': ganNhat, 'doc-vi': docVi,
  guessing, 'bat-song': batSong, 'tam-su': tamSu,
  'tien-len': tienLen, blackjack, poker,
  'toi-la-ai': toiLaAi, 'khoai-nong': khoaiNong,
};
export const TYPES = ['solo', 'team', 'hosted'];
export const roundTime = (game, teams = 2) => game.time?.(teams) ?? game.seconds;
