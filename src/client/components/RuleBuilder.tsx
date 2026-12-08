import {
  COLORS,
  COUNTS,
  SHAPES,
  formatRule,
  type Attribute,
  type Operator,
  type Rule,
  type RuleCondition,
} from '../../shared/game.js';

type RuleBuilderProps = {
  value: Rule;
  onChange: (rule: Rule) => void;
  disabled?: boolean;
};

const ATTRIBUTE_LABELS: Record<Attribute, string> = {
  color: 'Color',
  shape: 'Shape',
  count: 'Count',
};

const OPERATOR_LABELS: Record<Operator, string> = {
  is: 'is',
  isNot: 'is not',
  isEven: 'is even',
  isOdd: 'is odd',
  lessThan: 'is less than',
  greaterThan: 'is greater than',
};

function operatorsFor(attribute: Attribute): Operator[] {
  return attribute === 'count'
    ? ['is', 'isNot', 'isEven', 'isOdd', 'lessThan', 'greaterThan']
    : ['is', 'isNot'];
}

function defaultCondition(attribute: Attribute): RuleCondition {
  if (attribute === 'color') {
    return { attribute, operator: 'is', value: COLORS[0] };
  }
  if (attribute === 'shape') {
    return { attribute, operator: 'is', value: SHAPES[0] };
  }
  return { attribute, operator: 'isEven', value: null };
}

function valuesFor(condition: RuleCondition) {
  if (condition.operator === 'isEven' || condition.operator === 'isOdd') {
    return [];
  }

  if (condition.attribute === 'color') {
    return COLORS.map((value) => ({ value, label: value }));
  }

  if (condition.attribute === 'shape') {
    return SHAPES.map((value) => ({ value, label: value }));
  }

  return COUNTS.map((value) => ({ value, label: String(value) }));
}

function updateCondition(
  condition: RuleCondition,
  patch: Partial<RuleCondition>
): RuleCondition {
  const next: RuleCondition = { ...condition, ...patch };

  if (patch.attribute) {
    return defaultCondition(patch.attribute);
  }

  if (patch.operator) {
    if (patch.operator === 'isEven' || patch.operator === 'isOdd') {
      return { ...next, value: null };
    }
    const options = valuesFor(next);
    const currentValue = next.value;
    const stillValid = options.some(
      (option) => String(option.value) === String(currentValue)
    );
    return {
      ...next,
      value: stillValid ? currentValue : (options[0]?.value ?? null),
    };
  }

  return next;
}

export function RuleBuilder({
  value,
  onChange,
  disabled = false,
}: RuleBuilderProps) {
  const setCondition = (index: number, condition: RuleCondition) => {
    onChange({
      conditions: value.conditions.map((current, currentIndex) =>
        currentIndex === index ? condition : current
      ),
    });
  };

  const addCondition = () => {
    if (value.conditions.length >= 2) {
      return;
    }
    onChange({
      conditions: [...value.conditions, defaultCondition('count')],
    });
  };

  const removeCondition = (index: number) => {
    if (value.conditions.length <= 1) {
      return;
    }
    onChange({
      conditions: value.conditions.filter(
        (_, currentIndex) => currentIndex !== index
      ),
    });
  };

  return (
    <section className="cp-rule-builder" aria-labelledby="rule-builder-title">
      <div className="cp-section-heading">
        <div>
          <p className="cp-eyebrow">Your hypothesis</p>
          <h2 id="rule-builder-title">Build today’s rule</h2>
        </div>
        <span className="cp-rule-preview">{formatRule(value)}</span>
      </div>

      <div className="cp-conditions">
        {value.conditions.map((condition, index) => {
          const operators = operatorsFor(condition.attribute);
          const values = valuesFor(condition);
          const needsValue =
            condition.operator !== 'isEven' && condition.operator !== 'isOdd';

          return (
            <div className="cp-condition-row" key={index}>
              <label>
                <span>Attribute</span>
                <select
                  value={condition.attribute}
                  disabled={disabled}
                  onChange={(event) =>
                    setCondition(
                      index,
                      updateCondition(condition, {
                        attribute: event.target.value as Attribute,
                      })
                    )
                  }
                >
                  {Object.entries(ATTRIBUTE_LABELS).map(
                    ([attribute, label]) => (
                      <option value={attribute} key={attribute}>
                        {label}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label>
                <span>Test</span>
                <select
                  value={condition.operator}
                  disabled={disabled}
                  onChange={(event) =>
                    setCondition(
                      index,
                      updateCondition(condition, {
                        operator: event.target.value as Operator,
                      })
                    )
                  }
                >
                  {operators.map((operator) => (
                    <option value={operator} key={operator}>
                      {OPERATOR_LABELS[operator]}
                    </option>
                  ))}
                </select>
              </label>

              {needsValue && (
                <label>
                  <span>Value</span>
                  <select
                    value={String(condition.value ?? '')}
                    disabled={disabled}
                    onChange={(event) => {
                      const rawValue = event.target.value;
                      const nextValue =
                        condition.attribute === 'count'
                          ? Number(rawValue)
                          : rawValue;
                      setCondition(index, { ...condition, value: nextValue });
                    }}
                  >
                    {values.map((option) => (
                      <option value={String(option.value)} key={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {value.conditions.length > 1 && (
                <button
                  className="cp-remove-condition"
                  type="button"
                  disabled={disabled}
                  onClick={() => removeCondition(index)}
                  aria-label={`Remove condition ${index + 1}`}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="cp-builder-footer">
        {value.conditions.length < 2 ? (
          <button
            className="cp-text-button"
            type="button"
            disabled={disabled}
            onClick={addCondition}
          >
            + Add AND condition
          </button>
        ) : (
          <span className="cp-muted">Two-condition rule</span>
        )}
      </div>
    </section>
  );
}
