import type { AttemptRecord } from '../../shared/api.js';
import type { StartingEvidence } from '../../shared/puzzles.js';
import { GameCard } from './GameCard.js';

type EvidenceTrailProps = {
  startingEvidence: StartingEvidence[];
  attempts: AttemptRecord[];
};

export function EvidenceTrail({
  startingEvidence,
  attempts,
}: EvidenceTrailProps) {
  const counterexamples = attempts.filter(
    (attempt) => attempt.counterexample !== null
  );

  return (
    <section className="cp-evidence" aria-labelledby="evidence-title">
      <div className="cp-section-heading cp-section-heading--compact">
        <div>
          <p className="cp-eyebrow">Evidence</p>
          <h2 id="evidence-title">Your evidence trail</h2>
        </div>
        <span className="cp-muted">
          {counterexamples.length} counterexample
          {counterexamples.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="cp-evidence-legend" aria-label="Evidence legend">
        <span>
          <i
            className="cp-legend-dot cp-legend-dot--follows"
            aria-hidden="true"
          />
          Follows rule
        </span>
        <span>
          <i
            className="cp-legend-dot cp-legend-dot--breaks"
            aria-hidden="true"
          />
          Breaks rule
        </span>
        <span>
          <i
            className="cp-legend-dot cp-legend-dot--counterexample"
            aria-hidden="true"
          />
          Your counterexample
        </span>
      </div>

      <div className="cp-evidence-grid">
        {startingEvidence.map(({ card, follows }) => (
          <GameCard
            card={card}
            status={follows ? 'follows' : 'breaks'}
            compact
            key={`start-${card.id}`}
          />
        ))}
        {counterexamples.map((attempt) => (
          <GameCard
            card={attempt.counterexample!}
            status="counterexample"
            compact
            key={`attempt-${attempt.number}`}
          />
        ))}
      </div>
    </section>
  );
}
