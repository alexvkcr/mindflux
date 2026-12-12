import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSumHistory } from '../src/games/math/sumHistory.ts';
test('preserves order, zeros and repeated digits', () => {
  assert.deepEqual(buildSumHistory([4, 7, 0, 7]), [
    { previous: 0, value: 4, total: 4 },
    { previous: 4, value: 7, total: 11 },
    { previous: 11, value: 0, total: 11 },
    { previous: 11, value: 7, total: 18 }
  ]);
});
test('empty sequence and maximum length', () => {
  assert.deepEqual(buildSumHistory([]), []);
  const history = buildSumHistory(Array(50).fill(9));
  assert.equal(history.length, 50);
  assert.deepEqual(history.at(-1), { previous: 441, value: 9, total: 450 });
});
