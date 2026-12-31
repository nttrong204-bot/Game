// Colours to hunt for. Everyday things should come in them.
export const COLORS = [
  ['đỏ', 200, 45, 40], ['đỏ đô', 123, 31, 45], ['cam', 236, 122, 28], ['vàng', 242, 200, 32], ['xanh lá', 63, 145, 66], ['xanh rêu', 107, 111, 53],
  ['xanh ngọc', 42, 169, 160], ['xanh da trời', 95, 180, 229], ['xanh dương', 36, 86, 168], ['tím', 122, 74, 158], ['hồng', 238, 143, 176],
  ['nâu', 122, 75, 42], ['be', 217, 195, 160], ['xám', 138, 141, 145], ['đen', 30, 30, 32], ['trắng', 244, 244, 242],
].map(([name, ...rgb]) => ({ name, rgb }));
