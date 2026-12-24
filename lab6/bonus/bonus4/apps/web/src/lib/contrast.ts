// Tính tỉ lệ tương phản theo công thức WCAG 2.x. AA yêu cầu chữ thường >= 4.5:1, viền focus và ô nhập >= 3:1.
function channel(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error('Màu phải là hex RGB hợp lệ');
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const left = luminance(a), right = luminance(b);
  const hi = Math.max(left, right), lo = Math.min(left, right);
  return (hi + 0.05) / (lo + 0.05);
}
