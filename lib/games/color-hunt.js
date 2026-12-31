// Color Hunt: find something of the given colour and photograph it. The closest colour wins.
// The phone reads the colour and sends a thumbnail; the full photo never leaves the phone.
// Thumbnails are shown to the room after the round and dropped when the next round ends.
import { rankBy } from './rank.js';
import { alike } from '../color.js';
import { COLORS } from '../../data/colors.js';

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

export default {
  type: 'solo',
  min: 2, max: 12, seconds: 60,
  untilTime: true,
  finished: (live, ids) => ids.every((id) => live.inputs[id]?.done),
  begin({ used, rng }) {
    let left = COLORS.filter((c) => !used.includes(c.name));
    if (!left.length) { used.length = 0; left = COLORS; }
    const color = rng.pick(left);
    used.push(color.name);
    return color;
  },
  view: ({ data }) => ({ name: data.name, rgb: data.rgb }),
  input({ live, before, value, fail }) {
    if (before?.done) fail('too_late');
    if (value?.done) return before ? { ...before, done: true } : { score: null, done: true };
    const { rgb, photo } = value ?? {};
    if (!Array.isArray(rgb) || rgb.length !== 3 || !rgb.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) fail('bad_action');
    if (typeof photo !== 'string' || photo.length > 12000 || !PHOTO.test(photo)) fail('bad_action');
    const shot = { score: alike(rgb, live.data.rgb), rgb, photo };
    return !before || shot.score > before.score ? { ...shot, last: shot.score } : { ...before, last: shot.score };
  },
  order: (live, ids) => rankBy(ids, (id) => { const s = live.inputs[id]?.score; return s == null ? undefined : -s; }),
  reveal: ({ data, inputs }) => ({ name: data.name, rgb: data.rgb, answers: inputs }),
};
