import { describe, expect, it } from 'vitest';
import { adjustForContrast, applyFixers, contrastRatio, FIX_RULES, humanize, parseColor, type FixRule } from '../../src/tools/a11yFixers.js';

const fix = (html: string, rules: readonly FixRule[] = FIX_RULES, jsx = false) => applyFixers(html, rules, jsx);

describe('contrast maths (WCAG relative luminance)', () => {
  it('matches known ratios', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 2); // #777 just fails 4.5
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBe(1);
  });
  it('parses hex, short hex, rgb() and names', () => {
    expect(parseColor('#abc')).toEqual([170, 187, 204]);
    expect(parseColor('#A0B1C2')).toEqual([160, 177, 194]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
    expect(parseColor('white')).toEqual([255, 255, 255]);
    expect(parseColor('var(--x)')).toBeUndefined();
  });
  it('darkens on light backgrounds and lightens on dark ones until 4.5:1', () => {
    const onWhite = adjustForContrast([170, 170, 170], [255, 255, 255]);
    expect(contrastRatio(onWhite, [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
    const onBlack = adjustForContrast([80, 80, 80], [0, 0, 0]);
    expect(contrastRatio(onBlack, [0, 0, 0])).toBeGreaterThanOrEqual(4.5);
    expect(onBlack[0]).toBeGreaterThan(80);
  });
});

describe('humanize', () => {
  it('turns file and field names into words', () => {
    expect(humanize('stadium-night_2x.jpg')).toBe('Stadium night');
    expect(humanize('searchQuery')).toBe('Search query');
    expect(humanize('')).toBe('');
  });
});

describe('HTML fixers', () => {
  it('adds lang and a title taken from the h1', () => {
    const r = fix('<html><head><meta charset="utf-8"></head><body><h1>My <em>Page</em></h1></body></html>', ['html-has-lang', 'document-title']);
    expect(r.text).toContain('<html lang="en">');
    expect(r.text).toContain('<title>My Page</title>');
    expect(r.changes.map((c) => c.rule)).toEqual(['html-has-lang', 'document-title']);
  });
  it('fills an empty title and leaves an existing lang alone', () => {
    const r = fix('<html lang="vi"><head><title> </title></head><body></body></html>', ['html-has-lang', 'document-title']);
    expect(r.text).toContain('lang="vi"');
    expect(r.text).toContain('<title>Untitled page</title>');
  });
  it('adds alt to images but not to decorative or already-described ones', () => {
    const r = fix('<img src="/img/team-photo.png"><img src="a.png" alt=""><img src="b.png" role="presentation">', ['image-alt']);
    expect(r.text).toBe('<img alt="Team photo" src="/img/team-photo.png"><img src="a.png" alt=""><img src="b.png" role="presentation">');
  });
  it('names icon-only buttons from title, class hints or a flagged generic name', () => {
    const html = '<button title="Close dialog"><svg></svg></button><button class="icon-menu"><i></i></button><button><span></span></button><button>Save</button>';
    const r = fix(html, ['button-name']);
    expect(r.text).toContain('<button aria-label="Close dialog" title="Close dialog">');
    expect(r.text).toContain('<button aria-label="Menu" class="icon-menu">');
    expect(r.text).toContain('<button aria-label="Button"><span></span></button>');
    expect(r.text).toContain('<button>Save</button>');
    expect(r.changes[2]?.description).toContain('generic name');
  });
  it('labels unlabeled fields and leaves labelled ones alone', () => {
    const html = [
      '<label for="e">Email</label><input id="e" type="email">',
      '<label>Name <input name="fullName"></label>',
      '<input type="search" placeholder="Search posts">',
      '<input type="hidden" name="csrf"><input type="submit" value="Go">',
      '<select name="favouriteTeam"><option>A</option></select>',
      '<textarea aria-label="Comment"></textarea>',
    ].join('\n');
    const r = fix(html, ['label']);
    expect(r.changes.map((c) => c.description)).toEqual([
      'Added aria-label="Search posts" to <input> (a visible <label> is better if there is room)',
      'Added aria-label="Favourite team" to <select> (a visible <label> is better if there is room)',
    ]);
  });
  it('repairs heading levels, including closing tags', () => {
    const r = fix('<h2>A</h2><h4>B</h4><h4>C</h4><h2>D</h2><h5>E</h5>', ['heading-order']);
    expect(r.text).toBe('<h1>A</h1><h2>B</h2><h2>C</h2><h2>D</h2><h3>E</h3>');
  });
  it('fixes low-contrast colours in inline styles and <style> rules', () => {
    const html = '<style>.a { color: #bbb; } .b { color: #fff; background: #ffeb3b; } .ok { color: #222; }</style><p style="color: #999">x</p>';
    const r = fix(html, ['color-contrast']);
    expect(r.changes).toHaveLength(3);
    expect(r.text).toContain('.ok { color: #222; }');
    for (const c of r.changes) expect(c.description).toMatch(/-> (4\.[5-9]|[5-9]\.|1\d\.)/);
  });
  it('is idempotent and leaves accessible pages untouched', () => {
    const broken = '<html><head></head><body><h3>X</h3><img src="a.png"><button><svg></svg></button><input name="q"><p style="color:#ccc">y</p></body></html>';
    const once = fix(broken);
    expect(once.changes.length).toBeGreaterThan(0);
    const twice = fix(once.text);
    expect(twice.changes).toEqual([]);
    expect(twice.text).toBe(once.text);
  });
});

describe('JSX fixers', () => {
  it('uses className and htmlFor and skips document-level rules', () => {
    const jsx = [
      'export function Feed() {',
      '  return (<main>',
      '    <h2>Feed</h2>',
      '    <button className="btn icon-delete" onClick={remove}><TrashIcon /></button>',
      '    <label htmlFor="q">Search</label><input id="q" />',
      '    <input name="newComment" />',
      '    <img src={avatarUrl} />',
      '  </main>);',
      '}',
    ].join('\n');
    const r = fix(jsx, FIX_RULES, true);
    expect(r.text).toContain('<button aria-label="Delete" className="btn icon-delete"');
    expect(r.text).toContain('<input aria-label="New comment" name="newComment" />');
    expect(r.text).toContain('<label htmlFor="q">Search</label><input id="q" />');
    expect(r.text).toContain('<h1>Feed</h1>');
    expect(r.text).toContain('<img alt="Image" src={avatarUrl} />');
    expect(r.changes.some((c) => c.rule === 'html-has-lang' || c.rule === 'document-title')).toBe(false);
  });
});
