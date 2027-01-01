// The only door to a room. The website, the local server and the demo all use it.
import { createRoom, addPlayer, act, tick, touch, awayIn, isDue, phaseOf, viewFor, RoomError } from './room.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const SEEN_MS = 10000; // how often a phone that only watches is noted down as present
const pick = (n, letters) => {
  let out = '';
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) {
    if (b < 256 - (256 % letters.length) && out.length < n) out += letters[b % letters.length];
  }
  return out;
};
const err = (code) => { throw new RoomError(code); };
export const cleanCode = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

const rng = { int: (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n, pick: (list) => list[rng.int(list.length)] };

export function createService(store, { clock = Date.now } = {}) {
  // Read, change, save. If another phone saved in between, do it again on the new state.
  async function change(code, fn) {
    for (let i = 0; i < 20; i++) {
      const row = await store.get(code) ?? err('no_room');
      const out = fn(row.state);
      row.state.rev = row.version + 1; // what phones compare; noting that a phone is present leaves it alone
      if (await store.save(code, row.version, row.state)) return { out, room: row.state };
      await new Promise((r) => setTimeout(r, 15 + Math.random() * 30 * (i + 1)));
    }
    err('busy');
  }
  const seat = (room, token) => room.players.find((p) => !p.left && token && p.token === token) ?? err('no_seat');
  // A round starts, and a phone goes silent, without anyone saving, so both are part of the version.
  const stamp = (room, now) => `${room.rev}.${phaseOf(room, now)}.${awayIn(room, now).join('-')}`;
  const reply = (room, id) => { const now = clock(); return { version: stamp(room, now), view: viewFor(room, id, now) }; };

  return {
    async create({ name }) {
      await store.cleanup?.();
      const token = pick(32, ALPHABET);
      for (let i = 0; i < 6; i++) {
        const room = createRoom(pick(4, ALPHABET));
        room.rev = 1;
        const me = addPlayer(room, name, token, clock());
        if (await store.insert(room.code, room)) return { token, ...reply(room, me.id) };
      }
      err('busy');
    },
    async join({ code, name }) {
      const token = pick(32, ALPHABET);
      const r = await change(cleanCode(code), (room) => addPlayer(room, name, token, clock()).id);
      return { token, ...reply(r.room, r.out) };
    },
    async view({ code, token, since }) {
      code = cleanCode(code);
      const now = clock();
      const row = await store.get(code) ?? err('no_room');
      let room = row.state;
      room.rev ??= row.version;
      const { id, seen } = seat(room, token);
      touch(room, id, now);
      if (isDue(room, now)) ({ room } = await change(code, (r) => { touch(r, seat(r, token).id, now); tick(r, now, rng); }));
      else if (now - (seen ?? 0) > SEEN_MS) await store.save(code, row.version, room); // lost to another phone: the next question tries again
      return stamp(room, now) === since ? { same: true } : reply(room, id);
    },
    async act({ code, token, action }) {
      const now = clock(); // when it arrived, however long saving takes
      const r = await change(cleanCode(code), (room) => { const { id } = seat(room, token); act(room, id, action, { now, rng }); tick(room, now, rng); return id; });
      return action.type === 'leave' ? { left: true } : reply(r.room, r.out);
    },
  };
}

// Shared by the Vercel function and the local server.
export async function handle(service, body) {
  const op = body?.op;
  if (!['create', 'join', 'view', 'act'].includes(op)) return [400, { error: 'bad_action' }];
  try {
    return [200, await service[op](body)];
  } catch (e) {
    if (e instanceof RoomError) return [e.code === 'busy' ? 503 : 400, { error: e.code }];
    console.error(e);
    return [500, { error: 'server' }];
  }
}
