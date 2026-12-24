import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../lib/api';
import { fakeApi, makeReaction, makeSummary, TEAM } from '../test/fixtures';
import { renderWith } from '../test/render';
import { AdminMatchForm } from './AdminMatchForm';
import { ReactionForm } from './ReactionForm';
import { ReactionStories } from './ReactionStories';
import { RecentResults } from './RecentResults';
import { RelegationPanel } from './RelegationPanel';
import { StandingsTable } from './StandingsTable';
import { StreakCard } from './StreakCard';

describe('StreakCard', () => {
  it('shows the streak in words and the season record', () => {
    renderWith(<StreakCard summary={makeSummary()} />);
    expect(screen.getByRole('heading', { name: 'Losing streak' })).toBeInTheDocument();
    expect(screen.getByText('4 defeats in a row')).toBeInTheDocument();
    expect(screen.getByText('Longest this season: 4 defeats')).toBeInTheDocument();
  });

  it('shows a reset streak after a draw', () => {
    renderWith(<StreakCard summary={makeSummary({ losingStreak: 0 })} />);
    expect(screen.getByTestId('streak-headline')).toHaveTextContent('No current losing streak');
  });
});

describe('RelegationPanel', () => {
  it('shows position, drop and 2nd-from-bottom status', () => {
    renderWith(<RelegationPanel summary={makeSummary()} />);
    expect(screen.getByText('Man Dan FC is 9th of 10')).toBeInTheDocument();
    expect(screen.getByText('Down 1 place since the last match')).toBeInTheDocument();
    expect(screen.getByText('Man Dan FC is 2nd from bottom')).toBeInTheDocument();
    expect(screen.getByText('4 points clear of the bottom club')).toBeInTheDocument();
  });

  it('shows the gap when above the line', () => {
    renderWith(
      <RelegationPanel
        summary={makeSummary({ isSecondFromBottom: false, pointsAboveSecondFromBottom: 2, secondFromBottom: { team: 'Vung Tau Tides', points: 4 } })}
      />,
    );
    expect(screen.getByText('2 points above 2nd-from-bottom Vung Tau Tides')).toBeInTheDocument();
  });
});

describe('StandingsTable', () => {
  it('renders an accessible table with the tracked club marked', () => {
    renderWith(<StandingsTable rows={makeSummary().standings} team={TEAM} />);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(11);
    const tracked = within(table).getByRole('rowheader', { name: /Man Dan FC/ }).closest('tr');
    expect(tracked).toHaveAttribute('aria-current', 'true');
    expect(within(tracked!).getByText('(tracked club)')).toBeInTheDocument();
    expect(within(tracked!).getByRole('img', { name: 'Last 5: Win, Defeat, Defeat, Defeat, Defeat' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'League table, scrollable' })).toHaveAttribute('tabindex', '0');
  });
});

describe('RecentResults and stories', () => {
  it('lists recent results with outcome words, not colour alone', () => {
    renderWith(<RecentResults matches={makeSummary().recent} />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Defeat');
    expect(items[0]).toHaveTextContent('MD8 · at Hanoi Comets');
    expect(items[0]).toHaveTextContent('0–3');
  });

  it('shows stories with mood, author and match', () => {
    renderWith(<ReactionStories reactions={[makeReaction()]} matches={makeSummary().recent} />);
    expect(screen.getByText('Four in a row. Again.')).toBeInTheDocument();
    expect(screen.getByText(/Loyal Fan · MD8 at Hanoi Comets/)).toBeInTheDocument();
  });

  it('shows an empty state', () => {
    renderWith(<ReactionStories reactions={[]} matches={[]} />);
    expect(screen.getByText(/No stories yet/)).toBeInTheDocument();
  });
});

describe('ReactionForm', () => {
  it('validates the text before posting', async () => {
    const postReaction = vi.fn();
    renderWith(<ReactionForm matches={makeSummary().recent} onPosted={vi.fn()} />, { api: fakeApi({ postReaction }) });
    await userEvent.click(screen.getByRole('button', { name: 'Post story' }));
    expect(await screen.findByText('Write your reaction')).toBeInTheDocument();
    expect(screen.getByLabelText('Your story')).toHaveAttribute('aria-invalid', 'true');
    expect(postReaction).not.toHaveBeenCalled();
  });

  it('posts a story with the chosen mood and reports success', async () => {
    const onPosted = vi.fn();
    const postReaction = vi.fn().mockImplementation((input: { matchId: string }) => Promise.resolve(makeReaction({ id: 'n', ...input })));
    renderWith(<ReactionForm matches={makeSummary().recent} onPosted={onPosted} />, { api: fakeApi({ postReaction }) });
    await userEvent.click(screen.getByRole('radio', { name: /Hopeful/ }));
    await userEvent.type(screen.getByLabelText('Your story'), 'We go again');
    expect(screen.getByText('269 characters left')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Post story' }));
    expect(postReaction).toHaveBeenCalledWith({ matchId: 'm8', mood: 'hopeful', text: 'We go again' });
    expect(onPosted).toHaveBeenCalledWith(expect.objectContaining({ id: 'n' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your story is live.');
    expect(screen.getByLabelText('Your story')).toHaveValue('');
  });

  it('shows the server message when the fan already posted', async () => {
    const postReaction = vi.fn().mockRejectedValue(new ApiError(409, 'You already posted a reaction story for this match', 'conflict'));
    renderWith(<ReactionForm matches={makeSummary().recent} onPosted={vi.fn()} />, { api: fakeApi({ postReaction }) });
    await userEvent.type(screen.getByLabelText('Your story'), 'Again');
    await userEvent.click(screen.getByRole('button', { name: 'Post story' }));
    expect(await screen.findByRole('status')).toHaveTextContent('You already posted a reaction story for this match');
  });
});

describe('AdminMatchForm', () => {
  const teams = makeSummary().standings.map((r) => r.team).sort();

  it('blocks a team playing itself', async () => {
    const createMatch = vi.fn();
    renderWith(<AdminMatchForm teams={teams} nextMatchday={9} trackedTeam={TEAM} onSaved={vi.fn()} />, { api: fakeApi({ createMatch }) });
    await userEvent.selectOptions(screen.getByLabelText('Away team'), TEAM);
    await userEvent.type(screen.getByLabelText('Kick-off'), '2026-10-03T19:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save result' }));
    expect(await screen.findByText('A team cannot play itself')).toBeInTheDocument();
    expect(createMatch).not.toHaveBeenCalled();
  });

  it('reuses one Idempotency-Key for a retry and rotates it after success', async () => {
    const onSaved = vi.fn();
    const createMatch = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'Cannot reach the tracker API. Check your connection.', 'network'))
      .mockImplementation((input: Record<string, unknown>) => Promise.resolve({ id: 'x', ...input }));
    renderWith(<AdminMatchForm teams={teams} nextMatchday={9} trackedTeam={TEAM} onSaved={onSaved} />, { api: fakeApi({ createMatch }) });
    expect(screen.getByLabelText('Matchday')).toHaveValue(9);
    await userEvent.type(screen.getByLabelText('Kick-off'), '2026-10-03T19:00');
    const save = screen.getByRole('button', { name: 'Save result' });
    await userEvent.click(save);
    expect(await screen.findByText(/Cannot reach the tracker API/)).toBeInTheDocument();
    await userEvent.click(save);
    expect(await screen.findByText(/Saved: MD9 Man Dan FC 0–0/)).toBeInTheDocument();
    const [firstKey, secondKey] = createMatch.mock.calls.map((c) => c[1] as string);
    expect(firstKey).toBe(secondKey);
    expect(createMatch.mock.calls[1]?.[0]).toMatchObject({ matchday: 9, homeTeam: TEAM, homeGoals: 0, awayGoals: 0 });
    expect(onSaved).toHaveBeenCalledOnce();
    await userEvent.click(save);
    expect(createMatch.mock.calls[2]?.[1]).not.toBe(firstKey);
  });
});
