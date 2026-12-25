import test from 'node:test';
import assert from 'node:assert/strict';
import { cutText, leaningBox, receiptTotals, tornEdge } from '../receipt.js';

test('the torn edge has whole bites, as far from the left end as from the right', () => {
  for (const width of [300, 320, 340, 375]) {
    const { count, step, r } = tornEdge(width);
    const first = step / 2 - r;
    const last = width - ((count - 0.5) * step + r);
    assert.ok(first > 0);
    assert.ok(Math.abs(first - last) < 1e-9);
  }
});

test('a name is cut only when it is too long, and then fits', () => {
  const measure = (text) => [...text].length;
  assert.equal(cutText('Egg', 3, measure), 'Egg');
  assert.equal(cutText('Chickpeas, raw', 8, measure), 'Chickpe…');
  assert.equal(cutText('Rice and dal', 6, measure), 'Rice…');
  assert.equal(cutText('Rice', 0, measure), '…');
});

test('a leaning paper gets the room its corners need', () => {
  assert.deepEqual(leaningBox(340, 600, 0), { width: 340, height: 600 });
  const quarter = leaningBox(340, 600, Math.PI / 2);
  assert.ok(Math.abs(quarter.width - 600) < 1e-9 && Math.abs(quarter.height - 340) < 1e-9);
  const slight = leaningBox(340, 600, 2 * Math.PI / 180);
  assert.ok(slight.width > 360 && slight.width < 361);
});

test('the totals say what is left or over', () => {
  assert.deepEqual(receiptTotals({ total: 1267, target: 2100, protein: 44.4 }), [
    ['Total', '1,267 kcal'], ['Target', '2,100'], ['Left', '833'], ['Protein', '44 g'],
  ]);
  assert.deepEqual(receiptTotals({ total: 2300, target: 2100, protein: 0 })[2], ['Over', '200']);
  assert.equal(receiptTotals({ total: 2300, target: 2100, protein: 0 }).length, 4);
  assert.deepEqual(receiptTotals({ total: 1267, target: 2100, protein: 44.4, showProtein: true }), [
    ['Total', '44 g', '1,267'], ['Target', '2,100'], ['Left', '833'],
  ]);
});
