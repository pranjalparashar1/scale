import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getFood, emptyFoodLog, rememberFood, addItems, sanitizeFoodLog } from '../food-core.js';
import { findFoods, findPacket, loadTables, openTables, searchTables } from '../food-table.js';

const usda = ['Bread, white\t266\t8.9\t25\tslice', 'Butter, whipped\t718\t0.5\t9', 'Crème fraîche\t292\t2.4\t30', 'Peanut butter, smooth\t598\t22.2\t32', 'Peanuts, raw\t567\t25.8\t28', ''].join('\n');
const packets = ['8900000000017\tacme peanut butter\t610\t24\t30', '96385074\tAcme Butter Biscuits\t480\t7\t12', '8900000000024\tAcme soya chunks\t345\t52\t500', '8900000000031\tACME PEANUT BUTTER\t600\t23', ''].join('\n');
const tables = openTables(usda, packets);
const names = (query, max = 6) => searchTables(tables, query, max).map(({ food }) => food.n);

test('every word typed must begin a word of the name, and the closest names come first', () => {
  assert.deepEqual(names('peanut butter'), ['Peanut butter, smooth', 'Acme peanut butter']);
  assert.deepEqual(names('butter peanut'), ['Peanut butter, smooth', 'Acme peanut butter']);
  assert.equal(names('butter')[0], 'Butter, whipped');
  assert.deepEqual(names('utter'), []);
  assert.deepEqual(names('creme'), ['Crème fraîche']);
  assert.deepEqual(names('biscuits acme'), ['Acme Butter Biscuits']);
  assert.deepEqual(names(''), []);
  assert.equal(names('a', 2).length, 2);
});

test('numbers and barcodes in a line are not searched', () => {
  assert.deepEqual(names('8900000000017'), []);
  assert.deepEqual(names('598'), []);
});

test('a line becomes a food with values per gram', () => {
  const [bread] = searchTables(tables, 'bread white', 1);
  assert.deepEqual(bread, { id: 'u:bread, white', isWhole: true, food: { n: 'Bread, white', u: 'g', k: 2.66, p: 0.089, a: 25, s: 1, w: 25, o: 'slice' } });
  // A whole pack given as one serving is not a usual amount
  assert.equal(searchTables(tables, 'soya', 1)[0].food.a, 100);
});

test('a barcode finds its packet with or without leading zeros', () => {
  assert.equal(findPacket(tables, '0096385074').food.n, 'Acme Butter Biscuits');
  assert.equal(findPacket(tables, '96385074').id, 'b:96385074');
  assert.equal(findPacket(tables, '9638507'), null);
  assert.equal(findPacket(null, '96385074'), null);
});

test('a found food can be logged and is kept with the log', () => {
  const { id, food } = findPacket(tables, '8900000000017');
  assert.equal(getFood(emptyFoodLog(), id), null);
  rememberFood(id, food);
  const { log } = addItems(emptyFoodLog(), '2026-12-24', [{ i: 'a', f: id, a: 30, m: 0, t: 500 }], '2026-12-24');
  assert.equal(log.days['2026-12-24'][0].k, 183);
  assert.deepEqual(sanitizeFoodLog(JSON.parse(JSON.stringify(log))).foods[id], food);
});

test('opening the tables tries again after it fails', async () => {
  await assert.rejects(loadTables(() => Promise.reject(new Error('offline'))));
  const opened = await loadTables((url) => Promise.resolve(url.includes('usda') ? usda : packets));
  assert.equal(opened.usda.lines.length, 5);
});

test('the tables that ship can be read: names, sane values, no barcode twice', () => {
  const text = (name) => readFileSync(new URL(`../food-data/${name}.txt`, import.meta.url), 'utf8');
  const shipped = openTables(text('usda-2'), text('packets-2'));
  assert.ok(shipped.usda.lines.length > 12000 && shipped.packets.lines.length > 15000);
  assert.equal(shipped.usda.lines.length, shipped.usda.folded.length);
  assert.equal(shipped.packets.lines.length, shipped.packets.folded.length);
  const codes = new Set();
  for (const line of shipped.packets.lines) {
    const [code, name, kcal, protein] = line.split('\t');
    assert.ok(/^\d+$/.test(code) && !codes.has(code) && name && Number(kcal) <= 950 && Number(protein) <= 105, line);
    codes.add(code);
  }
  for (const line of shipped.usda.lines) {
    const [name, kcal, protein] = line.split('\t');
    assert.ok(name && Number(kcal) <= 950 && Number(protein) <= 105, line);
  }
  // Foods typed in with a serving's calories, or none, are left out
  for (const [query, least] of [['jaggery', 300], ['peanut butter', 500], ['sunflower oil', 800], ['corn flakes', 300]]) {
    for (const { food } of searchTables(shipped, query, 2)) assert.ok(food.k * 100 >= least, `${food.n} ${food.k * 100}`);
  }
});

test('a plural finds a whole word only, and whole words come before beginnings', () => {
  const tables = openTables('Rotisserie chicken\t200\t20\t\t\nRoti, plain\t297\t11\t\t\nBanana chips\t519\t2\t\t\nBananarama\t100\t1\t\t\n', '1\tMasala Roti\t300\t9\t\n');
  assert.deepEqual(searchTables(tables, 'rotis', 5).map((hit) => hit.food.n), ['Roti, plain', 'Masala Roti', 'Rotisserie chicken']);
  assert.deepEqual(searchTables(tables, 'bananas', 5).map((hit) => hit.food.n), ['Banana chips']);
});

test('a food whose other name only begins with the word comes after the tables’ foods with that word', () => {
  const tables = openTables('Rice kheer\t130\t3\n', '1\tKheer\t120\t3\n2\tChawla biscuits\t450\t6\n');
  const log = emptyFoodLog();
  const names = (query) => findFoods(log, tables, query, 4).map((id) => getFood(log, id).n);
  assert.deepEqual(names('kheer'), ['Kheer', 'Rice kheer', 'Cucumber']);
  assert.equal(names('kheera')[0], 'Cucumber');
  assert.equal(names('chaw')[0], 'Rice, raw'); // chawal, still being typed
  assert.equal(names('chaw').at(-1), 'Chawla biscuits');
  assert.equal(findFoods(log, null, 'egg', 1)[0], 'egg');
});

test('1.222.2: a food found starts at a usual amount, not at the first portion USDA lists', () => {
  const read = (name) => readFileSync(new URL(`../food-data/${name}.txt`, import.meta.url), 'utf8');
  const shipped = openTables(read('usda-2'), '');
  const find = (name) => searchTables(shipped, name, 3).find(({ food }) => food.n === name).food;
  // They were 15 g (an inch), 2 g (a chip), 1.2 g (a nut) and 1,600 g (a whole pie)
  assert.deepEqual(['Banana, raw', 'Banana chips', 'Almonds, unsalted', 'Pie, custard'].map((name) => find(name).a), [126, 40, 28, 150]);
  // "3 slices" still means three of them
  assert.deepEqual([find('Banana chips').w, find('Banana chips').o], [2, 'slice']);
});
