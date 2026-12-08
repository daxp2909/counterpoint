export const COLORS = ['coral', 'azure', 'gold'] as const;
export const SHAPES = ['circle', 'triangle', 'square'] as const;
export const COUNTS = [1, 2, 3, 4] as const;

export const MAX_ATTEMPTS = 5;
export const LIBRARY_VERSION = 1;
export const EPOCH_DATE = '2026-12-08';

export type Color = (typeof COLORS)[number];
export type Shape = (typeof SHAPES)[number];
export type Attribute = 'color' | 'shape' | 'count';
export type Operator =
  'is' | 'isNot' | 'isEven' | 'isOdd' | 'lessThan' | 'greaterThan';

export type Card = {
  id: string;
  color: Color;
  shape: Shape;
  count: number;
};

export type RuleCondition = {
  attribute: Attribute;
  operator: Operator;
  value: string | number | null;
};

export type Rule = {
  conditions: RuleCondition[];
};

export const CARD_UNIVERSE: Card[] = COLORS.flatMap((color) =>
  SHAPES.flatMap((shape) =>
    COUNTS.map((count) => ({
      id: `${color}-${shape}-${count}`,
      color,
      shape,
      count,
    }))
  )
);

const COLOR_SET = new Set<string>(COLORS);
const SHAPE_SET = new Set<string>(SHAPES);
const COUNT_SET = new Set<number>(COUNTS);
const ATTRIBUTE_SET = new Set<string>(['color', 'shape', 'count']);
const OPERATOR_SET = new Set<string>([
  'is',
  'isNot',
  'isEven',
  'isOdd',
  'lessThan',
  'greaterThan',
]);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseRule(value: unknown): Rule | null {
  if (!isRecord(value) || !Array.isArray(value.conditions)) {
    return null;
  }

  if (value.conditions.length < 1 || value.conditions.length > 2) {
    return null;
  }

  const conditions: RuleCondition[] = [];

  for (const rawCondition of value.conditions) {
    if (!isRecord(rawCondition)) {
      return null;
    }

    const attribute = rawCondition.attribute;
    const operator = rawCondition.operator;
    const conditionValue = rawCondition.value;

    if (
      typeof attribute !== 'string' ||
      !ATTRIBUTE_SET.has(attribute) ||
      typeof operator !== 'string' ||
      !OPERATOR_SET.has(operator)
    ) {
      return null;
    }

    const typedAttribute = attribute as Attribute;
    const typedOperator = operator as Operator;

    if (
      (typedAttribute === 'color' || typedAttribute === 'shape') &&
      typedOperator !== 'is' &&
      typedOperator !== 'isNot'
    ) {
      return null;
    }

    if (typedOperator === 'isEven' || typedOperator === 'isOdd') {
      if (typedAttribute !== 'count' || conditionValue !== null) {
        return null;
      }
      conditions.push({
        attribute: typedAttribute,
        operator: typedOperator,
        value: null,
      });
      continue;
    }

    if (typedOperator === 'is' || typedOperator === 'isNot') {
      if (typedAttribute === 'color') {
        if (
          typeof conditionValue !== 'string' ||
          !COLOR_SET.has(conditionValue)
        ) {
          return null;
        }
      } else if (typedAttribute === 'shape') {
        if (
          typeof conditionValue !== 'string' ||
          !SHAPE_SET.has(conditionValue)
        ) {
          return null;
        }
      } else if (
        typeof conditionValue !== 'number' ||
        !COUNT_SET.has(conditionValue)
      ) {
        return null;
      }

      conditions.push({
        attribute: typedAttribute,
        operator: typedOperator,
        value: conditionValue,
      });
      continue;
    }

    if (
      typedAttribute !== 'count' ||
      typeof conditionValue !== 'number' ||
      !COUNT_SET.has(conditionValue)
    ) {
      return null;
    }

    conditions.push({
      attribute: typedAttribute,
      operator: typedOperator,
      value: conditionValue,
    });
  }

  const first = conditions[0];
  const second = conditions[1];
  if (
    first &&
    second &&
    first.attribute === second.attribute &&
    first.operator === second.operator &&
    first.value === second.value
  ) {
    return null;
  }

  return { conditions };
}

export function evaluateCondition(
  condition: RuleCondition,
  card: Card
): boolean {
  switch (condition.attribute) {
    case 'color':
      return condition.operator === 'is'
        ? card.color === condition.value
        : card.color !== condition.value;
    case 'shape':
      return condition.operator === 'is'
        ? card.shape === condition.value
        : card.shape !== condition.value;
    case 'count':
      switch (condition.operator) {
        case 'is':
          return card.count === condition.value;
        case 'isNot':
          return card.count !== condition.value;
        case 'isEven':
          return card.count % 2 === 0;
        case 'isOdd':
          return card.count % 2 === 1;
        case 'lessThan':
          return card.count < Number(condition.value);
        case 'greaterThan':
          return card.count > Number(condition.value);
      }
  }
}

export function evaluateRule(rule: Rule, card: Card): boolean {
  return rule.conditions.every((condition) =>
    evaluateCondition(condition, card)
  );
}

export function rulesEquivalent(first: Rule, second: Rule): boolean {
  return CARD_UNIVERSE.every(
    (card) => evaluateRule(first, card) === evaluateRule(second, card)
  );
}

function cardComplexity(card: Card): number {
  const colorIndex = COLORS.indexOf(card.color);
  const shapeIndex = SHAPES.indexOf(card.shape);
  return card.count * 10 + colorIndex * 3 + shapeIndex;
}

export function findCounterexample(
  hypothesis: Rule,
  hiddenRule: Rule
): Card | undefined {
  return CARD_UNIVERSE.filter(
    (card) => evaluateRule(hypothesis, card) !== evaluateRule(hiddenRule, card)
  ).sort((first, second) => {
    const complexityDifference = cardComplexity(first) - cardComplexity(second);
    if (complexityDifference !== 0) {
      return complexityDifference;
    }

    const firstHidden = evaluateRule(hiddenRule, first);
    const secondHidden = evaluateRule(hiddenRule, second);
    if (firstHidden !== secondHidden) {
      return firstHidden ? -1 : 1;
    }

    return first.id.localeCompare(second.id);
  })[0];
}

export function formatCondition(condition: RuleCondition): string {
  switch (condition.operator) {
    case 'is':
      return `${condition.attribute} is ${condition.value}`;
    case 'isNot':
      return `${condition.attribute} is not ${condition.value}`;
    case 'isEven':
      return 'count is even';
    case 'isOdd':
      return 'count is odd';
    case 'lessThan':
      return `count is less than ${condition.value}`;
    case 'greaterThan':
      return `count is greater than ${condition.value}`;
  }
}

export function formatRule(rule: Rule): string {
  return rule.conditions.map(formatCondition).join(' AND ');
}

export function formatCard(card: Card): string {
  const shapeLabel =
    card.shape === 'circle'
      ? 'circle'
      : card.shape === 'triangle'
        ? 'triangle'
        : 'square';
  const plural = card.count === 1 ? '' : 's';
  return `${card.count} ${card.color} ${shapeLabel}${plural}`;
}

const SHAPE_GLYPHS: Record<Shape, string> = {
  circle: '●',
  triangle: '▲',
  square: '■',
};

const COLOR_GLYPHS: Record<Color, string> = {
  coral: 'R',
  azure: 'B',
  gold: 'G',
};

export function cardGlyph(card: Card): string {
  return `${SHAPE_GLYPHS[card.shape]}${COLOR_GLYPHS[card.color]}${card.count}`;
}

export function createEmptyRule(): Rule {
  return {
    conditions: [{ attribute: 'color', operator: 'is', value: 'coral' }],
  };
}
