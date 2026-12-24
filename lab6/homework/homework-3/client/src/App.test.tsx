import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ApiError } from './lib/api';
import { createDevAuth } from './lib/auth';
import { fakeApi, makeSummary, signedInAuth } from './test/fixtures';
import { renderWith } from './test/render';

const realtime = { key: undefined, cluster: 'ap1' };

describe('App', () => {
  it('renders the dashboard read-only for visitors', async () => {
    renderWith(<App realtime={realtime} pollMs={60_000} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Man Dan FC Crisis Tracker' })).toBeInTheDocument();
    expect(await screen.findByText('4 defeats in a row')).toBeInTheDocument();
    expect(screen.getByText('Four in a row. Again.')).toBeInTheDocument();
    expect(screen.getByText(/read-only/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Post your reaction' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to dashboard' })).toHaveAttribute('href', '#main');
  });

  it('shows an error with a retry that recovers', async () => {
    const getTracker = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'Cannot reach the tracker API. Check your connection.', 'network'))
      .mockResolvedValue(makeSummary());
    renderWith(<App realtime={realtime} pollMs={60_000} />, { api: fakeApi({ getTracker }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the tracker API');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('4 defeats in a row')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('polls and shows a newer summary without a reload', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const getTracker = vi
      .fn()
      .mockResolvedValueOnce(makeSummary({ version: 1 }))
      .mockResolvedValue(makeSummary({ version: 2, losingStreak: 0 }));
    renderWith(<App realtime={realtime} pollMs={1000} />, { api: fakeApi({ getTracker }) });
    expect(await screen.findByText('4 defeats in a row')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(await screen.findByText('No current losing streak')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('shows the reaction form to a signed-in fan and the admin form only to admins', async () => {
    const { unmount } = renderWith(<App realtime={realtime} pollMs={60_000} />, { auth: signedInAuth('fan') });
    expect(await screen.findByRole('form', { name: 'Post your reaction' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Enter a result (admin)' })).not.toBeInTheDocument();
    unmount();

    renderWith(<App realtime={realtime} pollMs={60_000} />, {
      auth: signedInAuth('coach'),
      api: fakeApi({ me: () => Promise.resolve({ uid: 'coach', name: 'Coach', isAdmin: true }) }),
    });
    expect(await screen.findByRole('form', { name: 'Enter a result (admin)' })).toBeInTheDocument();
    expect(screen.getByText(/Signed in as/)).toHaveTextContent('Signed in as Coach (admin)');
  });

  it('signs in with the dev adapter and signs out', async () => {
    renderWith(<App realtime={realtime} pollMs={60_000} />, { auth: createDevAuth() });
    await userEvent.type(await screen.findByLabelText('Test user id'), 'fan42');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });
});
