import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/auth/AuthProvider';
import { Feed } from '../src/components/Feed';
import { FeedProvider } from '../src/state/feed';

const post = (n: number, track: 'A' | 'B', authorUid: string) => ({
  _id: `65f00000000000000000000${n}`,
  authorUid,
  username: `Người ${n}`,
  caption: `Bài số ${n}`,
  mediaUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg',
  track,
  clientRequestId: `${n}1111111-1111-4111-8111-111111111111`,
  createdAt: `2026-12-24T1${n}:00:00.000Z`,
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('bảng tin', () => {
  it('lọc theo chủ đề, và chỉ bài của mình có nút Sửa/Xoá', async () => {
    sessionStorage.setItem('s3t-stub-user', '1');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([post(2, 'A', 'sv-uit-01'), post(1, 'B', 'nguoi-khac')])));
    render(
      <AuthProvider>
        <FeedProvider>
          <Feed />
        </FeedProvider>
      </AuthProvider>,
    );
    expect(await screen.findAllByRole('article')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Sửa' })).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Man Dan FC' }));
    expect(screen.getByRole('button', { name: 'Man Dan FC' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  });
});
