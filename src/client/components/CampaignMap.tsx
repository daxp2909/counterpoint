import type {
  CampaignLevelSummary,
  CampaignProgressPayload,
} from '../../shared/api.js';

type CampaignMapProps = {
  progress: CampaignProgressPayload;
  selectedLevel: number;
  onSelect: (level: number) => void;
};

const BANDS: {
  difficulty: CampaignLevelSummary['difficulty'];
  label: string;
  range: string;
}[] = [
  { difficulty: 'Foundation', label: 'Foundations', range: 'Levels 1–4' },
  {
    difficulty: 'Intermediate',
    label: 'Cross-examination',
    range: 'Levels 5–8',
  },
  { difficulty: 'Advanced', label: 'Complex cases', range: 'Levels 9–12' },
];

export function CampaignMap({
  progress,
  selectedLevel,
  onSelect,
}: CampaignMapProps) {
  return (
    <section className="cp-campaign-map" aria-labelledby="campaign-title">
      <header className="cp-campaign-header">
        <div>
          <p className="cp-eyebrow">Campaign</p>
          <h2 id="campaign-title">Twelve cases. One sharp mind.</h2>
          <p>
            Progress unlocks the next case. Every rule is validated against the
            full deck, so difficulty rises without becoming random or
            impossible.
          </p>
        </div>
        <div className="cp-campaign-progress" aria-label="Campaign progress">
          <strong>
            {progress.completedCount}/{progress.totalLevels}
          </strong>
          <span>cases closed</span>
        </div>
      </header>

      <div className="cp-campaign-bands">
        {BANDS.map((band) => (
          <div className="cp-campaign-band" key={band.difficulty}>
            <div className="cp-campaign-band-heading">
              <strong>{band.label}</strong>
              <span>{band.range}</span>
            </div>
            <div className="cp-campaign-levels">
              {progress.levels
                .filter((level) => level.difficulty === band.difficulty)
                .map((level) => (
                  <button
                    className={`cp-campaign-level${level.number === selectedLevel ? ' cp-campaign-level--selected' : ''}${level.completed ? ' cp-campaign-level--completed' : ''}`}
                    type="button"
                    key={level.number}
                    disabled={level.locked}
                    onClick={() => onSelect(level.number)}
                    aria-label={`Level ${level.number}: ${level.title}${level.locked ? ', locked' : ''}`}
                  >
                    <span className="cp-campaign-level-number">
                      {level.completed
                        ? '✓'
                        : level.locked
                          ? '×'
                          : level.number}
                    </span>
                    <span className="cp-campaign-level-copy">
                      <strong>{level.title}</strong>
                      <small>
                        {level.locked
                          ? 'Locked'
                          : level.completed
                            ? `Best: ${level.bestAttempts ?? '—'} hypotheses`
                            : level.brief}
                      </small>
                    </span>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
