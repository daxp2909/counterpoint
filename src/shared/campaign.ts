import {
  CARD_UNIVERSE,
  evaluateRule,
  rulesEquivalent,
  type Rule,
} from './game.js';
import type { StartingEvidence } from './puzzles.js';

export type CampaignDifficulty = 'Foundation' | 'Intermediate' | 'Advanced';

export type CampaignLevel = {
  id: string;
  number: number;
  title: string;
  brief: string;
  difficulty: CampaignDifficulty;
  hiddenRule: Rule;
  startingEvidence: StartingEvidence[];
};

type CampaignLevelDefinition = Omit<CampaignLevel, 'id' | 'startingEvidence'>;

const LEVELS: CampaignLevelDefinition[] = [
  {
    number: 1,
    title: 'The coral lead',
    brief:
      'Start with one color and learn how counterexamples narrow the field.',
    difficulty: 'Foundation',
    hiddenRule: {
      conditions: [{ attribute: 'color', operator: 'is', value: 'coral' }],
    },
  },
  {
    number: 2,
    title: 'Round suspect',
    brief: 'A different attribute takes the spotlight.',
    difficulty: 'Foundation',
    hiddenRule: {
      conditions: [{ attribute: 'shape', operator: 'is', value: 'circle' }],
    },
  },
  {
    number: 3,
    title: 'A pair tells a story',
    brief: 'Counts are evidence too. Find the exact number.',
    difficulty: 'Foundation',
    hiddenRule: {
      conditions: [{ attribute: 'count', operator: 'is', value: 2 }],
    },
  },
  {
    number: 4,
    title: 'The azure exclusion',
    brief: 'Sometimes the rule is about what a card is not.',
    difficulty: 'Foundation',
    hiddenRule: {
      conditions: [{ attribute: 'color', operator: 'isNot', value: 'azure' }],
    },
  },
  {
    number: 5,
    title: 'Even evidence',
    brief: 'Move from exact values to number patterns.',
    difficulty: 'Intermediate',
    hiddenRule: {
      conditions: [{ attribute: 'count', operator: 'isEven', value: null }],
    },
  },
  {
    number: 6,
    title: 'Under three',
    brief: 'Comparisons create boundaries. Find the right side of this one.',
    difficulty: 'Intermediate',
    hiddenRule: {
      conditions: [{ attribute: 'count', operator: 'lessThan', value: 3 }],
    },
  },
  {
    number: 7,
    title: 'No squares allowed',
    brief: 'Combine exclusion with a new shape.',
    difficulty: 'Intermediate',
    hiddenRule: {
      conditions: [{ attribute: 'shape', operator: 'isNot', value: 'square' }],
    },
  },
  {
    number: 8,
    title: 'Above two',
    brief: 'The mirror of Level 6. Watch which cards cross the line.',
    difficulty: 'Intermediate',
    hiddenRule: {
      conditions: [{ attribute: 'count', operator: 'greaterThan', value: 2 }],
    },
  },
  {
    number: 9,
    title: 'Coral after dark',
    brief: 'Two conditions must both be true. Evidence gets tighter.',
    difficulty: 'Advanced',
    hiddenRule: {
      conditions: [
        { attribute: 'color', operator: 'is', value: 'coral' },
        { attribute: 'count', operator: 'isEven', value: null },
      ],
    },
  },
  {
    number: 10,
    title: 'The short circle',
    brief: 'A shape and a count boundary work together.',
    difficulty: 'Advanced',
    hiddenRule: {
      conditions: [
        { attribute: 'shape', operator: 'is', value: 'circle' },
        { attribute: 'count', operator: 'lessThan', value: 3 },
      ],
    },
  },
  {
    number: 11,
    title: 'Not azure, odd count',
    brief: 'Exclusion and parity leave fewer obvious clues.',
    difficulty: 'Advanced',
    hiddenRule: {
      conditions: [
        { attribute: 'color', operator: 'isNot', value: 'azure' },
        { attribute: 'count', operator: 'isOdd', value: null },
      ],
    },
  },
  {
    number: 12,
    title: 'The final pattern',
    brief: 'The campaign ends with a two-condition exclusion and parity rule.',
    difficulty: 'Advanced',
    hiddenRule: {
      conditions: [
        { attribute: 'shape', operator: 'isNot', value: 'square' },
        { attribute: 'count', operator: 'isEven', value: null },
      ],
    },
  },
];

export const CAMPAIGN_LEVEL_COUNT = LEVELS.length;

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

function evidenceForLevel(level: CampaignLevelDefinition): StartingEvidence[] {
  const follows = shuffle(
    CARD_UNIVERSE.filter((card) => evaluateRule(level.hiddenRule, card)),
    hashString(`campaign:${level.number}:follows`)
  );
  const breaks = shuffle(
    CARD_UNIVERSE.filter((card) => !evaluateRule(level.hiddenRule, card)),
    hashString(`campaign:${level.number}:breaks`)
  );

  if (level.difficulty === 'Advanced') {
    const firstFollow = follows[0];
    const firstBreak = breaks[0];
    if (!firstFollow || !firstBreak) {
      throw new Error(`Campaign level ${level.number} lacks evidence`);
    }
    return [
      { card: firstFollow, follows: true },
      { card: firstBreak, follows: false },
    ].sort((a, b) => a.card.id.localeCompare(b.card.id));
  }

  const useTwoFollows = level.number % 2 === 1;
  const selectedFollows = follows.slice(0, useTwoFollows ? 2 : 1);
  const selectedBreaks = breaks.slice(0, useTwoFollows ? 1 : 2);
  return [
    ...selectedFollows.map((card) => ({ card, follows: true })),
    ...selectedBreaks.map((card) => ({ card, follows: false })),
  ].sort((a, b) => a.card.id.localeCompare(b.card.id));
}

export function getCampaignLevel(levelNumber: number): CampaignLevel {
  if (!Number.isInteger(levelNumber)) {
    throw new Error('Campaign level must be an integer');
  }
  const definition = LEVELS[levelNumber - 1];
  if (!definition) {
    throw new Error(`Campaign level ${levelNumber} does not exist`);
  }

  return {
    ...definition,
    id: `counterpoint-campaign-${definition.number}`,
    startingEvidence: evidenceForLevel(definition),
  };
}

export function getCampaignLevelMetadata() {
  return LEVELS.map(({ number, title, brief, difficulty }) => ({
    number,
    title,
    brief,
    difficulty,
  }));
}

export function validateCampaignLibrary(): string[] {
  const errors: string[] = [];

  LEVELS.forEach((level, index) => {
    const follows = CARD_UNIVERSE.filter((card) =>
      evaluateRule(level.hiddenRule, card)
    );
    const breaks = CARD_UNIVERSE.filter(
      (card) => !evaluateRule(level.hiddenRule, card)
    );
    if (follows.length < 1 || breaks.length < 1) {
      errors.push(`Level ${level.number} lacks valid evidence cards`);
    }

    for (
      let otherIndex = index + 1;
      otherIndex < LEVELS.length;
      otherIndex += 1
    ) {
      const other = LEVELS[otherIndex];
      if (other && rulesEquivalent(level.hiddenRule, other.hiddenRule)) {
        errors.push(
          `Levels ${level.number} and ${other.number} are equivalent`
        );
      }
    }
  });

  return errors;
}
