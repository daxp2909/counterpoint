/* eslint-disable @typescript-eslint/no-floating-promises */
import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateRule } from './game.js';
import {
  getPuzzleForDate,
  isValidDateString,
  validateRuleLibrary,
} from './puzzles.js';

test('rule library has no equivalent or under-specified rules', () => {
  assert.deepEqual(validateRuleLibrary(), []);
});

test('daily puzzle selection is deterministic', () => {
  const first = getPuzzleForDate('2026-12-08');
  const second = getPuzzleForDate('2026-12-08');
  assert.deepEqual(first, second);
  assert.equal(first.number, 1);
});

test('different dates produce different puzzles', () => {
  const first = getPuzzleForDate('2026-12-08');
  const second = getPuzzleForDate('2026-12-09');
  assert.notEqual(first.id, second.id);
  assert.notDeepEqual(first.hiddenRule, second.hiddenRule);
});

test('starting evidence contains both follows and breaks examples', () => {
  for (let day = 0; day < 32; day += 1) {
    const date = new Date(Date.UTC(2026, 11, 8 + day))
      .toISOString()
      .slice(0, 10);
    const puzzle = getPuzzleForDate(date);
    assert.equal(puzzle.startingEvidence.length, 3);
    assert.ok(puzzle.startingEvidence.some((item) => item.follows));
    assert.ok(puzzle.startingEvidence.some((item) => !item.follows));

    for (const item of puzzle.startingEvidence) {
      assert.equal(evaluateRule(puzzle.hiddenRule, item.card), item.follows);
    }
  }
});

test('date validation rejects impossible dates', () => {
  assert.equal(isValidDateString('2026-12-08'), true);
  assert.equal(isValidDateString('2026-02-30'), false);
  assert.equal(isValidDateString('12-08-2026'), false);
});
