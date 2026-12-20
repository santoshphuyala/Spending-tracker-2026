// Minimal recursive-descent arithmetic parser. Only decimal numbers, unary
// signs, parentheses, and + - * / are accepted; no JavaScript is evaluated.
export function evaluateArithmetic(expression) {
  const source = String(expression ?? '').replace(/×/g, '*').replace(/÷/g, '/');
  if (!source.trim() || source.length > 256) return null;
  let cursor = 0;
  const skipSpaces = () => { while (/\s/.test(source[cursor] || '')) cursor += 1; };

  const parseExpression = () => {
    let value = parseTerm();
    while (true) {
      skipSpaces();
      const operator = source[cursor];
      if (operator !== '+' && operator !== '-') return value;
      cursor += 1;
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
  };

  const parseTerm = () => {
    let value = parseUnary();
    while (true) {
      skipSpaces();
      const operator = source[cursor];
      if (operator !== '*' && operator !== '/') return value;
      cursor += 1;
      const right = parseUnary();
      value = operator === '*' ? value * right : value / right;
    }
  };

  const parseUnary = () => {
    skipSpaces();
    if (source[cursor] === '+' || source[cursor] === '-') {
      const operator = source[cursor++];
      const value = parseUnary();
      return operator === '-' ? -value : value;
    }
    return parsePrimary();
  };

  const parsePrimary = () => {
    skipSpaces();
    if (source[cursor] === '(') {
      cursor += 1;
      const value = parseExpression();
      skipSpaces();
      if (source[cursor] !== ')') throw new Error('Missing closing parenthesis');
      cursor += 1;
      return value;
    }

    const start = cursor;
    let digits = 0;
    while (/\d/.test(source[cursor] || '')) { cursor += 1; digits += 1; }
    if (source[cursor] === '.') {
      cursor += 1;
      while (/\d/.test(source[cursor] || '')) { cursor += 1; digits += 1; }
    }
    if (!digits) throw new Error('Expected a number');
    return Number(source.slice(start, cursor));
  };

  try {
    const value = parseExpression();
    skipSpaces();
    return cursor === source.length && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
