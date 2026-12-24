import { act, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import { fakeApi, fakeAuth, fakeRealtime, makePost, renderWithServices } from './testUtils';
import { expectNoA11yViolations } from './axe';

describe('feed with Pusher delta sync', () => {
  it('renders the first page, then adds one card per new _id and ignores duplicates and junk', async () => {
    const rt = fakeRealtime();
    const api = fakeApi({ listPosts: vi.fn(async () => [makePost({ _id: '1'.repeat(24), caption: 'first' })]) });
    renderWithServices(<App />, { api, realtime: rt.factory });
    expect(await screen.findByText('first')).toBeInTheDocument();

    const fresh = makePost({ _id: '2'.repeat(24), caption: 'from pusher', createdAt: '2026-12-19T10:00:00.000Z' });
    act(() => {
      rt.emit('hw1-posts', 'inserted', fresh);
      rt.emit('hw1-posts', 'inserted', fresh); // duplicate delivery
      rt.emit('hw1-posts', 'inserted', { _id: 'bad', mediaUrl: 'nope' }); // fails Zod, ignored
    });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getAllByRole('article')[0]).toHaveTextContent('from pusher');

    act(() => rt.emit('hw1-posts', 'verified', { _id: '1'.repeat(24), verifyCount: 5 }));
    expect(screen.getByText('5 verifications')).toBeInTheDocument();
  });

  it('subscribes once per mount and cleans up everything (StrictMode double mount included)', async () => {
    const rt = fakeRealtime();
    const { unmount } = renderWithServices(
      <StrictMode>
        <App />
      </StrictMode>,
      { realtime: rt.factory },
    );
    await screen.findByText('No evidence posted yet.');
    // StrictMode mounts, unmounts and mounts again: one live posts + one live stories channel remain.
    const live = rt.calls.subscribe.length - rt.calls.unsubscribe.length;
    expect(live).toBe(2);
    unmount();
    expect(rt.calls.unsubscribe.length).toBe(rt.calls.subscribe.length);
    expect(rt.calls.disconnect).toBe(rt.calls.clients);
    expect(rt.listenerCount()).toBe(0);
  });

  it('shows an alert when the first load fails', async () => {
    const api = fakeApi({ listPosts: vi.fn(async () => Promise.reject(new Error('boom'))) });
    renderWithServices(<App />, { api });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the feed.');
  });

  it('verifies another user’s post through the API and updates aria-pressed', async () => {
    const api = fakeApi({ listPosts: vi.fn(async () => [makePost()]) });
    renderWithServices(<App />, { api, auth: fakeAuth({ uid: 'uid-alice', displayName: 'alice' }) });
    const button = await screen.findByRole('button', { name: 'Verify Evidence' });
    await act(async () => button.click());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Evidence Verified' })).toHaveAttribute('aria-pressed', 'true'));
    expect(api.verifyPost).toHaveBeenCalledWith(makePost()._id, true);
  });

  it('the whole page has no axe WCAG A/AA violations', async () => {
    const api = fakeApi({ listPosts: vi.fn(async () => [makePost(), makePost({ _id: 'b'.repeat(24), authorUid: 'uid-alice' })]) });
    const { container } = renderWithServices(<App />, { api, auth: fakeAuth({ uid: 'uid-alice', displayName: 'alice' }) });
    await screen.findAllByRole('article');
    await expectNoA11yViolations(container);
  });
});
