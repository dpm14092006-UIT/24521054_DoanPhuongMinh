// Parser for Playwright's ARIA snapshot (YAML-like accessibility tree, e.g. `- button "Save"`), plus the
// checks the contract asks for: unlabeled buttons, missing form labels and broken heading structure.
// (page.accessibility.snapshot() from the slide was removed from Playwright; ariaSnapshot() replaces it.)

export interface AriaNode {
  role: string;
  name: string;
  attrs: Record<string, string>;
  depth: number;
  line: number;
}

export interface TreeViolation {
  id: string;
  impact: 'critical' | 'serious' | 'moderate' | 'minor';
  wcag: string[];
  description: string;
  targets: string[]; // human-readable node descriptions, e.g. `button (line 4)`
}

const LINE = /^(\s*)- ([a-z][a-z-]*)(?: "((?:[^"\\]|\\.)*)")?((?: \[[^\]]*\])*)(?::\s?(.*))?$/;

export function parseAriaSnapshot(snapshot: string): AriaNode[] {
  const nodes: AriaNode[] = [];
  snapshot.split(/\r?\n/).forEach((raw, i) => {
    const m = LINE.exec(raw);
    if (!m) return;
    const attrs: Record<string, string> = {};
    for (const a of (m[4] ?? '').matchAll(/\[([^\]=]+)(?:=([^\]]*))?\]/g)) {
      attrs[(a[1] ?? '').trim()] = (a[2] ?? 'true').trim();
    }
    // `- heading "Title" [level=1]` names the node in quotes; `- paragraph: text` carries inline text instead.
    const quoted = (m[3] ?? '').replace(/\\"/g, '"');
    nodes.push({ role: m[2] ?? '', name: quoted.trim(), attrs, depth: (m[1] ?? '').length, line: i + 1 });
  });
  return nodes;
}

const CONTROL_ROLES = new Set(['button', 'link', 'menuitem', 'tab', 'switch']);
const FIELD_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'spinbutton', 'slider', 'listbox']);

const where = (n: AriaNode) => `${n.role}${n.name ? ` "${n.name}"` : ''} (snapshot line ${n.line})`;

export function checkAriaTree(nodes: AriaNode[]): TreeViolation[] {
  const out: TreeViolation[] = [];
  const push = (v: Omit<TreeViolation, 'targets'>, hits: AriaNode[]) => {
    if (hits.length) out.push({ ...v, targets: hits.map(where) });
  };

  push(
    { id: 'unlabeled-control', impact: 'critical', wcag: ['4.1.2', '2.4.4'], description: 'Buttons and links must have an accessible name (text, aria-label or aria-labelledby).' },
    nodes.filter((n) => CONTROL_ROLES.has(n.role) && !n.name),
  );
  push(
    { id: 'missing-form-label', impact: 'critical', wcag: ['1.3.1', '3.3.2', '4.1.2'], description: 'Form fields must have a programmatic label (<label for>, aria-label or aria-labelledby).' },
    nodes.filter((n) => FIELD_ROLES.has(n.role) && !n.name),
  );
  push(
    { id: 'image-missing-alt', impact: 'critical', wcag: ['1.1.1'], description: 'Informative images must have alternative text (decorative images use alt="").' },
    nodes.filter((n) => n.role === 'img' && !n.name),
  );

  const headings = nodes.filter((n) => n.role === 'heading');
  push(
    { id: 'empty-heading', impact: 'moderate', wcag: ['2.4.6'], description: 'Headings must contain text that describes the section.' },
    headings.filter((h) => !h.name),
  );
  const levels = headings.map((h) => Number(h.attrs['level'] ?? '0')).filter((l) => l > 0);
  if (headings.length > 0 && !levels.includes(1)) {
    out.push({ id: 'missing-h1', impact: 'moderate', wcag: ['1.3.1', '2.4.6'], description: 'The page should have one level-1 heading that names it.', targets: [where(headings[0] as AriaNode)] });
  }
  const skips: AriaNode[] = [];
  let previous = 0;
  for (const h of headings) {
    const level = Number(h.attrs['level'] ?? '0');
    if (level === 0) continue;
    if (previous > 0 && level > previous + 1) skips.push(h);
    previous = level;
  }
  push(
    { id: 'heading-level-skip', impact: 'moderate', wcag: ['1.3.1'], description: 'Heading levels must not skip (for example h2 followed by h4).' },
    skips,
  );
  return out;
}
