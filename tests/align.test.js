import test from 'node:test';
import assert from 'node:assert/strict';
import { cropOf, readPrefs } from '../align.js';

test('a camera frame of any shape gives an upright 3 to 4 picture from its middle', () => {
  assert.deepEqual(cropOf(1080, 1440), { x: 0, y: 0, w: 1080, h: 1440 });
  assert.deepEqual(cropOf(1920, 1440), { x: 420, y: 0, w: 1080, h: 1440 });
  assert.deepEqual(cropOf(1080, 1920), { x: 0, y: 240, w: 1080, h: 1440 });
});

test('it starts on the front camera, and a damaged record starts afresh', () => {
  assert.deepEqual(readPrefs(null), { side: 'user' });
  assert.deepEqual(readPrefs('{oops'), { side: 'user' });
  assert.deepEqual(readPrefs('{"side":"sideways"}'), { side: 'user' });
  assert.deepEqual(readPrefs('{"ghost":30,"side":"environment"}'), { side: 'environment' }); // as v1.91.0 kept it
});
