import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateArithmetic } from '../web/arithmetic.js';

test('evaluates arithmetic with precedence, parentheses, unary signs, and decimal values', () => {
  assert.equal(evaluateArithmetic('2 + 3 * 4'), 14);
  assert.equal(evaluateArithmetic('(2 + 3) × 4'), 20);
  assert.equal(evaluateArithmetic('-10 + 2.5'), -7.5);
  assert.equal(evaluateArithmetic('10 ÷ 4'), 2.5);
  assert.equal(evaluateArithmetic('.5 + 1.'), 1.5);
});

test('rejects malformed input, non-finite results, and JavaScript expressions', () => {
  assert.equal(evaluateArithmetic(''), null);
  assert.equal(evaluateArithmetic('2 +'), null);
  assert.equal(evaluateArithmetic('1 / 0'), null);
  assert.equal(evaluateArithmetic('2 ** 4'), null);
  assert.equal(evaluateArithmetic('globalThis.process.exit()'), null);
  assert.equal(evaluateArithmetic('1; alert(1)'), null);
  assert.equal(evaluateArithmetic('1'.repeat(257)), null);
});
