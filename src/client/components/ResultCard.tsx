import { useState } from 'react';
import { showLoginPrompt, showShareSheet } from '@devvit/web/client';
import type { AttemptRecord, GameMode, UserPayload } from '../../shared/api.js';
import { formatRule, type Rule } from '../../shared/game.js';

type ResultCardProps = {
  puzzleNumber: number;
  puzzleDate: string;
  mode: GameMode;
  level: number | null;
  difficulty: string | null;
  attempts: AttemptRecord[];
  solved: boolean;
  hiddenRule: Rule;
  shareLine: string;
  user: UserPayload;
  onNextLevel?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
};

export function ResultCard({
  puzzleNumber,
  puzzleDate,
  mode,
  level,
  difficulty,
  attempts,
  solved,
  hiddenRule,
  shareLine,
  user,
  onNextLevel,
  onRetry,
}: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const isCampaign = mode === 'campaign';

  const copyShareLine = async () => {
    try {
      await navigator.clipboard.writeText(shareLine);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    try {
      await showShareSheet({
        title: isCampaign
          ? `Counterpoint Campaign L${level ?? '?'}`
          : `Counterpoint #${puzzleNumber}`,
        text: shareLine,
      });
    } catch {
      await copyShareLine();
    }
  };

  return (
    <section
      className={`cp-result ${solved ? 'cp-result--solved' : 'cp-result--missed'}`}
      aria-labelledby="result-title"
    >
      <div className="cp-result-hero">
        <div className="cp-result-mark" aria-hidden="true">
          {solved ? '✓' : '↺'}
        </div>
        <div>
          <p className="cp-eyebrow">
            {isCampaign
              ? `Campaign · Level ${level ?? '?'}`
              : `Counterpoint #${puzzleNumber}`}
          </p>
          <h2 id="result-title">
            {solved
              ? isCampaign
                ? 'Case closed.'
                : 'Rule cracked.'
              : isCampaign
                ? 'This case stays open.'
                : 'Today’s rule got away.'}
          </h2>
          <p className="cp-muted">
            {isCampaign
              ? `${difficulty ?? 'Campaign'} · ${puzzleDate}`
              : puzzleDate}{' '}
            · {attempts.length} hypothesis{attempts.length === 1 ? '' : 'es'}
          </p>
        </div>
      </div>

      <div className="cp-solution">
        <p className="cp-eyebrow">The hidden rule</p>
        <strong>{formatRule(hiddenRule)}</strong>
      </div>

      <div className="cp-share-box">
        <p className="cp-eyebrow">Spoiler-free result</p>
        <code>{shareLine}</code>
        <div className="cp-share-actions">
          <button
            className="cp-button cp-button--primary"
            type="button"
            onClick={share}
          >
            Share result
          </button>
          <button
            className="cp-button cp-button--secondary"
            type="button"
            onClick={copyShareLine}
          >
            {copied ? 'Copied!' : 'Copy line'}
          </button>
        </div>
      </div>

      {isCampaign && solved && onNextLevel && (
        <button
          className="cp-button cp-button--primary cp-next-level"
          type="button"
          onClick={onNextLevel}
        >
          Next case →
        </button>
      )}

      {isCampaign && !solved && onRetry && (
        <button
          className="cp-button cp-button--secondary cp-next-level"
          type="button"
          onClick={onRetry}
        >
          Retry this case
        </button>
      )}

      <div className="cp-comment-prompt">
        <strong>For the comments:</strong>
        <span>Which counterexample forced you to change your mind?</span>
      </div>

      {!user.loggedIn && (
        <button
          className="cp-login-prompt"
          type="button"
          onClick={() => showLoginPrompt()}
        >
          {isCampaign
            ? 'Sign in to sync campaign progress across devices'
            : 'Sign in to save your streak and stats'}
        </button>
      )}
    </section>
  );
}
