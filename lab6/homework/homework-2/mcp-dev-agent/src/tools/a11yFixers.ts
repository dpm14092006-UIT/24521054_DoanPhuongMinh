// Deterministic, idempotent source fixers for common WCAG 2.2 AA failures in HTML and JSX/TSX.
// Each fixer takes the file text and returns the new text plus a list of human-readable changes.
// They are conservative: when a fix needs a guess (a label text, a darker colour), the guess is named
// in the change list so the developer can judge it in the diff before approving.

export const FIX_RULES = ['html-has-lang', 'document-title', 'image-alt', 'button-name', 'label', 'heading-order', 'color-contrast'] as const;
export type FixRule = (typeof FIX_RULES)[number];

export interface Change {
  rule: FixRule | 'custom-edit';
  description: string;
}

interface FixOutput {
  text: string;
  changes: Change[];
}

type Fixer = (text: string, jsx: boolean) => FixOutput;

const hasAttr = (tag: string, name: string) => new RegExp(`\\s${name}\\s*=`, 'i').test(tag);
const attr = (tag: string, name: string): string | undefined => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\})`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
};
// Insert attributes right after the tag name: `<img src=..>` -> `<img alt="x" src=..>`.
const addAttr = (tag: string, name: string, value: string) => tag.replace(/^<([a-zA-Z][\w-]*)/, `<$1 ${name}="${escapeAttr(value)}"`);
const escapeAttr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// "user-avatar_2x.png" -> "User avatar"; "searchQuery" -> "Search query"
export function humanize(raw: string): string {
  const words = raw
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[@_-]?\d+x$/i, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

const stripTags = (html: string) => html.replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, '').replace(/&nbsp;/g, ' ').trim();

// 1.1.1: <html> needs a lang attribute.
const fixLang: Fixer = (text, jsx) => {
  if (jsx) return { text, changes: [] };
  const tag = /<html\b[^>]*>/i.exec(text)?.[0];
  if (tag === undefined || hasAttr(tag, 'lang')) return { text, changes: [] };
  return {
    text: text.replace(tag, addAttr(tag, 'lang', 'en')),
    changes: [{ rule: 'html-has-lang', description: 'Added lang="en" to <html> (change it if the page is not in English)' }],
  };
};

// 2.4.2: documents need a non-empty <title>.
const fixTitle: Fixer = (text, jsx) => {
  if (jsx || !/<head\b/i.test(text)) return { text, changes: [] };
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(text);
  const title = (h1 ? stripTags(h1[1] ?? '') : '') || 'Untitled page';
  const empty = /<title\b[^>]*>\s*<\/title>/i;
  if (empty.test(text)) {
    return { text: text.replace(empty, `<title>${title}</title>`), changes: [{ rule: 'document-title', description: `Filled the empty <title> with "${title}"` }] };
  }
  if (/<title\b/i.test(text)) return { text, changes: [] };
  const out = text.replace(/<head\b[^>]*>/i, (tag) => `${tag}\n    <title>${title}</title>`);
  return { text: out, changes: [{ rule: 'document-title', description: `Added <title>${title}</title>` }] };
};

// 1.1.1: every <img> needs alt (text from the file name; review it in the diff).
const fixImageAlt: Fixer = (text) => {
  const changes: Change[] = [];
  const out = text.replace(/<img\b[^>]*>/gi, (tag) => {
    if (hasAttr(tag, 'alt') || /role\s*=\s*["'](?:presentation|none)["']/i.test(tag) || hasAttr(tag, 'aria-label')) return tag;
    const src = attr(tag, 'src') ?? '';
    const alt = humanize(src.split(/[/?#]/).filter(Boolean).pop() ?? '') || 'Image';
    changes.push({ rule: 'image-alt', description: `Added alt="${alt}" to <img src="${src}"> (use alt="" if the image is decorative)` });
    return addAttr(tag, 'alt', alt);
  });
  return { text: out, changes };
};

const ICON_WORDS = ['search', 'close', 'menu', 'delete', 'remove', 'edit', 'save', 'cart', 'settings', 'share', 'like', 'play', 'pause', 'next', 'previous', 'back', 'download', 'upload', 'send', 'add', 'notifications', 'profile', 'home', 'logout'];

// 4.1.2: buttons without visible text need an accessible name.
const fixButtonName: Fixer = (text, jsx) => {
  const changes: Change[] = [];
  const out = text.replace(/(<button\b[^>]*>)([\s\S]*?)(<\/button>)/gi, (whole, open: string, inner: string, close: string) => {
    if (stripTags(inner) || hasAttr(open, 'aria-label') || hasAttr(open, 'aria-labelledby')) return whole;
    if (/<img\b[^>]*\salt\s*=\s*["'][^"']+["']/i.test(inner)) return whole;
    const hint = [attr(open, 'title'), attr(open, 'id'), attr(open, 'name'), attr(open, jsx ? 'className' : 'class'), inner].filter(Boolean).join(' ').toLowerCase();
    const word = ICON_WORDS.find((w) => hint.includes(w));
    const label = attr(open, 'title') ?? (word ? humanize(word) : 'Button');
    changes.push({ rule: 'button-name', description: `Added aria-label="${label}" to an icon-only <button>${word || attr(open, 'title') ? '' : ' (generic name: replace it with what the button does)'}` });
    return `${addAttr(open, 'aria-label', label)}${inner}${close}`;
  });
  return { text: out, changes };
};

// 1.3.1 / 3.3.2 / 4.1.2: form fields need a label.
const fixLabels: Fixer = (text, jsx) => {
  const changes: Change[] = [];
  const forAttr = jsx ? 'htmlFor' : 'for';
  const labelled = new Set([...text.matchAll(new RegExp(`<label\\b[^>]*\\s${forAttr}\\s*=\\s*["']([^"']+)["']`, 'gi'))].map((m) => m[1]));
  // Fields wrapped in <label>...</label> are labelled by their text.
  const wrapped = new Set<number>();
  for (const m of text.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/gi)) {
    for (let i = m.index; i < m.index + m[0].length; i++) wrapped.add(i);
  }
  const out = text.replace(/<(input|select|textarea)\b[^>]*>/gi, (tag: string, kind: string, offset: number) => {
    const type = (attr(tag, 'type') ?? 'text').toLowerCase();
    if (kind.toLowerCase() === 'input' && ['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return tag;
    if (hasAttr(tag, 'aria-label') || hasAttr(tag, 'aria-labelledby') || wrapped.has(offset)) return tag;
    const id = attr(tag, 'id');
    if (id && labelled.has(id)) return tag;
    const label = attr(tag, 'placeholder') ?? humanize(attr(tag, 'name') ?? id ?? '');
    const name = label || humanize(type) || 'Field';
    changes.push({ rule: 'label', description: `Added aria-label="${name}" to <${kind}${id ? ` id="${id}"` : ''}> (a visible <label> is better if there is room)` });
    return addAttr(tag, 'aria-label', name);
  });
  return { text: out, changes };
};

// 1.3.1: heading levels must start at h1 and not skip (h2 -> h4 becomes h2 -> h3).
const fixHeadings: Fixer = (text) => {
  const changes: Change[] = [];
  const found = [...text.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  if (found.length === 0) return { text, changes };
  const hasH1 = found.includes(1);
  // Outline stack: each heading nests under the nearest earlier heading with a smaller original level,
  // so siblings keep the same level and only the jumps are closed. Without any h1, the first heading becomes h1.
  const stack: { orig: number; next: number }[] = [];
  const target: number[] = found.map((level, i) => {
    const orig = i === 0 && !hasH1 ? 1 : level;
    while (stack.length > 0 && (stack[stack.length - 1]?.orig ?? 0) >= orig) stack.pop();
    const next = (stack[stack.length - 1]?.next ?? 0) + 1;
    stack.push({ orig, next });
    return next;
  });
  let index = 0;
  const out = text.replace(/<(\/?)h([1-6])\b/gi, (tag: string, slash: string, level: string) => {
    // Opening tags advance the index; closing tags reuse the level of the heading they close.
    if (slash) {
      const lvl = target[index - 1] ?? Number(level);
      return `</h${lvl}`;
    }
    const lvl = target[index] ?? Number(level);
    index += 1;
    if (lvl !== Number(level)) changes.push({ rule: 'heading-order', description: `Changed <h${level}> to <h${lvl}> so heading levels do not skip` });
    return `<h${lvl}`;
  });
  return { text: out, changes };
};

// --- 1.4.3 contrast (minimum 4.5:1 for normal text) ---

type Rgb = [number, number, number];

export function parseColor(value: string): Rgb | undefined {
  const v = value.trim().toLowerCase();
  const named: Record<string, Rgb> = { white: [255, 255, 255], black: [0, 0, 0] };
  if (named[v]) return named[v];
  const m = /^#([0-9a-f]{3})$/.exec(v);
  if (m?.[1]) return m[1].split('').map((c) => parseInt(c + c, 16)) as Rgb;
  const long = /^#([0-9a-f]{6})$/.exec(v)?.[1];
  if (long) return [0, 2, 4].map((i) => parseInt(long.slice(i, i + 2), 16)) as Rgb;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return undefined;
}

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: Rgb) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const toHex = (c: Rgb) => `#${c.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;

// Darken (on light backgrounds) or lighten (on dark ones) until the ratio reaches `min`.
export function adjustForContrast(fg: Rgb, bg: Rgb, min = 4.5): Rgb {
  const towards: Rgb = luminance(bg) > 0.18 ? [0, 0, 0] : [255, 255, 255];
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const c = fg.map((v, i) => v + (towards[i as 0 | 1 | 2] - v) * t) as Rgb;
    const rounded = c.map((n) => Math.round(n)) as Rgb;
    if (contrastRatio(rounded, bg) >= min) return rounded;
  }
  return towards;
}

const fixContrast: Fixer = (text) => {
  const changes: Change[] = [];
  // Works on declaration blocks: inline style="..." values and { ... } rule bodies in <style>.
  const fixBlock = (block: string): string => {
    const color = /(^|[;{\s])color\s*:\s*([^;}"']+)/i.exec(block);
    if (!color?.[2]) return block;
    const fg = parseColor(color[2]);
    const bgDecl = /background(?:-color)?\s*:\s*([^;}"']+)/i.exec(block);
    const bg = (bgDecl?.[1] ? parseColor(bgDecl[1]) : undefined) ?? [255, 255, 255];
    if (!fg || contrastRatio(fg, bg) >= 4.5) return block;
    const fixed = toHex(adjustForContrast(fg, bg));
    changes.push({
      rule: 'color-contrast',
      description: `Changed text colour ${color[2].trim()} to ${fixed} (contrast ${contrastRatio(fg, bg).toFixed(2)}:1 -> ${contrastRatio(parseColor(fixed) ?? fg, bg).toFixed(2)}:1 on ${toHex(bg)})`,
    });
    return block.replace(color[0], `${color[1] ?? ''}color: ${fixed}`);
  };
  let out = text.replace(/(\sstyle\s*=\s*")([^"]*)(")/gi, (_w, a: string, body: string, b: string) => `${a}${fixBlock(body)}${b}`);
  out = out.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_w, open: string, css: string, close: string) => {
    return `${open}${css.replace(/\{[^{}]*\}/g, (rule) => fixBlock(rule))}${close}`;
  });
  return { text: out, changes };
};

const FIXERS: Record<FixRule, Fixer> = {
  'html-has-lang': fixLang,
  'document-title': fixTitle,
  'image-alt': fixImageAlt,
  'button-name': fixButtonName,
  label: fixLabels,
  'heading-order': fixHeadings,
  'color-contrast': fixContrast,
};

export function applyFixers(text: string, rules: readonly FixRule[], jsx: boolean): FixOutput {
  let current = text;
  const changes: Change[] = [];
  for (const rule of FIX_RULES) {
    if (!rules.includes(rule)) continue;
    const r = FIXERS[rule](current, jsx);
    current = r.text;
    changes.push(...r.changes);
  }
  return { text: current, changes };
}
