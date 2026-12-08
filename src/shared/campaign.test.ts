/* eslint-disable @typescript-eslint/no-floating-promises */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMPAIGN_LEVEL_COUNT,
  getCampaignLevel,
  validateCampaignLibrary,
} from './campaign.js';
import { evaluateRule, parseRule, rulesEquivalent } from './game.js';

test('campaign contains twelve validated levels', () => {
  assert.equal(CAMPAIGN_LEVEL_COUNT, 12);
  assert.deepEqual(validateCampaignLibrary(), []);
});

test('campaign levels are deterministic', () => {
  assert.deepEqual(getCampaignLevel(1), getCampaignLevel(1));
  assert.notDeepEqual(getCampaignLevel(1), getCampaignLevel(2));
});

test('every campaign rule is representable by the structured parser', () => {
  for (let level = 1; level <= CAMPAIGN_LEVEL_COUNT; level += 1) {
    const parsed = parseRule(getCampaignLevel(level).hiddenRule);
    assert.ok(parsed);
    assert.ok(rulesEquivalent(parsed, getCampaignLevel(level).hiddenRule));
  }
});

test('campaign evidence matches its hidden rule', () => {
  for (let level = 1; level <= CAMPAIGN_LEVEL_COUNT; level += 1) {
    const puzzle = getCampaignLevel(level);
    assert.ok(puzzle.startingEvidence.some((item) => item.follows));
    assert.ok(puzzle.startingEvidence.some((item) => !item.follows));
    for (const item of puzzle.startingEvidence) {
      assert.equal(evaluateRule(puzzle.hiddenRule, item.card), item.follows);
    }
  }
});

test('advanced campaign levels use two conditions and tighter evidence', () => {
  for (let level = 9; level <= CAMPAIGN_LEVEL_COUNT; level += 1) {
    const puzzle = getCampaignLevel(level);
    assert.equal(puzzle.hiddenRule.conditions.length, 2);
    assert.equal(puzzle.startingEvidence.length, 2);
  }
});
