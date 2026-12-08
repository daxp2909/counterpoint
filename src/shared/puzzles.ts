import {
  CARD_UNIVERSE,
  EPOCH_DATE,
  evaluateRule,
  rulesEquivalent,
  type Card,
  type Rule,
} from './game.js';

export type StartingEvidence = {
  card: Card;
  follows: boolean;
};

export type DailyPuzzle = {
  id: string;
  number: number;
  date: string;
  hiddenRule: Rule;
  startingEvidence: StartingEvidence[];
};

const RULES: Rule[] = [
  { conditions: [{ attribute: 'color', operator: 'is', value: 'coral' }] },
  { conditions: [{ attribute: 'color', operator: 'isNot', value: 'azure' }] },
  { conditions: [{ attribute: 'shape', operator: 'is', value: 'circle' }] },
  { conditions: [{ attribute: 'shape', operator: 'isNot', value: 'square' }] },
  { conditions: [{ attribute: 'count', operator: 'isEven', value: null }] },
  { conditions: [{ attribute: 'count', operator: 'isOdd', value: null }] },
  {
    conditions: [{ attribute: 'count', operator: 'lessThan', value: 3 }],
  },
  {
    conditions: [{ attribute: 'count', operator: 'greaterThan', value: 2 }],
  },
  {
    conditions: [
      { attribute: 'color', operator: 'is', value: 'coral' },
      { attribute: 'count', operator: 'isEven', value: null },
    ],
  },
  {
    conditions: [
      { attribute: 'shape', operator: 'is', value: 'circle' },
      { attribute: 'count', operator: 'lessThan', value: 3 },
    ],
  },
  {
    conditions: [
      { attribute: 'color', operator: 'isNot', value: 'azure' },
      { attribute: 'count', operator: 'isOdd', value: null },
    ],
  },
  {
    conditions: [
      { attribute: 'shape', operator: 'isNot', value: 'square' },
      { attribute: 'count', operator: 'isEven', value: null },
    ],
  },
  {
    conditions: [
      { attribute: 'color', operator: 'is', value: 'gold' },
      { attribute: 'shape', operator: 'is', value: 'triangle' },
    ],
  },
  {
    conditions: [
      { attribute: 'color', operator: 'is', value: 'azure' },
      { attribute: 'shape', operator: 'isNot', value: 'circle' },
    ],
  },
  {
    conditions: [
      { attribute: 'shape', operator: 'is', value: 'triangle' },
      { attribute: 'count', operator: 'greaterThan', value: 1 },
    ],
  },
  {
    conditions: [
      { attribute: 'color', operator: 'isNot', value: 'gold' },
      { attribute: 'count', operator: 'lessThan', value: 4 },
    ],
  },
];

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const random = seededRandom(seed);
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    const current = result[index];
    const next = result[target];
    if (current !== undefined && next !== undefined) {
      result[index] = next;
      result[target] = current;
    }
  }
  return result;
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function utcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function utcDayNumber(date: string): number {
  return Math.floor(new Date(`${date}T00:00:00.000Z`).getTime() / 86_400_000);
}

function dayIndexForDate(date: string): number {
  return utcDayNumber(date) - utcDayNumber(EPOCH_DATE);
}

function normalizeIndex(index: number, length: number): number {
  return ((index % length) + length) % length;
}

export function getPuzzleForDate(date: string): DailyPuzzle {
  if (!isValidDateString(date)) {
    throw new Error(`Invalid puzzle date: ${date}`);
  }

  const dayIndex = dayIndexForDate(date);
  const ruleIndex = normalizeIndex(dayIndex, RULES.length);
  const hiddenRule = RULES[ruleIndex];
  if (!hiddenRule) {
    throw new Error(`No rule configured for index ${ruleIndex}`);
  }

  const follows = shuffle(
    CARD_UNIVERSE.filter((card) => evaluateRule(hiddenRule, card)),
    hashString(`${date}:follows`)
  );
  const breaks = shuffle(
    CARD_UNIVERSE.filter((card) => !evaluateRule(hiddenRule, card)),
    hashString(`${date}:breaks`)
  );

  const useTwoFollows = normalizeIndex(dayIndex, 2) === 0;
  const selectedFollows = follows.slice(0, useTwoFollows ? 2 : 1);
  const selectedBreaks = breaks.slice(0, useTwoFollows ? 1 : 2);
  const startingEvidence: StartingEvidence[] = [
    ...selectedFollows.map((card) => ({ card, follows: true })),
    ...selectedBreaks.map((card) => ({ card, follows: false })),
  ].sort((first, second) => first.card.id.localeCompare(second.card.id));

  return {
    id: `counterpoint-${date}`,
    number: dayIndex + 1,
    date,
    hiddenRule,
    startingEvidence,
  };
}

export function validateRuleLibrary(): string[] {
  const errors: string[] = [];

  RULES.forEach((rule, index) => {
    const follows = CARD_UNIVERSE.filter((card) => evaluateRule(rule, card));
    const breaks = CARD_UNIVERSE.filter((card) => !evaluateRule(rule, card));
    if (follows.length < 2 || breaks.length < 1) {
      errors.push(`Rule ${index} does not have enough evidence cards`);
    }

    for (
      let otherIndex = index + 1;
      otherIndex < RULES.length;
      otherIndex += 1
    ) {
      const other = RULES[otherIndex];
      if (other && rulesEquivalent(rule, other)) {
        errors.push(`Rules ${index} and ${otherIndex} are equivalent`);
      }
    }
  });

  return errors;
}
