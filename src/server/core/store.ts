import { redis } from '@devvit/web/server';
import type { AttemptRecord } from '../../shared/api.js';
import {
  allTimeLeaderboardScore,
  dailyLeaderboardScore,
} from '../../shared/leaderboard.js';
import { utcDayNumber } from '../../shared/puzzles.js';

export type StoredSession = {
  puzzleDate: string;
  attempts: AttemptRecord[];
  finished: boolean;
  solved: boolean;
  updatedAt: number;
};

export type StreakState = {
  current: number;
  best: number;
  freezes: number;
  lastDate: string | null;
};

export type StatsState = {
  plays: number;
  solves: number;
  totalAttempts: number;
};

export type PlayerProfile = {
  userId: string;
  username: string;
  plays: number;
  solves: number;
  totalAttempts: number;
  lastPlayedDate: string;
};

export type CompletionPlayer = {
  userId: string;
  username: string;
  puzzleDate: string;
};

export type CampaignProgress = {
  completedLevels: number[];
  bestAttempts: Record<string, number>;
};

type RedisLike = Omit<typeof redis, 'global'>;

const SESSION_PREFIX = 'cp:v1:session';
const STATS_PREFIX = 'cp:v1:stats';
const STREAK_PREFIX = 'cp:v1:streak';
const PLAYER_PREFIX = 'cp:v1:player';
const ALL_TIME_LEADERBOARD_KEY = 'cp:v1:leaderboard:all-time';
const DAILY_LEADERBOARD_PREFIX = 'cp:v1:leaderboard:daily';
const DAILY_RESULT_PREFIX = 'cp:v1:daily-result';
const FRIENDS_PREFIX = 'cp:v1:friends';
const CAMPAIGN_PREFIX = 'cp:v1:campaign';

function sessionKey(
  identity: string,
  postId: string,
  sessionScope: string
): string {
  const scopeSuffix = sessionScope ? `:${sessionScope}` : '';
  return `${SESSION_PREFIX}:${identity}:${postId}${scopeSuffix}`;
}

function statsKey(postId: string, statsScope = ''): string {
  const scopeSuffix = statsScope ? `:${statsScope}` : '';
  return `${STATS_PREFIX}:${postId}${scopeSuffix}`;
}

function streakKey(userId: string): string {
  return `${STREAK_PREFIX}:${userId}`;
}

export function playerProfileKey(userId: string): string {
  return `${PLAYER_PREFIX}:${userId}`;
}

export function allTimeLeaderboardKey(): string {
  return ALL_TIME_LEADERBOARD_KEY;
}

export function dailyLeaderboardKey(date: string): string {
  return `${DAILY_LEADERBOARD_PREFIX}:${date}`;
}

export function dailyResultKey(date: string, userId: string): string {
  return `${DAILY_RESULT_PREFIX}:${date}:${userId}`;
}

export function friendsKey(userId: string): string {
  return `${FRIENDS_PREFIX}:${userId}`;
}

function campaignKey(identity: string): string {
  return `${CAMPAIGN_PREFIX}:${identity}`;
}

function parseNumber(value: string | undefined, fallback = 0): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function getSession(
  identity: string,
  postId: string,
  puzzleDate: string,
  sessionScope = ''
): Promise<StoredSession> {
  const stored = await redis.get(sessionKey(identity, postId, sessionScope));
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as StoredSession;
      if (
        parsed.puzzleDate === puzzleDate &&
        Array.isArray(parsed.attempts) &&
        typeof parsed.finished === 'boolean' &&
        typeof parsed.solved === 'boolean'
      ) {
        return parsed;
      }
    } catch {
      // Ignore malformed state and start a clean session.
    }
  }

  return {
    puzzleDate,
    attempts: [],
    finished: false,
    solved: false,
    updatedAt: Date.now(),
  };
}

export async function saveSession(
  identity: string,
  postId: string,
  session: StoredSession,
  sessionScope = ''
): Promise<void> {
  await redis.set(
    sessionKey(identity, postId, sessionScope),
    JSON.stringify({ ...session, updatedAt: Date.now() })
  );
}

export async function clearSession(
  identity: string,
  postId: string,
  sessionScope: string
): Promise<void> {
  await redis.del(sessionKey(identity, postId, sessionScope));
}

export async function getStats(
  postId: string,
  statsScope = ''
): Promise<StatsState> {
  const key = statsKey(postId, statsScope);
  const [plays, solves, totalAttempts] = await Promise.all([
    redis.hGet(key, 'plays'),
    redis.hGet(key, 'solves'),
    redis.hGet(key, 'totalAttempts'),
  ]);

  return {
    plays: parseNumber(plays),
    solves: parseNumber(solves),
    totalAttempts: parseNumber(totalAttempts),
  };
}

export async function recordCompletion(
  postId: string,
  identity: string,
  solved: boolean,
  attemptsUsed: number,
  player: CompletionPlayer | null,
  statsScope = ''
): Promise<StatsState> {
  const key = statsKey(postId, statsScope);
  const firstCompletion =
    (await redis.hSetNX(key, `completed:${identity}`, '1')) === 1;

  if (!firstCompletion) {
    return getStats(postId, statsScope);
  }

  await Promise.all([
    redis.hIncrBy(key, 'plays', 1),
    redis.hIncrBy(key, 'solves', solved ? 1 : 0),
    redis.hIncrBy(key, 'totalAttempts', attemptsUsed),
  ]);

  if (player) {
    try {
      await recordPlayerCompletion(player, solved, attemptsUsed);
    } catch (error) {
      console.error('Failed to update Counterpoint leaderboards:', error);
    }
  }

  return getStats(postId, statsScope);
}

export async function getPlayerProfileFrom(
  client: RedisLike,
  userId: string
): Promise<PlayerProfile> {
  const profile = await client.hGetAll(playerProfileKey(userId));
  return {
    userId,
    username: profile.username || 'unknown',
    plays: parseNumber(profile.plays),
    solves: parseNumber(profile.solves),
    totalAttempts: parseNumber(profile.totalAttempts),
    lastPlayedDate: profile.lastPlayedDate || '',
  };
}

export async function getPlayerProfile(userId: string): Promise<PlayerProfile> {
  return getPlayerProfileFrom(redis, userId);
}

async function writePlayerCompletion(
  client: RedisLike,
  player: CompletionPlayer,
  solved: boolean,
  attemptsUsed: number,
  completedAt: number
): Promise<boolean> {
  const profileKey = playerProfileKey(player.userId);
  const resultKey = dailyResultKey(player.puzzleDate, player.userId);
  const firstDailyResult =
    (await client.hSetNX(resultKey, 'recorded', '1')) === 1;
  if (!firstDailyResult) {
    return false;
  }

  await Promise.all([
    client.hSet(profileKey, {
      userId: player.userId,
      username: player.username,
      lastPlayedDate: player.puzzleDate,
    }),
    client.hIncrBy(profileKey, 'plays', 1),
    client.hIncrBy(profileKey, 'solves', solved ? 1 : 0),
    client.hIncrBy(profileKey, 'totalAttempts', attemptsUsed),
    client.hSet(resultKey, {
      userId: player.userId,
      username: player.username,
      puzzleDate: player.puzzleDate,
      solved: String(solved),
      attempts: String(attemptsUsed),
      completedAt: String(completedAt),
    }),
    client.zAdd(dailyLeaderboardKey(player.puzzleDate), {
      member: player.userId,
      score: dailyLeaderboardScore(solved, attemptsUsed, completedAt),
    }),
  ]);

  const profile = await getPlayerProfileFrom(client, player.userId);
  await client.zAdd(allTimeLeaderboardKey(), {
    member: player.userId,
    score: allTimeLeaderboardScore(profile.solves, profile.totalAttempts),
  });
  return true;
}

async function recordPlayerCompletion(
  player: CompletionPlayer,
  solved: boolean,
  attemptsUsed: number
): Promise<void> {
  const completedAt = Date.now();
  await writePlayerCompletion(redis, player, solved, attemptsUsed, completedAt);

  try {
    await writePlayerCompletion(
      redis.global,
      player,
      solved,
      attemptsUsed,
      completedAt
    );
  } catch (error) {
    console.warn('Global Redis is unavailable; using local rankings.', error);
  }
}

export async function getCampaignProgress(
  identity: string
): Promise<CampaignProgress> {
  const stored = await redis.get(campaignKey(identity));
  if (!stored) {
    return { completedLevels: [], bestAttempts: {} };
  }

  try {
    const parsed = JSON.parse(stored) as CampaignProgress;
    return {
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((level) => Number.isInteger(level))
        : [],
      bestAttempts:
        parsed.bestAttempts && typeof parsed.bestAttempts === 'object'
          ? parsed.bestAttempts
          : {},
    };
  } catch {
    return { completedLevels: [], bestAttempts: {} };
  }
}

export async function recordCampaignCompletion(
  identity: string,
  level: number,
  solved: boolean,
  attemptsUsed: number
): Promise<CampaignProgress> {
  const progress = await getCampaignProgress(identity);
  if (!solved) {
    return progress;
  }

  const completedLevels = [
    ...new Set([...progress.completedLevels, level]),
  ].sort((a, b) => a - b);
  const previousBest = progress.bestAttempts[String(level)];
  const bestAttempts = {
    ...progress.bestAttempts,
    [String(level)]:
      previousBest === undefined
        ? attemptsUsed
        : Math.min(previousBest, attemptsUsed),
  };
  const nextProgress = { completedLevels, bestAttempts };
  await redis.set(campaignKey(identity), JSON.stringify(nextProgress));
  return nextProgress;
}

export async function getStreak(userId: string): Promise<StreakState> {
  const [current, best, freezes, lastDate] = await Promise.all([
    redis.hGet(streakKey(userId), 'current'),
    redis.hGet(streakKey(userId), 'best'),
    redis.hGet(streakKey(userId), 'freezes'),
    redis.hGet(streakKey(userId), 'lastDate'),
  ]);

  return {
    current: parseNumber(current),
    best: parseNumber(best),
    freezes: parseNumber(freezes, 1),
    lastDate: lastDate || null,
  };
}

export async function recordStreak(
  userId: string,
  date: string
): Promise<StreakState> {
  const currentState = await getStreak(userId);
  if (currentState.lastDate === date) {
    return currentState;
  }

  let current = currentState.current;
  let freezes = currentState.freezes;

  if (currentState.lastDate) {
    const gap = utcDayNumber(date) - utcDayNumber(currentState.lastDate);
    if (gap === 1) {
      current += 1;
    } else if (gap === 2 && freezes > 0) {
      freezes -= 1;
      current += 1;
    } else {
      current = 1;
    }
  } else {
    current = 1;
  }

  const nextState: StreakState = {
    current,
    best: Math.max(currentState.best, current),
    freezes,
    lastDate: date,
  };

  await Promise.all([
    redis.hSet(streakKey(userId), {
      current: String(nextState.current),
      best: String(nextState.best),
      freezes: String(nextState.freezes),
      lastDate: nextState.lastDate ?? '',
    }),
  ]);

  return nextState;
}
