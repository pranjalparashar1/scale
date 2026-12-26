import test from 'node:test';
import assert from 'node:assert/strict';
import { cropOf, isUltraWide, normalFront, readPrefs } from '../align.js';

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
  assert.deepEqual(readPrefs('{"side":"user","noLevel":true}'), { side: 'user', noLevel: true });
});

test('the normal front camera is found by the shape of its sensor, not by its name', () => {
  const size = (width, height) => ({ width: { max: width }, height: { max: height } });
  const cameras = [
    { id: 'wide', facing: ['user'], ...size(4032, 4032) },
    { id: 'back', facing: ['environment'], ...size(4032, 3024) },
    { id: 'front', facing: ['user'], ...size(4032, 3024) },
  ];
  assert.equal(isUltraWide(cameras[0]), true);
  assert.equal(isUltraWide(cameras[2]), false);
  assert.equal(isUltraWide({}), false);
  assert.equal(normalFront(cameras), 'front');
  assert.equal(normalFront(cameras.slice(0, 2)), null);
  assert.equal(normalFront([{ id: 'unknown' }]), null);
});
