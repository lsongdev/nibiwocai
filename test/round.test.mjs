import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { formatTime, shuffle, tiltAction } from '../round.js';

test('round time stays nonnegative and rounds up until expiry', () => {
  assert.deepEqual([90, 60.2, 1, .1, 0, -1].map(formatTime), ['1:30', '1:01', '0:01', '0:01', '0:00', '0:00']);
});

test('shuffle returns exactly the original words in a new order', () => {
  const original = ['春天', '生日', '云朵'];
  const played = shuffle([...original], () => 0);
  assert.notDeepEqual(played, original);
  assert.deepEqual([...played].sort(), [...original].sort());
});

test('all existing dictionaries remain usable', async () => {
  for (const key of ['default', 'chengyu', 'richang', 'wangluo', 'gequ']) {
    const words = JSON.parse(await readFile(new URL('../data/'+key+'.json', import.meta.url), 'utf8'));
    assert.ok(words.length > 10 && words.every(word => typeof word === 'string'), key);
  }
});

test('tilt action has a neutral zone and handles both landscape directions', () => {
  assert.equal(tiltAction(0, 0, 90), 'neutral');
  assert.equal(tiltAction(22, 0, 90), null);
  assert.equal(tiltAction(40, 0, 90), 'correct');
  assert.equal(tiltAction(40, 0, 270), 'skip');
  assert.equal(tiltAction(null, null, 90), null);
});
