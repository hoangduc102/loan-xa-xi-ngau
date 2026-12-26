import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_OPTIONS } from '../src/net/types.ts';
import { settle, type Choice } from '../src/ui/choice.ts';

const pick: Choice = {
  char: 'li', level: 0, kind: '1v1', mode: '1v1', options: DEFAULT_OPTIONS, hat: 0, name: 'An', players: 2, char2: 'meo', apart: false,
};

test('chance draws somebody else every time, and leaves the choice itself alone', () => {
  assert.deepEqual(settle(pick), pick);
  const [one, both] = [{ ...pick, char: null }, { ...pick, char: null, char2: null }];
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) {
    assert.notEqual(settle(one).char, 'meo', 'not the one the friend picked');
    const s = settle(both);
    assert.notEqual(s.char, s.char2);
    seen.add(s.char);
  }
  assert.equal(seen.size, 17, 'everybody gets a turn');
  assert.equal(one.char, null);
});
