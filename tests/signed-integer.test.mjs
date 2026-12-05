import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSignedInteger, toggleIntegerSign } from '../src/games/math/signedInteger.ts';

test('signed counts accept integers and reject empty or malformed answers', () => {
  for (const [draft, value] of [['-7', -7], ['−4', -4], ['+3', 3], ['0', 0], [' 12 ', 12]]) {
    assert.equal(parseSignedInteger(draft), value);
  }
  for (const draft of ['', ' ', '-', '+', '3.2', '1e2', 'NaN', 'Infinity', '9007199254740992']) {
    assert.equal(parseSignedInteger(draft), null);
  }
});

test('the mobile sign button can toggle before or after entering digits', () => {
  for (const [draft, value] of [['', '-'], ['-', ''], ['12', '-12'], ['-12', '12'], ['+12', '-12'], ['−3', '3']]) {
    assert.equal(toggleIntegerSign(draft), value);
  }
  assert.equal(parseSignedInteger(toggleIntegerSign('7')), -7);
});
