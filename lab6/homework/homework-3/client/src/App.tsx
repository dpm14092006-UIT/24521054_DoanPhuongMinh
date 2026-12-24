// Man Dan FC Crisis Tracker: live losing streak, 2nd-from-bottom gap and fan reaction stories.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminMatchForm } from './components/AdminMatchForm';
import { AuthBar } from './components/AuthBar';
import { RecentResults } from './components/RecentResults';
import { ReactionForm } from './components/ReactionForm';
import { ReactionStories } from './components/ReactionStories';
import { RelegationPanel } from './components/RelegationPanel';
import { StandingsTable } from './components/StandingsTable';
import { StreakCard } from './components/StreakCard';
import { useLiveResource } from './hooks/useLiveResource';
import { useServices, useSessionState } from './hooks/useSession';
import { timeAgo } from './lib/format';
import { subscribeRealtime, type RealtimeConfig } from './lib/realtime';
import type { Reaction, TrackerSummary } from './lib/schemas';
import { mergeReactions, newerSummary } from './lib/state';

export interface AppProps {
  realtime: RealtimeConfig;
  pollMs: number;
}

export function App({ realtime, pollMs }: AppProps) {
  const { api, auth } = useServices();
  const session = useSessionState(auth, api);

  const tracker = useLiveResource<TrackerSummary>(
    useCallback((signal) => api.getTracker(signal), [api]),
    newerSummary,
    pollMs,
  );
  const stories = useLiveResource<Reaction[]>(
    useCallback((signal) => api.listReactions(signal), [api]),
    (current, incoming) => mergeReactions(current ?? [], incoming),
    pollMs,
  );
  const [live, setLive] = useState(false);
  const applySummary = tracker.apply;
  const applyStories = stories.apply;

  useEffect(() => {
    let off: (() => void) | undefined;
    let cancelled = false;
    void subscribeRealtime(realtime, {
      onSummary: (s) => {
        applySummary((cur) => newerSummary(cur, s));
      },
      onReaction: (r) => {
        applyStories((cur) => mergeReactions(cur ?? [], [r]));
      },
      onStatus: setLive,
    }).then((unsubscribe) => {
      if (cancelled) unsubscribe();
      else off = unsubscribe;
    });
    return () => {
      cancelled = true;
      off?.();
    };
  }, [realtime, applySummary, applyStories]);

  const summary = tracker.data;
  const teams = useMemo(() => summary?.standings.map((r) => r.team).sort() ?? [], [summary]);
  const nextMatchday = (summary?.recent[0]?.matchday ?? 0) + 1;

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to dashboard
      </a>
      <header className="site-header">
        <div className="wrap header-row">
          <div>
            <h1>Man Dan FC Crisis Tracker</h1>
            <p className="tagline">Live losing streak, relegation line and fan stories. Fictional league.</p>
          </div>
          <AuthBar session={session} />
        </div>
      </header>

      <main id="main" className="wrap" tabIndex={-1}>
        <p className="sync" role="status" aria-live="polite">
          {summary
            ? `${live ? 'Live' : 'Auto-refreshing'} · updated ${timeAgo(summary.generatedAt)}`
            : tracker.loading
              ? 'Loading the latest table…'
              : ''}
        </p>

        {tracker.error && (
          <div className="banner" role="alert">
            <p>{tracker.error}</p>
            <button type="button" className="btn btn--ghost" onClick={() => void tracker.reload()}>
              Try again
            </button>
          </div>
        )}

        {summary ? (
          <div className="grid">
            <StreakCard summary={summary} />
            <RelegationPanel summary={summary} />
            <RecentResults matches={summary.recent} />
            <StandingsTable rows={summary.standings} team={summary.team} />
            <ReactionStories reactions={stories.data ?? []} matches={summary.recent} />
            {session.user && (
              <ReactionForm
                matches={summary.recent}
                onPosted={(r) => {
                  applyStories((cur) => mergeReactions(cur ?? [], [r]));
                }}
              />
            )}
            {session.me?.isAdmin && (
              <AdminMatchForm
                teams={teams}
                nextMatchday={nextMatchday}
                trackedTeam={summary.team}
                onSaved={() => void tracker.reload()}
              />
            )}
          </div>
        ) : (
          !tracker.error && <div className="grid skeleton" aria-hidden="true" />
        )}
      </main>
      <footer className="wrap site-footer">
        <p className="muted small">
          UIT · S3T Lab 6 Homework 3. Teams and results are fictional demo data entered by admins.
        </p>
      </footer>
    </>
  );
}
