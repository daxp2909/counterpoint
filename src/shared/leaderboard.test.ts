/* eslint-disable @typescript-eslint/no-floating-promises */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allTimeLeaderboardScore,
  dailyLeaderboardScore,
  reverseRank,
} from './leaderboard.js';

test('all-time score prioritizes solves, then fewer attempts', () => {
  assert.ok(allTimeLeaderboardScore(2, 10) > allTimeLeaderboardScore(1, 1));
  assert.ok(allTimeLeaderboardScore(2, 6) > allTimeLeaderboardScore(2, 8));
});

test('daily score gives fewer attempts priority over completion time', () => {
  const early = Date.UTC(2026, 11, 8, 23, 59);
  const late = Date.UTC(2026, 11, 8, 0, 1);
  assert.ok(
    dailyLeaderboardScore(true, 2, late) > dailyLeaderboardScore(true, 3, early)
  );
});

test('daily score breaks equal-attempt ties by earlier completion', () => {
  const early = Date.UTC(2026, 11, 8, 1, 0);
  const late = Date.UTC(2026, 11, 8, 12, 0);
  assert.ok(
    dailyLeaderboardScore(true, 3, early) > dailyLeaderboardScore(true, 3, late)
  );
});

test('unsolved daily runs rank below solved runs', () => {
  assert.equal(dailyLeaderboardScore(false, 5, Date.now()), 0);
  assert.ok(dailyLeaderboardScore(true, 5, Date.now()) > 0);
});

test('reverse rank converts Redis ascending rank to displayed rank', () => {
  assert.equal(reverseRank(10, 9), 1);
  assert.equal(reverseRank(10, 0), 10);
});
