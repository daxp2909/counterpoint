import { useEffect, useState } from 'react';

const RESET_INTERVAL_MS = 1_000;

function millisecondsUntilNextPuzzle() {
  const now = new Date();
  const nextReset = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  );
  return Math.max(0, nextReset - now.getTime());
}

function formatCountdown(milliseconds: number) {
  const totalSeconds = Math.ceil(milliseconds / RESET_INTERVAL_MS);
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}

export function GuidePanel() {
  const [open, setOpen] = useState(() =>
    typeof window === 'undefined'
      ? true
      : window.matchMedia('(min-width: 900px)').matches
  );
  const [countdown, setCountdown] = useState(millisecondsUntilNextPuzzle);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(millisecondsUntilNextPuzzle());
    }, RESET_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <aside className={`cp-guide${open ? ' cp-guide--open' : ''}`}>
      <button
        className="cp-guide-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="counterpoint-guide"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="cp-guide-toggle-icon" aria-hidden="true">
          ?
        </span>
        <span>
          <strong>How to play</strong>
          <small>Three steps · about 30 seconds</small>
        </span>
        <span className="cp-guide-chevron" aria-hidden="true">
          {open ? '−' : '+'}
        </span>
      </button>

      <div className="cp-guide-body" id="counterpoint-guide" hidden={!open}>
        <ol className="cp-guide-steps">
          <li>
            <span className="cp-guide-step-number">1</span>
            <div>
              <strong>Read the evidence</strong>
              <p>Green cards follow the hidden rule. Red cards break it.</p>
            </div>
          </li>
          <li>
            <span className="cp-guide-step-number">2</span>
            <div>
              <strong>Build a rule</strong>
              <p>
                Use color, shape, or count. Add an AND condition when you need
                one.
              </p>
            </div>
          </li>
          <li>
            <span className="cp-guide-step-number">3</span>
            <div>
              <strong>Test and revise</strong>
              <p>
                You get five hypotheses. A wrong guess costs one attempt and
                reveals a counterexample.
              </p>
            </div>
          </li>
        </ol>

        <div className="cp-guide-tip">
          <strong>What is a counterexample?</strong>
          <p>
            A card your rule gets wrong. Compare it with the evidence, adjust
            your rule, and try again.
          </p>
        </div>

        <div className="cp-guide-reset">
          <span>Next puzzle in</span>
          <strong>{formatCountdown(countdown)}</strong>
          <small>New puzzle daily at 00:00 UTC</small>
        </div>

        <p className="cp-guide-login">No sign-in needed to play.</p>
      </div>
    </aside>
  );
}
