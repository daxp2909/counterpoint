import type { CSSProperties } from 'react';
import { formatCard, type Card } from '../../shared/game.js';

type GameCardProps = {
  card: Card;
  status?: 'follows' | 'breaks' | 'counterexample' | null;
  compact?: boolean;
};

const COLOR_VARIABLES: Record<Card['color'], string> = {
  coral: '#ff6b4a',
  azure: '#60a5fa',
  gold: '#fbbf24',
};

export function GameCard({
  card,
  status = null,
  compact = false,
}: GameCardProps) {
  const style = {
    '--card-color': COLOR_VARIABLES[card.color],
  } as CSSProperties;

  return (
    <div
      className={`cp-game-card${compact ? ' cp-game-card--compact' : ''}${
        status ? ` cp-game-card--${status}` : ''
      }`}
      style={style}
      aria-label={formatCard(card)}
    >
      <div className="cp-card-shapes" aria-hidden="true">
        {Array.from({ length: card.count }, (_, index) => (
          <span
            className={`cp-card-shape cp-card-shape--${card.shape}`}
            key={index}
          />
        ))}
      </div>
      <div className="cp-card-caption">
        <span>{formatCard(card)}</span>
        {status === 'follows' && <strong>Follows</strong>}
        {status === 'breaks' && <strong>Breaks</strong>}
        {status === 'counterexample' && <strong>Counterexample</strong>}
      </div>
    </div>
  );
}
