// A QR code as one SVG path. Made on the phone: the room link is not sent to anyone.
import qrcode from './vendor/qrcode.js';

let last = {};
export function qr(text, label) {
  if (last.text === text) return last.svg;
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let path = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  last = { text, svg: `<svg class="qr" viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="${label}"><path fill="#fff" d="M-4-4h${n + 8}v${n + 8}h-${n + 8}z"/><path d="${path}"/></svg>` };
  return last.svg;
}
