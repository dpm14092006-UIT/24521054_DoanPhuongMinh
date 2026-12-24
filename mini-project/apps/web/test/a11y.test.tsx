import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders, routes } from '../src/App';

// Dữ liệu API giả (stub) để dựng từng trang trong jsdom.
const now = '2026-12-24T10:00:00.000Z';
const DATA: Record<string, unknown> = {
  '/api/v2/posts': [
    { _id: '65f000000000000000000001', authorUid: 'u1', username: 'Sinh viên thử', caption: 'Ảnh mẫu', mediaUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg', track: 'B', clientRequestId: '11111111-1111-4111-8111-111111111111', createdAt: now },
  ],
  '/api/v2/petitions/kien-nghi-mau': { _id: 'kien-nghi-mau', title: 'Kiến nghị mẫu (dữ liệu thử)', count: 12, goal: 1000 },
  '/api/v2/dossiers': [{ _id: 'ho-so-mau-1', title: 'Hồ sơ mẫu 1', summary: 'Tóm tắt mẫu', isSample: true }],
  '/api/v2/dossiers/ho-so-mau-1': {
    _id: 'ho-so-mau-1', title: 'Hồ sơ mẫu 1', summary: 'Tóm tắt mẫu', isSample: true, petitionId: 'kien-nghi-mau',
    sections: [{ heading: 'Bối cảnh', body: 'Nội dung', sourceNote: 'Nội dung mẫu' }],
  },
  '/api/v2/streak/Man%20Dan%20FC': {
    team: 'Man Dan FC', isSample: true,
    matches: [{ round: 1, opponent: 'Đội A', goalsFor: 0, goalsAgainst: 1, playedAt: '2026-10-04' }],
    table: [
      { team: 'Đội A', played: 1, points: 3, goalDiff: 1 },
      { team: 'Man Dan FC', played: 1, points: 0, goalDiff: -1 },
      { team: 'Đội B', played: 1, points: 0, goalDiff: -2 },
    ],
    reactions: [{ _id: 'r1', author: 'Fan', text: 'Cố lên', createdAt: now }],
  },
  '/api/v2/reels': [{ _id: 'reel1', title: 'Reel mẫu', videoUrl: '/media/reel-mau.webm', posterUrl: '/media/reel-mau.webp', isSample: true, createdAt: now }],
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const path = new URL(url).pathname;
    return path in DATA ? Response.json(DATA[path]) : Response.json({ error: 'không có' }, { status: 404 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function audit(path: string, heading: RegExp) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<AppProviders><RouterProvider router={router} /></AppProviders>);
  await screen.findByRole('heading', { level: 1, name: heading });
  await new Promise((r) => setTimeout(r, 50));
  // jsdom không tính được màu nên tắt color-contrast ở đây (tương phản kiểm bằng scripts/contrast.mjs và Lighthouse)
  const res = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return res.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}

describe('axe WCAG 2.2 AA trên từng trang (jsdom)', () => {
  it.each([
    ['/', /S3T Pulse/],
    ['/dossier', /Hồ sơ cộng đồng/],
    ['/dossier/ho-so-mau-1', /Hồ sơ mẫu 1/],
    ['/man-dan', /Man Dan Crisis Tracker/],
    ['/reels', /Reels/],
    ['/agent', /AI agent và WebMCP/],
    ['/khong-co', /Không tìm thấy trang/],
  ])('%s không có lỗi axe', async (path, heading) => {
    expect(await audit(path, heading)).toEqual([]);
  });

  it('có skip link, landmark main và nav có tên', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<AppProviders><RouterProvider router={router} /></AppProviders>);
    expect(screen.getByRole('link', { name: 'Bỏ qua tới nội dung chính' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBeInTheDocument();
  });

  it('Man Dan: chuỗi thua và khoảng cách tới đội áp chót tính đúng', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/man-dan'] });
    render(<AppProviders><RouterProvider router={router} /></AppProviders>);
    expect(await screen.findByText('1 trận')).toBeInTheDocument();
    expect(screen.getByText('2/3')).toBeInTheDocument();
    expect(screen.getAllByText('Nội dung mẫu.').length).toBeGreaterThan(0);
  });
});

it('kiểm chứng bộ kiểm tra: trang có ảnh thiếu alt và nút không tên thì axe phải báo lỗi', async () => {
  // Dựng bằng innerHTML vì ESLint jsx-a11y (đúng ra) không cho viết JSX sai như vậy
  document.body.innerHTML = '<main><img src="/x.png"><button type="button"></button></main>';
  const res = await axe.run(document.body, { runOnly: { type: 'tag', values: ['wcag2a'] } });
  expect(res.violations.map((v) => v.id).sort()).toEqual(['button-name', 'image-alt']);
});
