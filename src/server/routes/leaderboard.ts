import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import type {
  AddFriendRequest,
  AddFriendResponse,
  ErrorResponse,
  LeaderboardPayload,
  LeaderboardScope,
} from '../../shared/api.js';
import {
  LeaderboardError,
  addFriend,
  getLeaderboard,
  removeFriend,
} from '../core/leaderboard.js';
import { getPuzzleForContext } from '../core/runtime.js';

const api = new Hono();

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown server error';
}

function isScope(value: string): value is LeaderboardScope {
  return value === 'global' || value === 'local' || value === 'friends';
}

api.get('/leaderboard', async (c) => {
  const scope = c.req.query('scope') ?? 'local';
  if (!isScope(scope)) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'That leaderboard scope is not valid.' },
      400
    );
  }

  try {
    const puzzle = await getPuzzleForContext();
    const payload = await getLeaderboard(scope, puzzle.date);
    return c.json<LeaderboardPayload>(payload);
  } catch (error) {
    console.error('Failed to load Counterpoint leaderboard:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage(error) },
      500
    );
  }
});

api.post('/friends', async (c) => {
  if (!context.userId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Sign in to add rivals.' },
      401
    );
  }

  try {
    const body = await c.req.json<AddFriendRequest>();
    if (typeof body.username !== 'string') {
      throw new LeaderboardError('Enter a Reddit username.');
    }
    const payload = await addFriend(context.userId, body.username);
    return c.json<AddFriendResponse>({ status: 'ok', ...payload });
  } catch (error) {
    const status = error instanceof LeaderboardError ? error.status : 500;
    if (!(error instanceof LeaderboardError)) {
      console.error('Failed to add Counterpoint rival:', error);
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage(error) },
      status
    );
  }
});

api.delete('/friends/:userId', async (c) => {
  if (!context.userId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Sign in to manage rivals.' },
      401
    );
  }

  try {
    const friendUserId = c.req.param('userId');
    const friends = await removeFriend(context.userId, friendUserId);
    return c.json({ status: 'ok' as const, friends });
  } catch (error) {
    const status = error instanceof LeaderboardError ? error.status : 500;
    if (!(error instanceof LeaderboardError)) {
      console.error('Failed to remove Counterpoint rival:', error);
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage(error) },
      status
    );
  }
});

export { api };
