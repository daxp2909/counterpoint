/* eslint-disable @typescript-eslint/no-floating-promises */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CARD_UNIVERSE,
  createEmptyRule,
  evaluateRule,
  findCounterexample,
  formatRule,
  parseRule,
  rulesEquivalent,
  type Rule,
} from './game.js';

const evenRule: Rule = {
  conditions: [{ attribute: 'count', operator: 'isEven', value: null }],
};

const coralEvenRule: Rule = {
  conditions: [
    { attribute: 'color', operator: 'is', value: 'coral' },
    { attribute: 'count', operator: 'isEven', value: null },
  ],
};

test('card universe contains all 36 deterministic cards', () => {
  assert.equal(CARD_UNIVERSE.length, 36);
  assert.equal(new Set(CARD_UNIVERSE.map((card) => card.id)).size, 36);
});

test('rules evaluate correctly against cards', () => {
  const coralCircleTwo = CARD_UNIVERSE.find(
    (card) =>
      card.color === 'coral' && card.shape === 'circle' && card.count === 2
  );
  const azureCircleTwo = CARD_UNIVERSE.find(
    (card) =>
      card.color === 'azure' && card.shape === 'circle' && card.count === 2
  );

  assert.ok(coralCircleTwo);
  assert.ok(azureCircleTwo);
  assert.equal(evaluateRule(evenRule, coralCircleTwo), true);
  assert.equal(evaluateRule(coralEvenRule, coralCircleTwo), true);
  assert.equal(evaluateRule(coralEvenRule, azureCircleTwo), false);
});

test('equivalent rules are detected across the full universe', () => {
  const sameEvenRule: Rule = {
    conditions: [
      { attribute: 'count', operator: 'is', value: 2 },
      { attribute: 'count', operator: 'greaterThan', value: 0 },
    ],
  };

  assert.equal(rulesEquivalent(evenRule, sameEvenRule), false);

  const duplicateEvenRule: Rule = {
    conditions: [{ attribute: 'count', operator: 'isEven', value: null }],
  };
  assert.equal(rulesEquivalent(evenRule, duplicateEvenRule), true);
});

test('counterexample always distinguishes the two rules', () => {
  const counterexample = findCounterexample(coralEvenRule, evenRule);
  assert.ok(counterexample);
  assert.notEqual(
    evaluateRule(coralEvenRule, counterexample),
    evaluateRule(evenRule, counterexample)
  );
});

test('rule parser rejects malformed input', () => {
  assert.equal(parseRule(null), null);
  assert.equal(parseRule({ conditions: [] }), null);
  assert.equal(
    parseRule({
      conditions: [{ attribute: 'color', operator: 'isEven', value: null }],
    }),
    null
  );
  assert.equal(
    parseRule({
      conditions: [{ attribute: 'count', operator: 'is', value: 9 }],
    }),
    null
  );
});

test('rule parser accepts valid rules and formats them', () => {
  const parsed = parseRule(coralEvenRule);
  assert.ok(parsed);
  assert.equal(formatRule(parsed), 'color is coral AND count is even');
  assert.deepEqual(parseRule(createEmptyRule()), createEmptyRule());
});
