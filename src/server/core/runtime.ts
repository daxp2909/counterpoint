import { context, reddit } from '@devvit/web/server';
import type {
  AttemptRecord,
  CampaignProgressPayload,
  CounterexampleRelation,
  GameMode,
  StatsPayload,
  UserPayload,
} from '../../shared/api.js';
import {
  CAMPAIGN_LEVEL_COUNT,
  getCampaignLevelMetadata,
} from '../../shared/campaign.js';
import {
  MAX_ATTEMPTS,
  cardGlyph,
  evaluateRule,
  formatCard,
  type Card,
  type Rule,
} from '../../shared/game.js';
import {
  getPuzzleForDate,
  isValidDateString,
  utcDateString,
  type DailyPuzzle,
} from '../../shared/puzzles.js';
import type { CampaignProgress, StatsState, StreakState } from './store.js';

export async function getPuzzleDate(): Promise<string> {
  const postDate = context.postData?.puzzleDate;
  if (typeof postDate === 'string' && isValidDateString(postDate)) {
    return postDate;
  }

  if (context.postId) {
    const post = await reddit.getPostById(context.postId);
    return utcDateString(post.createdAt);
  }

  return utcDateString();
}

export async function getPuzzleForContext(): Promise<DailyPuzzle> {
  return getPuzzleForDate(await getPuzzleDate());
}

export function getIdentity(): string {
  if (context.userId) {
    return `user:${context.userId}`;
  }
  if (context.loid) {
    return `loid:${context.loid}`;
  }
  return `post:${context.postId ?? 'unknown'}`;
}

export function getUserPayload(streak: StreakState): UserPayload {
  return {
    loggedIn: Boolean(context.userId),
    username: context.username ?? null,
    streak: streak.current,
    bestStreak: streak.best,
    freezes: streak.freezes,
  };
}

export function getStatsPayload(stats: StatsState): StatsPayload {
  return {
    plays: stats.plays,
    solves: stats.solves,
    averageAttempts:
      stats.plays > 0
        ? Math.round((stats.totalAttempts / stats.plays) * 10) / 10
        : null,
  };
}

export function getCampaignProgressPayload(
  progress: CampaignProgress
): CampaignProgressPayload {
  let unlockedLevel = 1;
  while (
    unlockedLevel <= CAMPAIGN_LEVEL_COUNT &&
    progress.completedLevels.includes(unlockedLevel)
  ) {
    unlockedLevel += 1;
  }

  return {
    totalLevels: CAMPAIGN_LEVEL_COUNT,
    completedCount: progress.completedLevels.length,
    unlockedLevel: Math.min(unlockedLevel, CAMPAIGN_LEVEL_COUNT),
    levels: getCampaignLevelMetadata().map((level) => ({
      ...level,
      completed: progress.completedLevels.includes(level.number),
      bestAttempts: progress.bestAttempts[String(level.number)] ?? null,
      locked: level.number > unlockedLevel,
    })),
  };
}

export function isCampaignLevelUnlocked(
  progress: CampaignProgress,
  level: number
): boolean {
  const payload = getCampaignProgressPayload(progress);
  return payload.levels.some(
    (summary) => summary.number === level && !summary.locked
  );
}

export function buildShareLine(
  puzzle: { number: number; mode?: GameMode; level?: number | null },
  attempts: AttemptRecord[],
  solved: boolean
): string {
  const glyphs = attempts
    .map((attempt) => attempt.counterexample)
    .filter((card): card is Card => Boolean(card))
    .map(cardGlyph);

  const trail = glyphs.length > 0 ? glyphs.join(' → ') : '✦';
  const result = solved ? `solved in ${attempts.length}` : 'unsolved';
  const label =
    puzzle.mode === 'campaign'
      ? `Campaign L${puzzle.level ?? '?'}`
      : `#${puzzle.number}`;
  return `Counterpoint ${label} ${trail} → ${result}`;
}

export function buildAttempt(
  number: number,
  hypothesis: Rule,
  counterexample: Card | undefined,
  solved: boolean
): AttemptRecord {
  if (!counterexample) {
    return {
      number,
      rule: hypothesis,
      solved,
      counterexample: null,
      relation: null,
      explanation: solved ? 'Your rule matches the hidden rule.' : null,
    };
  }

  const hypothesisFollows = evaluateRule(hypothesis, counterexample);
  const relation: CounterexampleRelation = hypothesisFollows
    ? 'hypothesis-only'
    : 'hidden-only';
  const explanation = hypothesisFollows
    ? `${formatCard(counterexample)} follows your rule, but it breaks the hidden rule. Your rule is too broad.`
    : `${formatCard(counterexample)} breaks your rule, but it follows the hidden rule. Your rule is too narrow.`;

  return {
    number,
    rule: hypothesis,
    solved,
    counterexample,
    relation,
    explanation,
  };
}

export function attemptsRemaining(attemptsUsed: number): number {
  return Math.max(0, MAX_ATTEMPTS - attemptsUsed);
}
