'use client';

import { useRef, useState } from 'react';
import type { AngleUnit } from '@/lib/astro/calculator';
import { evaluateExpression } from '@/lib/astro/calculator-expression';

const keyGroups = [
  {
    name: 'Functions and constants',
    className: 'functional-functions',
    keys: [
      ['xʸ', '^'],
      ['√', '√('],
      ['π', 'π'],
      ['sin', 'sin('],
      ['cos', 'cos('],
      ['tan', 'tan('],
      ['ln', 'ln('],
      ['log', 'log('],
      ['exp', 'exp('],
      ['(', '('],
      [')', ')'],
      ['e', 'e'],
    ],
  },
  {
    name: 'Numbers and operators',
    className: 'functional-numbers',
    keys: [
      ['1', '1'],
      ['2', '2'],
      ['3', '3'],
      ['÷', '÷'],
      ['4', '4'],
      ['5', '5'],
      ['6', '6'],
      ['×', '×'],
      ['7', '7'],
      ['8', '8'],
      ['9', '9'],
      ['−', '−'],
      ['0', '0'],
      ['.', '.'],
      ['+', '+'],
    ],
  },
  {
    name: 'Expression editing',
    className: 'functional-editing',
    keys: [
      ['←', 'left', 'Move cursor left'],
      ['→', 'right', 'Move cursor right'],
      ['⌫', 'backspace', 'Backspace'],
      ['Clear', 'clear', 'Clear current expression'],
      ['Enter ↵', 'next', 'Next expression'],
    ],
  },
];

function expressionFeedback(expression: string, angleUnit: AngleUnit) {
  try {
    const result = evaluateExpression(expression, angleUnit);
    return { result: Number(result.toPrecision(12)).toString() };
  } catch (problem) {
    return {
      error: problem instanceof Error ? problem.message : 'Calculation failed.',
    };
  }
}

function ExpressionResult({
  expression,
  angleUnit,
}: {
  expression: string;
  angleUnit: AngleUnit;
}) {
  if (!expression.trim()) return null;
  const { result, error } = expressionFeedback(expression, angleUnit);
  return error ? (
    <span className="functional-error">{error}</span>
  ) : (
    <output>= {result}</output>
  );
}

export default function FunctionalCalculator() {
  const [rows, setRows] = useState([{ id: 0, expression: '' }]);
  const [activeId, setActiveId] = useState(0);
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('degrees');
  const nextId = useRef(1);
  const inputs = useRef(new Map<number, HTMLInputElement>());

  function focusRow(id: number) {
    setActiveId(id);
    requestAnimationFrame(() => inputs.current.get(id)?.focus());
  }

  function addRow() {
    const id = nextId.current++;
    setRows((current) => [...current, { id, expression: '' }]);
    focusRow(id);
  }

  function editRow(id: number, expression: string) {
    if (expression.length > 512) return;
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, expression } : row)),
    );
  }

  function removeRow(index: number) {
    if (rows.length === 1) {
      editRow(rows[0].id, '');
      focusRow(rows[0].id);
      return;
    }
    setRows((current) => current.filter((row) => row.id !== rows[index].id));
    focusRow(rows[index + 1]?.id ?? rows[index - 1].id);
  }

  function advance() {
    const index = rows.findIndex((row) => row.id === activeId);
    if (rows[index + 1]) focusRow(rows[index + 1].id);
    else if (rows[index].expression.trim()) addRow();
    else focusRow(activeId);
  }

  function pressKey(key: string) {
    if (key === 'next') {
      advance();
      return;
    }
    const input = inputs.current.get(activeId);
    if (!input) return;

    let start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    if (key === 'left' || key === 'right') {
      const caret =
        start === end
          ? start + (key === 'left' ? -1 : 1)
          : key === 'left'
            ? start
            : end;
      const position = Math.max(0, Math.min(caret, input.value.length));
      input.focus();
      input.setSelectionRange(position, position);
      return;
    }

    const insertion = key === 'backspace' ? '' : key;
    if (key === 'backspace' && start === end) start = Math.max(0, start - 1);
    editRow(
      activeId,
      key === 'clear'
        ? ''
        : input.value.slice(0, start) + insertion + input.value.slice(end),
    );
    input.focus();
    requestAnimationFrame(() => {
      const caret = key === 'clear' ? 0 : start + insertion.length;
      input.setSelectionRange(caret, caret);
    });
  }

  return (
    <section
      className="functional-calculator"
      aria-label="Functional calculator"
    >
      <ol className="functional-expressions">
        {rows.map(({ id, expression }, index) => (
          <li key={id} className={id === activeId ? 'active' : undefined}>
            <span aria-hidden="true" className="functional-row-number">
              {index + 1}
            </span>
            <div className="functional-expression">
              <input
                aria-label={`Expression ${index + 1}`}
                placeholder={index === 0 ? 'Enter an expression' : undefined}
                autoComplete="off"
                spellCheck={false}
                maxLength={512}
                ref={(element) => {
                  if (element) inputs.current.set(id, element);
                  else inputs.current.delete(id);
                }}
                value={expression}
                onFocus={() => setActiveId(id)}
                onChange={(event) => editRow(id, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    advance();
                  }
                }}
              />
              <ExpressionResult expression={expression} angleUnit={angleUnit} />
            </div>
            <button
              type="button"
              aria-label={`Clear or remove expression ${index + 1}`}
              onClick={() => removeRow(index)}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      <div className="functional-toolbar">
        <button type="button" onClick={addRow}>
          + Expression
        </button>
        <fieldset aria-label="Angle units">
          <button
            type="button"
            aria-pressed={angleUnit === 'degrees'}
            onClick={() => setAngleUnit('degrees')}
          >
            Deg
          </button>
          <button
            type="button"
            aria-pressed={angleUnit === 'radians'}
            onClick={() => setAngleUnit('radians')}
          >
            Rad
          </button>
        </fieldset>
      </div>
      <div className="functional-keypad">
        {keyGroups.map(({ name, className, keys }) => (
          <fieldset key={name} className={className} aria-label={name}>
            {keys.map(([label, key, accessibleLabel]) => (
              <button
                key={key}
                type="button"
                data-key={key}
                aria-label={accessibleLabel}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pressKey(key)}
              >
                {label}
              </button>
            ))}
          </fieldset>
        ))}
      </div>
    </section>
  );
}
