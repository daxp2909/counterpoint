import './index.css';

import {
  StrictMode,
  useCallback,
  useEffect,
  useState,
  type MouseEvent,
} from 'react';
import { createRoot } from 'react-dom/client';
import { getWebViewMode, requestExpandedMode } from '@devvit/web/client';
import type {
  ErrorResponse,
  GameMode,
  HypothesisResponse,
  PuzzleResponse,
} from '../shared/api.js';
import { MAX_ATTEMPTS, createEmptyRule, type Rule } from '../shared/game.js';
import { CampaignMap } from './components/CampaignMap.js';
import { EvidenceTrail } from './components/EvidenceTrail.js';
import { GameCard } from './components/GameCard.js';
import { GuidePanel } from './components/GuidePanel.js';
import { LeaderboardPanel } from './components/LeaderboardPanel.js';
import { ResultCard } from './components/ResultCard.js';
import { RuleBuilder } from './components/RuleBuilder.js';

export const App = () => {
  const [data, setData] = useState<PuzzleResponse | null>(null);
  const [rule, setRule] = useState<Rule>(() => createEmptyRule());
  const [mode, setMode] = useState<GameMode>('daily');
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(getWebViewMode() === 'expanded');

  const loadPuzzle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (mode === 'campaign') {
        params.set('mode', 'campaign');
        params.set('level', String(selectedLevel));
      }
      const response = await fetch(`/api/puzzle?${params.toString()}`);
      const payload = (await response.json()) as PuzzleResponse | ErrorResponse;
      if (!response.ok || payload.status === 'error') {
        throw new Error(
          payload.status === 'error' ? payload.message : 'Failed to load puzzle'
        );
      }
      setData(payload);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'Failed to load puzzle'
      );
    } finally {
      setLoading(false);
    }
  }, [mode, selectedLevel]);

  useEffect(() => {
    // Initial data load is the intended synchronization point for this view.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPuzzle();
  }, [loadPuzzle]);

  useEffect(() => {
    const handleFocus = () => {
      setExpanded(getWebViewMode() === 'expanded');
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  const submitHypothesis = async () => {
    if (!data || submitting || data.finished) {
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/hypothesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rule,
          mode,
          level: mode === 'campaign' ? selectedLevel : null,
        }),
      });
      const payload = (await response.json()) as
        HypothesisResponse | ErrorResponse;
      if (!response.ok || payload.status === 'error') {
        throw new Error(
          payload.status === 'error' ? payload.message : 'Hypothesis failed'
        );
      }

      setData((current) =>
        current
          ? {
              ...current,
              attempts: payload.attempts,
              finished: payload.finished,
              solved: payload.solved,
              hiddenRule: payload.hiddenRule,
              shareLine: payload.shareLine,
              user: payload.user,
              stats: payload.stats,
              campaign: payload.campaign,
            }
          : current
      );
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not test that hypothesis'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const retryCampaignLevel = async () => {
    if (mode !== 'campaign' || retrying) {
      return;
    }

    setRetrying(true);
    setError(null);
    try {
      const response = await fetch('/api/campaign/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level: selectedLevel }),
      });
      const payload = (await response.json()) as
        { status: 'ok' } | ErrorResponse;
      if (!response.ok || payload.status === 'error') {
        throw new Error(
          payload.status === 'error' ? payload.message : 'Could not retry case'
        );
      }
      setRule(createEmptyRule());
      await loadPuzzle();
    } catch (retryError) {
      setError(
        retryError instanceof Error
          ? retryError.message
          : 'Could not retry case'
      );
    } finally {
      setRetrying(false);
    }
  };

  const expand = (event: MouseEvent<HTMLButtonElement>) => {
    requestExpandedMode(event.nativeEvent, 'game');
  };

  const switchMode = (nextMode: GameMode) => {
    if (nextMode === mode) {
      return;
    }
    if (nextMode === 'campaign') {
      setSelectedLevel(data?.campaign?.unlockedLevel ?? 1);
    }
    setRule(createEmptyRule());
    setMode(nextMode);
  };

  const selectCampaignLevel = (level: number) => {
    setRule(createEmptyRule());
    setSelectedLevel(level);
    setMode('campaign');
  };

  const attemptsUsed = data?.attempts.length ?? 0;
  const attemptsLeft = Math.max(0, MAX_ATTEMPTS - attemptsUsed);
  const latestAttempt = data?.attempts.at(-1);
  const campaign = data?.campaign ?? null;

  return (
    <main className="cp-app">
      <header className="cp-header">
        <div className="cp-brand">
          <div className="cp-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 40 40" role="presentation">
              <rect x="7" y="6" width="19" height="26" rx="4" />
              <rect x="15" y="10" width="19" height="26" rx="4" />
              <path d="M21 19h7M21 24h7M21 29h4" />
            </svg>
          </div>
          <div>
            <h1>Counterpoint</h1>
            <p>The daily rule journal</p>
          </div>
        </div>

        <div className="cp-header-actions">
          {data?.user.loggedIn && data.user.streak > 0 && (
            <span className="cp-streak" title="Current daily streak">
              🔥 {data.user.streak}
            </span>
          )}
          {!expanded && (
            <button className="cp-expand" type="button" onClick={expand}>
              Expand
            </button>
          )}
        </div>
      </header>

      <nav className="cp-mode-switch" aria-label="Game mode">
        <button
          className={
            mode === 'daily'
              ? 'cp-mode-button cp-mode-button--active'
              : 'cp-mode-button'
          }
          type="button"
          aria-pressed={mode === 'daily'}
          onClick={() => switchMode('daily')}
        >
          <span>Daily edition</span>
          <small>One shared puzzle</small>
        </button>
        <button
          className={
            mode === 'campaign'
              ? 'cp-mode-button cp-mode-button--active'
              : 'cp-mode-button'
          }
          type="button"
          aria-pressed={mode === 'campaign'}
          onClick={() => switchMode('campaign')}
        >
          <span>Campaign</span>
          <small>
            {campaign
              ? `${campaign.completedCount}/${campaign.totalLevels} cases`
              : '12 progressive cases'}
          </small>
        </button>
      </nav>

      {loading && (
        <section className="cp-loading" aria-live="polite">
          <div className="cp-loading-mark">C</div>
          <p>Finding today’s rule…</p>
        </section>
      )}

      {!loading && error && !data && (
        <section className="cp-error" role="alert">
          <h2>Could not load Counterpoint</h2>
          <p>{error}</p>
          <button
            className="cp-button cp-button--primary"
            type="button"
            onClick={loadPuzzle}
          >
            Try again
          </button>
        </section>
      )}

      {!loading && data && (
        <>
          {mode === 'campaign' && campaign && (
            <CampaignMap
              progress={campaign}
              selectedLevel={selectedLevel}
              onSelect={selectCampaignLevel}
            />
          )}

          <div className="cp-content-layout">
            <GuidePanel />

            <div className="cp-main-column">
              {data.finished && data.hiddenRule && data.shareLine ? (
                <ResultCard
                  puzzleNumber={data.puzzle.number}
                  puzzleDate={data.puzzle.date}
                  mode={data.puzzle.mode}
                  level={data.puzzle.level}
                  difficulty={data.puzzle.difficulty}
                  attempts={data.attempts}
                  solved={data.solved}
                  hiddenRule={data.hiddenRule}
                  shareLine={data.shareLine}
                  user={data.user}
                  onNextLevel={
                    mode === 'campaign' &&
                    data.solved &&
                    selectedLevel < (campaign?.totalLevels ?? 0)
                      ? () => selectCampaignLevel(selectedLevel + 1)
                      : undefined
                  }
                  onRetry={
                    mode === 'campaign' && !data.solved
                      ? retryCampaignLevel
                      : undefined
                  }
                />
              ) : (
                <div className="cp-play-layout">
                  <section className="cp-intro">
                    <div>
                      <p className="cp-eyebrow">
                        {mode === 'campaign'
                          ? `Campaign · ${data.puzzle.difficulty}`
                          : 'Today’s challenge'}
                      </p>
                      <h2>
                        {mode === 'campaign'
                          ? data.puzzle.title
                          : 'Find the hidden rule.'}
                      </h2>
                      <p className="cp-muted">
                        {mode === 'campaign'
                          ? data.puzzle.subtitle
                          : 'Every wrong theory returns a counterexample. Use it to get closer.'}
                      </p>
                    </div>
                    <div
                      className="cp-attempts"
                      aria-label={`${attemptsLeft} attempts left`}
                    >
                      <div className="cp-attempt-pips" aria-hidden="true">
                        {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
                          <span
                            className={
                              index < attemptsLeft
                                ? 'cp-attempt-pip cp-attempt-pip--left'
                                : 'cp-attempt-pip cp-attempt-pip--used'
                            }
                            key={index}
                          />
                        ))}
                      </div>
                      <div className="cp-attempt-count">
                        <strong>{attemptsLeft}</strong>
                        <span>left</span>
                      </div>
                    </div>
                  </section>

                  <EvidenceTrail
                    startingEvidence={data.puzzle.startingEvidence}
                    attempts={data.attempts}
                  />

                  {latestAttempt?.explanation && !latestAttempt.solved && (
                    <div className="cp-feedback" aria-live="polite">
                      <GameCard
                        card={latestAttempt.counterexample!}
                        status="counterexample"
                        compact
                      />
                      <div>
                        <strong>Counterexample found</strong>
                        <p>{latestAttempt.explanation}</p>
                      </div>
                    </div>
                  )}

                  <RuleBuilder
                    value={rule}
                    onChange={setRule}
                    disabled={submitting}
                  />

                  {error && (
                    <p className="cp-inline-error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    className="cp-button cp-button--primary cp-submit"
                    type="button"
                    disabled={submitting}
                    onClick={submitHypothesis}
                  >
                    {submitting ? 'Testing theory…' : 'Test hypothesis'}
                  </button>

                  <p className="cp-submit-hint">
                    {attemptsLeft === 1
                      ? 'Last hypothesis — make it count.'
                      : 'A wrong hypothesis uses one attempt and reveals a counterexample.'}
                  </p>

                  {mode === 'daily' ? (
                    <footer className="cp-play-footer">
                      <span>
                        {data.stats.plays > 0
                          ? `${data.stats.plays} plays · ${data.stats.solves} solved`
                          : 'Be the first to leave a mark'}
                      </span>
                      <span>
                        {data.stats.averageAttempts !== null
                          ? `Avg. ${data.stats.averageAttempts} hypotheses`
                          : 'No crowd average yet'}
                      </span>
                    </footer>
                  ) : (
                    <footer className="cp-play-footer">
                      <span>
                        Case {selectedLevel} of {campaign?.totalLevels ?? 12}
                      </span>
                      <span>{campaign?.completedCount ?? 0} cases closed</span>
                    </footer>
                  )}
                </div>
              )}
            </div>
          </div>

          {mode === 'daily' && (
            <LeaderboardPanel
              puzzleDate={data.puzzle.date}
              refreshKey={`${data.finished}:${data.attempts.length}`}
              loggedIn={data.user.loggedIn}
            />
          )}
        </>
      )}
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
