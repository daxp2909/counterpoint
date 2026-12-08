import { MAX_ATTEMPTS } from './game.js';

export const MAX_FRIENDS = 25;
export const LEADERBOARD_LIMIT = 10;

export function allTimeLeaderboardScore(
  solves: number,
  totalAttempts: number
): number {
  return solves * 1_000_000 - totalAttempts;
}

export function dailyLeaderboardScore(
  solved: boolean,
  attempts: number,
  completedAt: number
): number {
  if (!solved) {
    return 0;
  }

  const completed = new Date(completedAt);
  const secondOfDay =
    completed.getUTCHours() * 3_600 +
    completed.getUTCMinutes() * 60 +
    completed.getUTCSeconds();
  const attemptBonus = MAX_ATTEMPTS - attempts + 1;

  // A one-attempt advantage outweighs any time-of-day tie-break.
  return attemptBonus * 100_000 - secondOfDay;
}

export function reverseRank(
  totalPlayers: number,
  zeroBasedLowestFirstRank: number
): number {
  return totalPlayers - zeroBasedLowestFirstRank;
}
