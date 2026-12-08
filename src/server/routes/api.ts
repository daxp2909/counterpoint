import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import type {
  CampaignProgressPayload,
  ErrorResponse,
  GameMode,
  HypothesisRequest,
  HypothesisResponse,
  PuzzleResponse,
} from '../../shared/api.js';
import {
  CAMPAIGN_LEVEL_COUNT,
  getCampaignLevel,
  type CampaignLevel,
} from '../../shared/campaign.js';
import {
  MAX_ATTEMPTS,
  findCounterexample,
  parseRule,
  rulesEquivalent,
} from '../../shared/game.js';
import { utcDateString, type DailyPuzzle } from '../../shared/puzzles.js';
import {
  attemptsRemaining,
  buildAttempt,
  buildShareLine,
  getCampaignProgressPayload,
  getIdentity,
  getPuzzleForContext,
  getStatsPayload,
  getUserPayload,
  isCampaignLevelUnlocked,
} from '../core/runtime.js';
import {
  clearSession,
  getCampaignProgress,
  getSession,
  getStats,
  getStreak,
  recordCampaignCompletion,
  recordCompletion,
  recordStreak,
  saveSession,
  type CampaignProgress,
  type StreakState,
} from '../core/store.js';

const api = new Hono();

const EMPTY_STREAK: StreakState = {
  current: 0,
  best: 0,
  freezes: 0,
  lastDate: null,
};

type ResolvedGame = {
  mode: GameMode;
  level: number | null;
  puzzle: DailyPuzzle | CampaignLevel;
  sessionDate: string;
  sessionScope: string;
  statsScope: string;
  campaignProgress: CampaignProgress | null;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown server error';
}

function parseMode(value: unknown): GameMode {
  return value === 'campaign' ? 'campaign' : 'daily';
}

function parseLevel(value: unknown): number {
  const level = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(level) ? level : 1;
}

async function resolveGame(
  mode: GameMode,
  level: number | null
): Promise<ResolvedGame> {
  const identity = getIdentity();

  if (mode === 'daily') {
    const puzzle = await getPuzzleForContext();
    const campaignProgress = await getCampaignProgress(identity);
    return {
      mode,
      level: null,
      puzzle,
      sessionDate: puzzle.date,
      sessionScope: '',
      statsScope: '',
      campaignProgress,
    };
  }

  const selectedLevel = level ?? 1;
  if (
    !Number.isInteger(selectedLevel) ||
    selectedLevel < 1 ||
    selectedLevel > CAMPAIGN_LEVEL_COUNT
  ) {
    throw new Error('That campaign level does not exist.');
  }

  const campaignProgress = await getCampaignProgress(identity);
  if (!isCampaignLevelUnlocked(campaignProgress, selectedLevel)) {
    throw new Error('Complete the previous campaign level first.');
  }

  return {
    mode,
    level: selectedLevel,
    puzzle: getCampaignLevel(selectedLevel),
    sessionDate: 'campaign',
    sessionScope: `campaign:${selectedLevel}`,
    statsScope: `campaign:${selectedLevel}`,
    campaignProgress,
  };
}

function puzzlePayload(game: ResolvedGame): PuzzleResponse['puzzle'] {
  if (game.mode === 'campaign') {
    const level = game.puzzle as CampaignLevel;
    return {
      id: level.id,
      number: level.number,
      date: utcDateString(),
      mode: game.mode,
      level: level.number,
      title: level.title,
      subtitle: level.brief,
      difficulty: level.difficulty,
      maxAttempts: MAX_ATTEMPTS,
      startingEvidence: level.startingEvidence,
    };
  }

  const puzzle = game.puzzle as DailyPuzzle;
  return {
    id: puzzle.id,
    number: puzzle.number,
    date: puzzle.date,
    mode: game.mode,
    level: null,
    title: `Counterpoint #${puzzle.number}`,
    subtitle: `${puzzle.date} · Daily edition`,
    difficulty: null,
    maxAttempts: MAX_ATTEMPTS,
    startingEvidence: puzzle.startingEvidence,
  };
}

function campaignPayload(
  progress: CampaignProgress | null
): CampaignProgressPayload | null {
  return progress ? getCampaignProgressPayload(progress) : null;
}

api.get('/puzzle', async (c) => {
  if (!context.postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  try {
    const mode = parseMode(c.req.query('mode'));
    const level = mode === 'campaign' ? parseLevel(c.req.query('level')) : null;
    const game = await resolveGame(mode, level);
    const identity = getIdentity();
    const [session, stats, streak] = await Promise.all([
      getSession(identity, context.postId, game.sessionDate, game.sessionScope),
      getStats(context.postId, game.statsScope),
      context.userId
        ? getStreak(context.userId)
        : Promise.resolve(EMPTY_STREAK),
    ]);

    const response: PuzzleResponse = {
      status: 'ok',
      puzzle: puzzlePayload(game),
      user: getUserPayload(streak),
      stats: getStatsPayload(stats),
      attempts: session.attempts,
      finished: session.finished,
      solved: session.solved,
      hiddenRule: session.finished ? game.puzzle.hiddenRule : null,
      shareLine: session.finished
        ? buildShareLine(
            {
              number: game.puzzle.number,
              mode: game.mode,
              level: game.level,
            },
            session.attempts,
            session.solved
          )
        : null,
      campaign: campaignPayload(game.campaignProgress),
    };

    return c.json(response);
  } catch (error) {
    console.error('Failed to load Counterpoint puzzle:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage(error) },
      500
    );
  }
});

api.post('/hypothesis', async (c) => {
  if (!context.postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  try {
    const body = await c.req.json<HypothesisRequest>();
    const hypothesis = parseRule(body.rule);
    if (!hypothesis) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'That hypothesis is not valid.' },
        400
      );
    }

    const mode = parseMode(body.mode);
    const level = mode === 'campaign' ? parseLevel(body.level) : null;
    const game = await resolveGame(mode, level);
    const identity = getIdentity();
    const session = await getSession(
      identity,
      context.postId,
      game.sessionDate,
      game.sessionScope
    );

    if (session.finished) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'This puzzle is already complete.' },
        409
      );
    }

    if (session.attempts.length >= MAX_ATTEMPTS) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'No attempts remain for this puzzle.' },
        409
      );
    }

    const solved = rulesEquivalent(hypothesis, game.puzzle.hiddenRule);
    const counterexample = solved
      ? undefined
      : findCounterexample(hypothesis, game.puzzle.hiddenRule);
    const attempt = buildAttempt(
      session.attempts.length + 1,
      hypothesis,
      counterexample,
      solved
    );

    const attempts = [...session.attempts, attempt];
    const finished = solved || attempts.length >= MAX_ATTEMPTS;
    const nextSession = {
      ...session,
      attempts,
      finished,
      solved,
      updatedAt: Date.now(),
    };

    await saveSession(identity, context.postId, nextSession, game.sessionScope);

    let stats = await getStats(context.postId, game.statsScope);
    let streak = context.userId
      ? await getStreak(context.userId)
      : EMPTY_STREAK;
    let campaignProgress = game.campaignProgress;

    if (finished) {
      stats = await recordCompletion(
        context.postId,
        identity,
        solved,
        attempts.length,
        game.mode === 'daily' && context.userId
          ? {
              userId: context.userId,
              username: context.username ?? 'unknown',
              puzzleDate: (game.puzzle as DailyPuzzle).date,
            }
          : null,
        game.statsScope
      );
      if (game.mode === 'daily' && context.userId) {
        streak = await recordStreak(
          context.userId,
          (game.puzzle as DailyPuzzle).date
        );
      }
      if (game.mode === 'campaign' && game.level !== null) {
        campaignProgress = await recordCampaignCompletion(
          identity,
          game.level,
          solved,
          attempts.length
        );
      }
    }

    const response: HypothesisResponse = {
      status: 'ok',
      solved,
      finished,
      attemptsUsed: attempts.length,
      attemptsRemaining: attemptsRemaining(attempts.length),
      attempt,
      attempts,
      hiddenRule: finished ? game.puzzle.hiddenRule : null,
      shareLine: finished
        ? buildShareLine(
            {
              number: game.puzzle.number,
              mode: game.mode,
              level: game.level,
            },
            attempts,
            solved
          )
        : null,
      user: getUserPayload(streak),
      stats: getStatsPayload(stats),
      campaign: campaignPayload(campaignProgress),
    };

    return c.json(response);
  } catch (error) {
    console.error('Failed to evaluate Counterpoint hypothesis:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage(error) },
      500
    );
  }
});

api.post('/campaign/retry', async (c) => {
  if (!context.postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  try {
    const body = await c.req.json<{ level?: unknown }>();
    const level = parseLevel(body.level);
    const identity = getIdentity();
    const progress = await getCampaignProgress(identity);
    if (
      level < 1 ||
      level > CAMPAIGN_LEVEL_COUNT ||
      !isCampaignLevelUnlocked(progress, level)
    ) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'That campaign case is not unlocked.' },
        403
      );
    }

    await clearSession(identity, context.postId, `campaign:${level}`);
    return c.json({ status: 'ok' as const });
  } catch (error) {
    console.error('Failed to retry Counterpoint campaign case:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage(error) },
      500
    );
  }
});

export { api };
