import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// The rule for where Scale opens is a script in index.html, so it is taken from there
const source = fs.readFileSync('index.html', 'utf8').match(/function homePage\(\) \{[\s\S]*?\n {10}\}/)[0];

function homePageAt(time, saved) {
  const now = new Date(time);
  const context = {
    Date: class {
      constructor() {
        return now;
      }
    },
    localStorage: { getItem: (key) => (key === 'scale.v1.state' ? saved : null) },
  };
  return vm.runInNewContext(`${source}; homePage()`, context);
}
const withDay = (key, day) => JSON.stringify({ settings: {}, entries: { [key]: day } });

test('Scale opens on the calendar from 5 until weight and sleep are both in', () => {
  const at = (time, day) => homePageAt(`2026-03-04T${time}`, withDay('2026-03-04', day));
  assert.equal(at('05:00', {}), 'calendar');
  assert.equal(at('08:00', { weightKg: 80 }), 'calendar');
  assert.equal(at('08:00', { sleepHours: 7 }), 'calendar');
  assert.equal(at('08:00', { calories: 500 }), 'calendar');
  assert.equal(at('08:00', { weightKg: 80, sleepHours: 7 }), 'number');
  assert.equal(at('23:59', {}), 'calendar');
});

test('Before 5 Scale opens on the number', () => {
  assert.equal(homePageAt('2026-03-04T00:00', withDay('2026-03-03', {})), 'number');
  assert.equal(homePageAt('2026-03-04T04:59', withDay('2026-03-03', {})), 'number');
});

test("Yesterday's entries do not count for today", () => {
  assert.equal(homePageAt('2026-03-04T07:00', withDay('2026-03-03', { weightKg: 80, sleepHours: 7 })), 'calendar');
});

test('With nothing saved, or nothing readable, the morning opens on the calendar', () => {
  assert.equal(homePageAt('2026-03-04T07:00', null), 'calendar');
  assert.equal(homePageAt('2026-03-04T07:00', '{oops'), 'calendar');
});
