import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyFoodLog, getFood, rankFoods } from '../food-core.js';

const searchFoods = (log, query, max = 8) => rankFoods(log, query).slice(0, max).map((hit) => hit.id);
import { parseTyped, plainCalories, plainNumbers, typedAmount } from '../food-typed.js';

// What a line logs, using Scale's own list of foods: "egg 3, oil 28"
const read = (line) => parseTyped(line).map((part) => {
  const id = searchFoods(emptyFoodLog(), part.text, 1)[0];
  return id ? `${id} ${typedAmount(getFood(emptyFoodLog(), id), part)}` : `? ${part.text}`;
}).join(', ');

test('amounts before the foods', () => {
  assert.equal(read('3 eggs 28 oil 55 rice'), 'egg 3, oil 28, rice 55');
  assert.equal(read('3 eggs, 28g oil and 55 grams of rice'), 'egg 3, oil 28, rice 55');
  assert.equal(read('200 ml milk 2 roti 1.5 banana'), 'milk 200, roti 2, banana 1.5');
  assert.equal(read('0.5 kg potato'), 'potato 500');
  assert.equal(read('150 chicken cooked 100 dal'), 'chicken-cooked 150, dal 100');
});

test('amounts after the foods', () => {
  assert.equal(read('rice 55, oil 28'), 'rice 55, oil 28');
  assert.equal(read('rice 55 g oil 28 g'), 'rice 55, oil 28');
  assert.equal(read('egg 3'), 'egg 3');
});

test('pieces, slices and spoons become the food’s own unit', () => {
  assert.equal(read('2 slices of bread'), 'bread 50');
  assert.equal(read('2 bread'), 'bread 50');
  assert.equal(read('50 bread'), 'bread 50');
  assert.equal(read('100 g egg'), 'egg 2');
  assert.equal(read('1 tbsp oil 2 tsp sugar'), 'oil 15, sugar 10');
  // No cup is known for dal, so a cup means its usual amount
  assert.equal(read('2 cups dal'), 'dal 300');
});

test('a line still being typed keeps the foods that are complete', () => {
  assert.equal(read('3 eggs 28'), 'egg 3');
  assert.equal(read('3 '), '');
  assert.equal(read('3 eggs 28 zzzz'), 'egg 3, ? zzzz');
});

test('names with numbers and plain searches are not a typed line', () => {
  for (const line of ['maggi', '7up', 'coke 250ml can', 'milk 2% fat', '', '250', 'bread white']) assert.deepEqual(parseTyped(line), [], line);
});

test('numbers may be words or fractions', () => {
  assert.equal(read('two eggs'), 'egg 2');
  assert.equal(read('half cup rice'), 'rice 30');
  assert.equal(read('half a cup of rice'), 'rice 30');
  assert.equal(read('1/2 banana'), 'banana 0.5');
  assert.equal(read('½ banana'), 'banana 0.5');
  assert.equal(read('1½ roti'), 'roti 1.5');
  assert.equal(read('three eggs 28 oil 55 rice'), 'egg 3, oil 28, rice 55');
  assert.deepEqual(parseTyped('half'), []);
  assert.deepEqual(parseTyped('1/0 banana'), []);
});

test('a whole number and a part of one are one amount', () => {
  for (const line of ['1 1/2 roti', '1-1/2 roti', '1 ½ roti', '1 and 1/2 roti', 'one and a half roti', '1 and half roti', 'One & a half roti', 'roti 1 1/2']) assert.equal(read(line), 'roti 1.5', line);
  assert.equal(read('2 1/2 eggs'), 'egg 2.5');
  assert.equal(read('1 1/2 cups rice'), 'rice 90');
  assert.equal(read('two and a quarter banana'), 'banana 2.25');
  assert.equal(read('1⅓ banana'), 'banana 1.33');
  assert.equal(read('3 eggs 1 1/2 roti 28 oil'), 'egg 3, roti 1.5, oil 28');
  assert.equal(read('1 1/2 kg potato'), 'potato 1500');
  // Two foods stay two foods
  assert.equal(read('2 eggs and half banana'), 'egg 2, banana 0.5');
  assert.equal(read('1 1/2 roti and 1/2 banana'), 'roti 1.5, banana 0.5');
});

test('a number without a space after it, and "a" or "an" for one', () => {
  assert.equal(read('2eggs'), 'egg 2');
  assert.equal(read('3eggs 28oil 1½roti'), 'egg 3, oil 28, roti 1.5');
  assert.equal(read('an apple'), 'apple 1');
  assert.equal(read('an egg and a banana'), 'egg 1, banana 1');
  assert.equal(read('2 eggs, a roti'), 'egg 2, roti 1');
  assert.equal(read('a cup of rice'), 'rice 60');
  // A weighed food has no one of it, so it is the usual amount and not 1 g
  assert.equal(read('a ghee'), 'ghee 5');
  assert.equal(read('250ml milk'), 'milk 250');
  for (const line of ['7up', 'a', 'an', 'vitamin a', 'a2 milk']) assert.deepEqual(parseTyped(line), [], line);
});

test('one, two or three of a weighed food means portions, unless it is used by the gram', () => {
  assert.equal(read('1 mango'), 'mango 150');
  assert.equal(read('2 burger'), 'burger 290');
  assert.equal(read('half mango'), 'mango 75');
  assert.equal(read('4 mango'), 'mango 4');
  assert.equal(read('1 g mango'), 'mango 1');
  assert.equal(read('2 ghee 3 sugar'), 'ghee 2, sugar 3');
});

test('a number alone is calories, a food or a barcode is not', () => {
  assert.deepEqual(['450', ' 1200 ', '450 kcal', '450kcal', '90 cal', '300 calories'].map(plainCalories), [450, 1200, 450, 450, 90, 300]);
  assert.deepEqual(['', '5', '00', '450 g', '28 oil', 'rice 55', '7up', '89012345', '12345'].map(plainCalories), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test('a comma is a decimal, or groups thousands, and still parts foods', () => {
  assert.equal(plainNumbers('0,5'), '0.5');
  assert.equal(plainNumbers('1,000'), '1000');
  assert.equal(plainNumbers('1,234.5'), '1234.5');
  assert.equal(plainNumbers('0,125'), '0.125');
  assert.equal(plainNumbers('1,2,3'), '1,2,3');
  assert.equal(plainCalories('1,200'), 1200);
  assert.equal(plainCalories('1,200 kcal'), 1200);
  const read = (line) => parseTyped(line).map(({ amount, unit, text }) => [amount, unit?.grams ?? null, text]);
  assert.deepEqual(read('0,5 kg potato'), [[0.5, 1000, 'potato']]);
  assert.deepEqual(read('.5 kg potato'), [[0.5, 1000, 'potato']]);
  assert.deepEqual(read('oil 2,5'), [[2.5, null, 'oil']]);
  assert.deepEqual(read('1,000 ml milk'), [[1000, 1, 'milk']]);
  assert.deepEqual(read('2 eggs,3 bread'), [[2, null, 'eggs'], [3, null, 'bread']]);
});
