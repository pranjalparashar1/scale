import test from 'node:test';
import assert from 'node:assert/strict';
import { outlinePath, parseOutlines, placeNear, sanitizeOutlines, STEPS, tipFor } from '../outline.js';

const BODY = {
  head: [150, 40], chin: [150, 85], shoulderL: [108, 100], shoulderR: [192, 100], waistL: [122, 165], waistR: [178, 165],
  hipL: [116, 200], hipR: [184, 200], legL: [122, 350], legR: [178, 350],
};
const FACE = { eyeL: [120, 170], eyeR: [180, 170], head: [150, 70], chin: [150, 280], sideL: [80, 170], sideR: [220, 170] };
const without = (places, ...names) => Object.fromEntries(Object.entries(places).filter(([name]) => !names.some((n) => name.startsWith(n))));
const numbers = (path) => path.match(/-?[\d.]+/g).map(Number);
const lowest = (path) => Math.max(...numbers(path).filter((_, n) => n % 2 === 1));
const highest = (path) => Math.min(...numbers(path).filter((_, n) => n % 2 === 1));

test('1.94.0: the outline goes through every place that was tapped', () => {
  for (const [kind, places] of Object.entries({ body: BODY, face: FACE })) {
    const path = outlinePath(kind, places);
    for (const [name, [x, y]] of Object.entries(places)) {
      if (name === 'shoulderL' || name === 'shoulderR' || name.startsWith('eye')) continue; // rounded off, and a line beyond the eyes
      assert.ok(path.includes(`${x.toFixed(1)} ${y.toFixed(1)}`), `${kind} ${name}`);
    }
  }
});

test('1.94.0: the outline ends where the mirror ends', () => {
  assert.ok(lowest(outlinePath('body', BODY)) >= 350);
  assert.ok(lowest(outlinePath('body', without(BODY, 'leg'))) <= 200);
  assert.ok(lowest(outlinePath('body', without(BODY, 'leg', 'hip'))) <= 165);
  assert.ok(highest(outlinePath('body', without(BODY, 'head'))) > 40); // the jaw is drawn, the top isn't
  assert.ok(highest(outlinePath('body', without(BODY, 'head', 'chin'))) > 80);
});

test('1.94.0: any places left out still give a clean line, and too few give none', () => {
  for (const [kind, places] of Object.entries({ body: BODY, face: FACE })) {
    const names = Object.keys(places);
    for (let bits = 0; bits < 2 ** names.length; bits += 1) {
      const some = Object.fromEntries(names.map((name, n) => [name, bits & (1 << n) ? places[name] : null]));
      const count = Object.values(some).filter(Boolean).length;
      const path = outlinePath(kind, some);
      assert.doesNotMatch(path, /NaN|Infinity|undefined/, JSON.stringify(some));
      if (count < 3) assert.equal(path, '');
      if (path) assert.ok(numbers(path).every((n) => n > -150 && n < 550), JSON.stringify(some));
    }
  }
});

test('1.94.0: left and right tapped the other way round give the same outline', () => {
  const swapped = { ...BODY, hipL: BODY.hipR, hipR: BODY.hipL, legL: BODY.legR, legR: BODY.legL };
  assert.equal(outlinePath('body', swapped), outlinePath('body', BODY));
});

test('1.94.0: a side that is not in the photo mirrors the other', () => {
  assert.equal(outlinePath('body', without(BODY, 'waistR')), outlinePath('body', BODY));
});

test('1.94.0: places tapped on top of each other break nothing', () => {
  for (const kind of ['body', 'face']) {
    const same = Object.fromEntries(STEPS[kind].map(([name]) => [name, [150, 200]]));
    assert.doesNotMatch(outlinePath(kind, same), /NaN|Infinity/);
  }
});

test('1.94.0: a finger takes the nearest dot within reach', () => {
  assert.equal(placeNear(BODY, [150, 80], 10), 'chin');
  assert.equal(placeNear(BODY, [150, 60], 10), null);
  assert.equal(placeNear({ head: null }, [0, 0], 500), null);
});

test('1.94.0: a damaged record starts afresh, and only known places inside the picture are kept', () => {
  for (const bad of [null, '{oops', 'null', '[]', '7', '{"body":{"head":[1,2]}}', '{"body":5,"face":[1]}']) {
    assert.deepEqual(parseOutlines(bad), { own: {}, off: [] });
  }
  const saved = { body: { ...BODY, tail: [1, 2], head: [150, -20], chin: ['a', 3] }, off: ['body', 'face', 'x'] };
  const { own, off } = parseOutlines(JSON.stringify(saved));
  assert.deepEqual(own.body, { ...without(BODY, 'chin'), head: [150, 0] });
  assert.deepEqual(off, ['body']);
  assert.deepEqual(sanitizeOutlines(undefined), {});
});

test('1.171.0: an outline keeps the angle the phone had, and a damaged one is left out', () => {
  assert.deepEqual(sanitizeOutlines({ face: { ...FACE, tilt: [14.2, -1] } }).face.tilt, [14.2, -1]);
  for (const tilt of [undefined, null, 14, [14], ['a', 1], [95, 0], [0, 200]]) assert.equal('tilt' in sanitizeOutlines({ face: { ...FACE, tilt } }).face, false);
  assert.deepEqual(sanitizeOutlines({ face: { tilt: [14, 0] } }), {});
  assert.equal(outlinePath('face', { ...FACE, tilt: [14, 0] }), outlinePath('face', FACE));
});

test('1.185.0: every place that is asked for says what it means, and its left and right are mirrored', () => {
  for (const [name] of Object.values(STEPS).flat()) {
    const { figure, at, view: [x, y, size], words } = tipFor(name);
    assert.ok(['body', 'face'].includes(figure) && words.endsWith('.'), name);
    assert.ok(at[0] > x && at[0] < x + size && at[1] > y && at[1] < y + size, `${name} is in its picture`);
    if (name.endsWith('L')) assert.equal(at[0] + tipFor(name.replace(/L$/, 'R')).at[0], 300);
  }
});
