// Tính tỉ lệ tương phản WCAG 2.2 cho các cặp màu dùng trong apps/web/src/styles.css.
// Chữ thường cần ≥ 4.5:1, thành phần giao diện (viền, focus) cần ≥ 3:1.
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../apps/web/src/styles.css', import.meta.url), 'utf8');
const vars = Object.fromEntries([...css.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
const pairs = [
  ['fg', 'bg', 4.5, 'Chữ chính'],
  ['muted', 'bg', 4.5, 'Chữ phụ'],
  ['muted', 'surface', 4.5, 'Chữ phụ trên header'],
  ['primary', 'bg', 4.5, 'Link, nút viền'],
  ['primary-fg', 'primary', 4.5, 'Chữ trên nút chính'],
  ['error', 'bg', 4.5, 'Thông báo lỗi'],
  ['focus', 'bg', 3, 'Viền focus'],
  ['muted', 'bg', 3, 'Viền ô nhập'],
];
let fail = 0;
for (const [fg, bg, min, label] of pairs) {
  const r = ratio(vars[fg], vars[bg]);
  const ok = r >= min;
  if (!ok) fail++;
  console.log(`${ok ? '✅' : '❌'} ${label.padEnd(22)} ${vars[fg]} trên ${vars[bg]}  ${r.toFixed(2)}:1  (cần ≥ ${min}:1)`);
}
console.log(fail ? `\n${fail} cặp màu chưa đạt` : '\nTất cả cặp màu đạt WCAG 2.2 AA');
process.exit(fail ? 1 : 0);
