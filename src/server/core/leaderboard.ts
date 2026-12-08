import { context, redis, reddit } from '@devvit/web/server';
import type {
  FriendEntry,
  LeaderboardEntry,
  LeaderboardPayload,
  LeaderboardScope,
} from '../../shared/api.js';
import {
  LEADERBOARD_LIMIT,
  MAX_FRIENDS,
  reverseRank,
} from '../../shared/leaderboard.js';
import {
  allTimeLeaderboardKey,
  dailyLeaderboardKey,
  dailyResultKey,
  friendsKey,
  getPlayerProfileFrom,
} from './store.js';

type RedisLike = Omit<typeof redis, 'global'>;

export class LeaderboardError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 404 = 400
  ) {
    super(message);
  }
}

function parseNumber(value: string | undefined, fallback = 0): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function getFriends(userId: string): Promise<FriendEntry[]> {
  const stored = await redis.hGetAll(friendsKey(userId));
  return Object.entries(stored)
    .map(([friendUserId, username]) => ({
      userId: friendUserId,
      username,
    }))
    .sort((a, b) => a.username.localeCompare(b.username));
}

export async function addFriend(
  userId: string,
  rawUsername: string
): Promise<{ friend: FriendEntry; friends: FriendEntry[] }> {
  const username = rawUsername.trim().replace(/^u\//i, '').replace(/^@/, '');

  if (!/^[A-Za-z0-9_-]{3,20}$/.test(username)) {
    throw new LeaderboardError('Enter a valid Reddit username.');
  }
  if (username.toLowerCase() === context.username?.toLowerCase()) {
    throw new LeaderboardError('You cannot add yourself as a rival.');
  }

  const user = await reddit.getUserByUsername(username);
  if (!user) {
    throw new LeaderboardError('That Reddit user could not be found.', 404);
  }
  if (user.id === userId) {
    throw new LeaderboardError('You cannot add yourself as a rival.');
  }

  const existing = await redis.hGet(friendsKey(userId), user.id);
  if (!existing) {
    const friendCount = await redis.hLen(friendsKey(userId));
    if (friendCount >= MAX_FRIENDS) {
      throw new LeaderboardError(
        `You can save up to ${MAX_FRIENDS} rivals. Remove one before adding another.`
      );
    }
  }

  const friend = { userId: user.id, username: user.username };
  await redis.hSet(friendsKey(userId), {
    [friend.userId]: friend.username,
  });
  return { friend, friends: await getFriends(userId) };
}

export async function removeFriend(
  userId: string,
  friendUserId: string
): Promise<FriendEntry[]> {
  if (!/^t2_[A-Za-z0-9]+$/.test(friendUserId)) {
    throw new LeaderboardError('That rival ID is not valid.');
  }
  await redis.hDel(friendsKey(userId), [friendUserId]);
  return getFriends(userId);
}

async function allTimeEntry(
  client: RedisLike,
  userId: string,
  rank: number
): Promise<LeaderboardEntry> {
  const profile = await getPlayerProfileFrom(client, userId);
  return {
    rank,
    userId,
    username: profile.username,
    isViewer: userId === context.userId,
    totalPlays: profile.plays,
    totalSolves: profile.solves,
    averageAttempts:
      profile.plays > 0
        ? Math.round((profile.totalAttempts / profile.plays) * 10) / 10
        : null,
    dailyAttempts: null,
    dailySolved: null,
    completedAt: null,
  };
}

async function dailyEntry(
  date: string,
  userId: string,
  rank: number
): Promise<LeaderboardEntry | null> {
  const result = await redis.hGetAll(dailyResultKey(date, userId));
  if (!result.username) {
    return null;
  }

  return {
    rank,
    userId,
    username: result.username,
    isViewer: userId === context.userId,
    totalPlays: null,
    totalSolves: null,
    averageAttempts: null,
    dailyAttempts: parseNumber(result.attempts),
    dailySolved: result.solved === 'true',
    completedAt: parseNumber(result.completedAt),
  };
}

function basePayload(
  scope: LeaderboardScope,
  title: string,
  description: string,
  friends: FriendEntry[]
): LeaderboardPayload {
  return {
    status: 'ok',
    scope,
    title,
    description,
    entries: [],
    viewerRank: null,
    totalPlayers: 0,
    friends,
    subredditName: context.subredditName ?? null,
    globalAvailable: false,
    updatedAt: Date.now(),
  };
}

async function globalBoard(
  friends: FriendEntry[]
): Promise<LeaderboardPayload> {
  let client: RedisLike = redis;
  let globalAvailable = true;

  try {
    await redis.global.zCard(allTimeLeaderboardKey());
    client = redis.global;
  } catch {
    globalAvailable = false;
  }

  const totalPlayers = await client.zCard(allTimeLeaderboardKey());
  const ranked = await client.zRange(
    allTimeLeaderboardKey(),
    0,
    LEADERBOARD_LIMIT - 1,
    { by: 'rank', reverse: true }
  );
  const entries = await Promise.all(
    ranked.map((item, index) => allTimeEntry(client, item.member, index + 1))
  );

  let viewerRank: number | null = null;
  if (context.userId) {
    const lowestFirstRank = await client.zRank(
      allTimeLeaderboardKey(),
      context.userId
    );
    if (lowestFirstRank !== undefined) {
      viewerRank = reverseRank(totalPlayers, lowestFirstRank);
    }
  }

  return {
    ...basePayload(
      'global',
      'Global',
      globalAvailable
        ? 'All-time rankings across communities with Global Redis enabled.'
        : 'Global Redis is not approved yet, so this shows this community’s all-time rankings.',
      friends
    ),
    entries,
    viewerRank,
    totalPlayers,
    globalAvailable,
  };
}

async function localBoard(
  date: string,
  friends: FriendEntry[]
): Promise<LeaderboardPayload> {
  const key = dailyLeaderboardKey(date);
  const totalPlayers = await redis.zCard(key);
  const ranked = await redis.zRange(key, 0, LEADERBOARD_LIMIT - 1, {
    by: 'rank',
    reverse: true,
  });
  const entryResults = await Promise.all(
    ranked.map((item, index) => dailyEntry(date, item.member, index + 1))
  );
  const entries = entryResults.filter(
    (entry): entry is LeaderboardEntry => entry !== null
  );

  let viewerRank: number | null = null;
  if (context.userId) {
    const lowestFirstRank = await redis.zRank(key, context.userId);
    if (lowestFirstRank !== undefined) {
      viewerRank = reverseRank(totalPlayers, lowestFirstRank);
    }
  }

  return {
    ...basePayload(
      'local',
      'Community',
      `Today’s puzzle rankings for r/${context.subredditName ?? 'this community'}.`,
      friends
    ),
    entries,
    viewerRank,
    totalPlayers,
  };
}

async function friendsBoard(
  date: string,
  viewerId: string,
  friends: FriendEntry[]
): Promise<LeaderboardPayload> {
  const candidateIds = [
    ...new Set([viewerId, ...friends.map((friend) => friend.userId)]),
  ];
  const scored = await Promise.all(
    candidateIds.map(async (userId) => ({
      userId,
      score: await redis.zScore(dailyLeaderboardKey(date), userId),
    }))
  );
  const ranked = scored
    .filter(
      (item): item is { userId: string; score: number } =>
        item.score !== undefined
    )
    .sort((a, b) => b.score - a.score);
  const entryResults = await Promise.all(
    ranked.map((item, index) => dailyEntry(date, item.userId, index + 1))
  );
  const entries = entryResults.filter(
    (entry): entry is LeaderboardEntry => entry !== null
  );

  return {
    ...basePayload(
      'friends',
      'Friends',
      'Today’s puzzle among you and your saved rivals.',
      friends
    ),
    entries,
    viewerRank: entries.find((entry) => entry.isViewer)?.rank ?? null,
    totalPlayers: entries.length,
  };
}

export async function getLeaderboard(
  scope: LeaderboardScope,
  date: string
): Promise<LeaderboardPayload> {
  const friends = context.userId ? await getFriends(context.userId) : [];

  if (scope === 'global') {
    return globalBoard(friends);
  }
  if (scope === 'friends') {
    if (!context.userId) {
      return {
        ...basePayload(
          'friends',
          'Friends',
          'Sign in to add rivals and compare today’s results.',
          []
        ),
      };
    }
    return friendsBoard(date, context.userId, friends);
  }
  return localBoard(date, friends);
}
