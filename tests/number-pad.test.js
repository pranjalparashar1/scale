import test from 'node:test';
import assert from 'node:assert/strict';
import { canType, isComplete, readTyped } from '../number-pad.js';

// Types a number key by key, as the pad allows it, up to where it is complete
function type(name, keys, last = 72) {
  let digits = '';
  for (const key of keys) {
    assert.ok(canType(name, digits + key, last), `${name}: ${key} after ${digits}`);
    assert.equal(isComplete(name, digits, last), false, `${name}: ${digits} is not complete yet`);
    digits += key;
  }
  return { ...readTyped(name, digits, last), isDone: isComplete(name, digits, last) };
}

test('the point in a weight comes by itself', () => {
  assert.deepEqual(type('weight', '7140'), { value: 71.4, text: '71.40 kg', half: '', isDone: true });
  assert.deepEqual(type('weight', '10420'), { value: 104.2, text: '104.20 kg', half: '', isDone: true });
  assert.equal(type('weight', '714').value, 71.4);
  assert.equal(type('weight', '71').value, 71);
  assert.equal(type('weight', '3550').value, 35.5, 'a light one');
  assert.equal(type('weight', '21050', 205).value, 210.5, 'a heavy one');
  assert.equal(canType('weight', '0'), false);
});

test('so does the colon in a time, with the likely half of the day', () => {
  assert.deepEqual(type('bed', '1130'), { value: 23 * 60 + 30, text: '11:30', half: 'PM', isDone: true });
  assert.deepEqual(type('wake', '715'), { value: 7 * 60 + 15, text: '7:15', half: 'AM', isDone: true });
  assert.equal(type('bed', '1215').value, 15, 'just after midnight');
  assert.equal(type('bed', '100').value, 60, 'one at night');
  assert.equal(type('bed', '100').isDone, false, 'which can still become 10:00');
  assert.equal(type('bed', '1000').value, 22 * 60);
  assert.equal(type('wake', '7').value, 7 * 60);
  assert.equal(type('wake', '11').value, 11 * 60);
  assert.equal(type('wake', '12').value, 12 * 60, 'noon');
  assert.equal(readTyped('bed', '930', 72, false).value, 9 * 60 + 30, 'after a night shift');
});

test('every time of the clock can be typed, and no other', () => {
  const seen = new Set();
  const go = (digits) => {
    if (digits.length > 2) {
      const { value } = readTyped('bed', digits, 72, false);
      assert.ok(value >= 0 && value < 720);
      seen.add(value);
    }
    for (const key of '0123456789') if (canType('bed', digits + key)) go(digits + key);
  };
  go('');
  assert.equal(seen.size, 720);
});

test('calories take up to four digits', () => {
  assert.deepEqual(type('calories', '1900'), { value: 1900, text: '1,900 kcal', half: '', isDone: true });
  assert.equal(type('calories', '450').isDone, false);
  assert.equal(type('calories', '0').value, 0);
  assert.equal(canType('calories', '00'), false);
});
