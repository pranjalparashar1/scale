import test from 'node:test';
import assert from 'node:assert/strict';
import { cropOf, ghostKey, readPrefs } from '../align.js';

test('the ghost is the last photo of the same kind from an earlier day', () => {
  const keys = new Set(['2026-12-20/body', '2026-12-24/body', '2026-12-25/body', '2026-12-23/face']);
  assert.equal(ghostKey(keys, 'body', '2026-12-25'), '2026-12-24/body');
  assert.equal(ghostKey(keys, 'face', '2026-12-25'), '2026-12-23/face');
  assert.equal(ghostKey(keys, 'body', '2026-12-20'), null);
  assert.equal(ghostKey(new Set(), 'face', '2026-12-25'), null);
});

test('a camera frame of any shape gives an upright 3 to 4 picture from its middle', () => {
  assert.deepEqual(cropOf(1080, 1440), { x: 0, y: 0, w: 1080, h: 1440 });
  assert.deepEqual(cropOf(1920, 1440), { x: 420, y: 0, w: 1080, h: 1440 });
  assert.deepEqual(cropOf(1080, 1920), { x: 0, y: 240, w: 1080, h: 1440 });
});

test('the ghost starts at 30% on the front camera, and a damaged record starts afresh', () => {
  assert.deepEqual(readPrefs(null), { ghost: 30, side: 'user' });
  assert.deepEqual(readPrefs('{oops'), { ghost: 30, side: 'user' });
  assert.deepEqual(readPrefs('{"ghost":140,"side":"sideways"}'), { ghost: 100, side: 'user' });
  assert.deepEqual(readPrefs('{"ghost":0,"side":"environment"}'), { ghost: 0, side: 'environment' });
});
