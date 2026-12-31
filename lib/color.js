// How alike two colours look, 0 to 100. Compared in CIELAB, which is closer to the eye than RGB.
const lab = (rgb) => {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; });
  const f = (t) => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
export const alike = (a, b) => { const p = lab(a), q = lab(b); return Math.max(0, Math.round(100 - Math.hypot(...p.map((v, i) => v - q[i])))); };
