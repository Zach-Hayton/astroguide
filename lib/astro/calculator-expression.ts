import { calculate, type AngleUnit } from './calculator.ts';

const operators = {
  '+': { precedence: 1, operation: 'add' },
  '-': { precedence: 1, operation: 'subtract' },
  '*': { precedence: 2, operation: 'multiply' },
  '/': { precedence: 2, operation: 'divide' },
  '^': { precedence: 3, operation: 'power' },
} as const;

export function evaluateExpression(expression: string, angleUnit: AngleUnit) {
  const source = expression.replace(/[×÷−√π]/g, (symbol) => {
    switch (symbol) {
      case '×':
        return '*';
      case '÷':
        return '/';
      case '−':
        return '-';
      case '√':
        return 'sqrt';
      default:
        return 'pi';
    }
  });
  const tokens =
    source.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z][a-z0-9]*|[^\s]/gi) ??
    [];
  let position = 0;

  function expect(token: string) {
    if (tokens[position] !== token)
      throw new SyntaxError(`Expected “${token}”.`);
    position++;
  }

  function readValue(): number {
    const token = tokens[position++];
    if (token === '+' || token === '-') {
      const value = readExpression(3);
      return token === '-' ? -value : value;
    }
    if (token === '(') {
      const value = readExpression(1);
      expect(')');
      return value;
    }
    if (token === 'pi') return Math.PI;
    if (token === 'e') return Math.E;
    if (token && /^[\d.]/.test(token) && Number.isFinite(Number(token))) {
      return Number(token);
    }

    switch (token) {
      case 'sin':
      case 'cos':
      case 'tan':
      case 'sqrt':
      case 'ln':
      case 'log':
      case 'log10':
      case 'exp': {
        expect('(');
        const operand = readExpression(1);
        expect(')');
        if (token === 'sin' || token === 'cos' || token === 'tan') {
          return calculate({
            mode: 'scientific',
            operation: token,
            operands: [operand],
            angleUnit,
          });
        }
        return calculate({
          mode: 'scientific',
          operation: token === 'log' ? 'log10' : token,
          operands: [operand],
        });
      }
      default:
        throw new SyntaxError(
          token ? `Unexpected “${token}”.` : 'Enter a number or expression.',
        );
    }
  }

  function readExpression(minimumPrecedence: number): number {
    let left = readValue();
    while (Object.hasOwn(operators, tokens[position])) {
      const { precedence, operation } =
        operators[tokens[position] as keyof typeof operators];
      if (precedence < minimumPrecedence) break;
      position++;
      // Equal-precedence powers are consumed on the right, so 2^3^2 = 2^(3^2).
      const right = readExpression(
        operation === 'power' ? precedence : precedence + 1,
      );
      left =
        operation === 'power'
          ? calculate({
              mode: 'scientific',
              operation,
              operands: [left, right],
            })
          : calculate({
              mode: 'functional',
              operation,
              operands: [left, right],
            });
    }
    return left;
  }

  const value = readExpression(1);
  if (position < tokens.length)
    throw new SyntaxError(`Unexpected “${tokens[position]}”.`);
  return value;
}
