// Builds the tracker summary from the store, caching it until the next change.
import { buildTrackerSummary } from '../domain/league.js';
import type { TrackerSummary } from '../domain/types.js';
import type { Store } from '../store/types.js';

export interface TrackerServiceOptions {
  team: string;
  leagueTeams?: readonly string[];
  now?: () => Date;
}

export class TrackerService {
  private cache: TrackerSummary | null = null;
  private revision = 0;
  private lastVersion = 0;
  private readonly now: () => Date;

  constructor(
    private readonly store: Store,
    private readonly options: TrackerServiceOptions,
  ) {
    this.now = options.now ?? (() => new Date());
    store.subscribe((e) => {
      if (e.type === 'matches') {
        this.revision++;
        this.cache = null;
      }
    });
  }

  /** Strictly increasing version so clients can drop out-of-order realtime deltas. */
  private nextVersion(now: Date): number {
    this.lastVersion = Math.max(this.lastVersion + 1, now.getTime());
    return this.lastVersion;
  }

  async getSummary(): Promise<TrackerSummary> {
    for (;;) {
      if (this.cache) return this.cache;
      const revision = this.revision;
      const results = await this.store.listMatches();
      // A write during the read invalidates this snapshot.
      if (revision !== this.revision) continue;
      const now = this.now();
      const summary = buildTrackerSummary(this.options.team, results, {
        leagueTeams: this.options.leagueTeams ?? [],
        now,
        version: this.nextVersion(now),
      });
      this.cache = summary;
      return summary;
    }
  }
}
