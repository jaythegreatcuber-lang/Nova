/**
 * Safe recursive-descent arithmetic & scientific expression evaluator.
 * Never uses eval() or new Function().
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' };

function tokenize(expr: string): Token[] {
  const normalized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\s+/g, '');

  const tokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        numStr += normalized[i++];
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) throw new Error('Invalid number');
      tokens.push({ type: 'number', value });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < normalized.length && /[a-zA-Z0-9]/.test(normalized[i])) {
        ident += normalized[i++];
      }
      tokens.push({ type: 'ident', value: ident.toLowerCase() });
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if ('+-*/^%!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected symbol "${ch}"`);
  }

  return tokens;
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) throw new Error('Invalid factorial');
  if (n > 170) return Infinity;
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

export function evaluateExpression(raw: string, useDegrees: boolean = true): number {
  const expr = raw.trim();
  if (!expr) return 0;

  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (x: number) => (useDegrees ? (x * Math.PI) / 180 : x);

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek() as { value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { value: string }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek() as { value: string }).value.match(/^[*/%]$/)) {
      const op = (consume() as { value: string }).value;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Cannot divide by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '+') {
      consume();
      return parseUnary();
    }
    if (tok?.type === 'op' && tok.value === '-') {
      consume();
      return -parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek()?.type === 'op' && (peek() as { value: string }).value === '!') {
      consume();
      val = factorial(val);
    }
    return val;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Incomplete expression');

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      return val;
    }

    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'pi') return Math.PI;
      if (tok.value === 'e') return Math.E;

      let arg: number;
      if (peek()?.type === 'paren' && (peek() as { value: string }).value === '(') {
        consume();
        arg = parseExpression();
        const close = consume();
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error('Missing closing parenthesis');
        }
      } else {
        arg = parseUnary();
      }

      switch (tok.value) {
        case 'sin':
          return Math.sin(toRad(arg));
        case 'cos':
          return Math.cos(toRad(arg));
        case 'tan':
          return Math.tan(toRad(arg));
        case 'sqrt':
          if (arg < 0) throw new Error('Invalid square root');
          return Math.sqrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Invalid logarithm');
          return Math.log(arg);
        case 'log':
          if (arg <= 0) throw new Error('Invalid logarithm');
          return Math.log10(arg);
        default:
          throw new Error(`Unknown function "${tok.value}"`);
      }
    }

    throw new Error('Invalid expression');
  }

  const result = parseExpression();
  if (pos < tokens.length) throw new Error('Unexpected trailing input');
  if (!Number.isFinite(result)) throw new Error('Result out of range');
  // Avoid floating noise like 0.30000000000000004
  return Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
}

export function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Error';
  if (Math.abs(num) >= 1e12 || (num !== 0 && Math.abs(num) < 1e-7)) {
    return num.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return num.toLocaleString('en-US', { maximumFractionDigits: 10 });
}
