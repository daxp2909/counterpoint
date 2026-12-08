import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { showLoginPrompt } from '@devvit/web/client';
import type {
  ErrorResponse,
  LeaderboardPayload,
  LeaderboardScope,
} from '../../shared/api.js';

type LeaderboardPanelProps = {
  puzzleDate: string;
  refreshKey: string;
  loggedIn: boolean;
};

const SCOPES: { id: LeaderboardScope; label: string }[] = [
  { id: 'global', label: 'Global' },
  { id: 'local', label: 'Community' },
  { id: 'friends', label: 'Friends' },
];

export function LeaderboardPanel({
  puzzleDate,
  refreshKey,
  loggedIn,
}: LeaderboardPanelProps) {
  const [scope, setScope] = useState<LeaderboardScope>('local');
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [friendUsername, setFriendUsername] = useState('');
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/leaderboard?scope=${scope}`);
      const payload = (await response.json()) as
        LeaderboardPayload | ErrorResponse;
      if (!response.ok || payload.status === 'error') {
        throw new Error(
          payload.status === 'error' ? payload.message : 'Leaderboard failed'
        );
      }
      setData(payload);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Could not load leaderboard'
      );
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    // Loading is the intended synchronization point when the scope or result changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, puzzleDate, refreshKey]);

  const signIn = async () => {
    try {
      await showLoginPrompt();
      await load();
    } catch {
      setError('Sign-in was cancelled.');
    }
  };

  const addFriend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!loggedIn) {
      await signIn();
      return;
    }

    const username = friendUsername.trim();
    if (!username || adding) {
      return;
    }

    setAdding(true);
    setError(null);
    try {
      const response = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      const payload = (await response.json()) as
        | {
            status: 'ok';
            friend: { userId: string; username: string };
            friends: { userId: string; username: string }[];
          }
        | ErrorResponse;
      if (!response.ok || payload.status === 'error') {
        throw new Error(
          payload.status === 'error' ? payload.message : 'Could not add rival'
        );
      }
      setFriendUsername('');
      setData((current) =>
        current ? { ...current, friends: payload.friends } : current
      );
      await load();
    } catch (addError) {
      setError(
        addError instanceof Error ? addError.message : 'Could not add rival'
      );
    } finally {
      setAdding(false);
    }
  };

  const removeFriend = async (userId: string) => {
    if (removingId) {
      return;
    }

    setRemovingId(userId);
    setError(null);
    try {
      const response = await fetch(
        `/api/friends/${encodeURIComponent(userId)}`,
        {
          method: 'DELETE',
        }
      );
      const payload = (await response.json()) as
        | { status: 'ok'; friends: { userId: string; username: string }[] }
        | ErrorResponse;
      if (!response.ok || payload.status === 'error') {
        throw new Error(
          payload.status === 'error'
            ? payload.message
            : 'Could not remove rival'
        );
      }
      setData((current) =>
        current ? { ...current, friends: payload.friends } : current
      );
      await load();
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : 'Could not remove rival'
      );
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="cp-leaderboard" aria-labelledby="leaderboard-title">
      <header className="cp-leaderboard-header">
        <div>
          <p className="cp-eyebrow">Leaderboards</p>
          <h2 id="leaderboard-title">Compare your counterexamples</h2>
        </div>
        <button
          className="cp-leaderboard-refresh"
          type="button"
          onClick={load}
          disabled={loading}
          aria-label="Refresh leaderboard"
          title="Refresh leaderboard"
        >
          ↻
        </button>
      </header>

      <div
        className="cp-leaderboard-tabs"
        role="tablist"
        aria-label="Leaderboard scope"
      >
        {SCOPES.map((item) => (
          <button
            className={`cp-leaderboard-tab${scope === item.id ? ' cp-leaderboard-tab--active' : ''}`}
            type="button"
            role="tab"
            aria-selected={scope === item.id}
            key={item.id}
            onClick={() => setScope(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {data && <p className="cp-leaderboard-description">{data.description}</p>}

      {scope === 'friends' && (
        <div className="cp-friends-manager">
          {!loggedIn ? (
            <button
              className="cp-button cp-button--secondary"
              type="button"
              onClick={signIn}
            >
              Sign in to add rivals
            </button>
          ) : (
            <form className="cp-friend-form" onSubmit={addFriend}>
              <label>
                <span>Add a rival by Reddit username</span>
                <input
                  value={friendUsername}
                  onChange={(event) => setFriendUsername(event.target.value)}
                  placeholder="e.g. spez"
                  maxLength={20}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <button
                className="cp-button cp-button--secondary"
                type="submit"
                disabled={adding || !friendUsername.trim()}
              >
                {adding ? 'Adding…' : 'Add rival'}
              </button>
            </form>
          )}

          {data && data.friends.length > 0 && (
            <div className="cp-friend-list" aria-label="Saved rivals">
              {data.friends.map((friend) => (
                <span className="cp-friend-chip" key={friend.userId}>
                  u/{friend.username}
                  <button
                    type="button"
                    onClick={() => removeFriend(friend.userId)}
                    disabled={removingId === friend.userId}
                    aria-label={`Remove ${friend.username}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <p className="cp-friend-note">
            Reddit does not share your Reddit friends list with apps. Rivals are
            saved privately by username.
          </p>
        </div>
      )}

      {loading && <p className="cp-leaderboard-status">Loading rankings…</p>}
      {error && (
        <p className="cp-inline-error" role="alert">
          {error}
        </p>
      )}

      {!loading && data && data.entries.length === 0 && (
        <div className="cp-leaderboard-empty">
          <strong>No ranked runs yet.</strong>
          <span>
            {scope === 'friends'
              ? 'Add a rival and finish today’s puzzle to start comparing.'
              : 'Finish today’s puzzle to claim the first spot.'}
          </span>
        </div>
      )}

      {!loading && data && data.entries.length > 0 && (
        <ol className="cp-leaderboard-list">
          {data.entries.map((entry) => (
            <li
              className={`cp-leaderboard-row${entry.isViewer ? ' cp-leaderboard-row--viewer' : ''}${entry.rank <= 3 ? ` cp-leaderboard-row--top-${entry.rank}` : ''}`}
              key={entry.userId}
            >
              <span className="cp-leaderboard-rank">#{entry.rank}</span>
              <span className="cp-leaderboard-user">
                <strong>u/{entry.username}</strong>
                {entry.isViewer && <small>You</small>}
              </span>
              <span className="cp-leaderboard-metric">
                {scope === 'global'
                  ? `${entry.totalSolves ?? 0} solved · ${entry.averageAttempts ?? '—'} avg`
                  : entry.dailySolved
                    ? `Solved in ${entry.dailyAttempts}`
                    : 'Unsolved'}
              </span>
            </li>
          ))}
        </ol>
      )}

      {!loading && data && (
        <footer className="cp-leaderboard-footer">
          <span>
            {data.viewerRank
              ? `Your rank: #${data.viewerRank}`
              : scope === 'friends' && !loggedIn
                ? 'Sign in to see your friends rank.'
                : 'Finish a puzzle to enter the rankings.'}
          </span>
          <span>
            {data.totalPlayers} ranked player
            {data.totalPlayers === 1 ? '' : 's'}
          </span>
        </footer>
      )}
    </section>
  );
}
