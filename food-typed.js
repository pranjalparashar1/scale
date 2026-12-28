// A meal typed or dictated in one line: "3 eggs 28 oil 55 rice", "2 slices of bread and 200 ml milk",
// or with the amounts after the foods, "rice 55, oil 28". No DOM, so the tests can run it.
import { MAX_AMOUNT } from './food-core.js';

const WEIGHTS = { g: 1, gm: 1, gms: 1, gram: 1, grams: 1, ml: 1, kg: 1000, l: 1000, litre: 1000, litres: 1000, liter: 1000, liters: 1000 };
const SPOONS = { tbsp: 15, tablespoon: 15, tablespoons: 15, tsp: 5, teaspoon: 5, teaspoons: 5 };
const COUNTS = ['slice', 'cup', 'piece', 'packet', 'pack', 'bowl', 'glass', 'scoop', 'bar'];
const NUMBER = /^(\d+(?:\.\d+)?|\.\d+)([a-z]*)$/;
const NUMBER_WORDS = { half: 0.5, quarter: 0.25, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const FRACTIONS = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3 };
const WHOLE = `\\d+|${Object.keys(NUMBER_WORDS).filter((word) => NUMBER_WORDS[word] >= 1).join('|')}`;
// "1 1/2", "1-1/2", "1 ½", "1 and 1/2"
const MIXED = new RegExp(`(?<![\\p{L}\\d.,/])(${WHOLE})(?:\\s+(?:(?:and|&)\\s+)?|-)(?:(\\d)/([1-9])(?![\\d/])|([½¼¾⅓⅔]))`, 'gu');
// "one and a half", "2 and quarter"
const AND_HALF = new RegExp(`(?<![\\p{L}\\d.,/])(${WHOLE})\\s+(?:and|&)\\s+(?:an?\\s+|one\\s+)?(half|quarter)(?!\\p{L})`, 'gu');

// "1,000" is a thousand and "2,5" is two and a half, whichever way the phone's keyboard writes it. Commas
// between other things, as in "2 eggs, 3 bread", stay.
export function plainNumbers(text) {
  return text.replace(/(?<![\d.,])\d+(?:,\d+)+(?:\.\d+)?(?![\d,])/g, (number) => {
    if (/^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(number)) return number.replaceAll(',', '');
    return /^\d+,\d+$/.test(number) ? number.replace(',', '.') : number;
  });
}

// "2eggs" is "2 eggs". Two letters are too few to tell, as in 7up, and a unit is read with its number
const partNumbers = (text) => text.replace(/(?<![\p{L}\d.,/])(\d*[½¼¾⅓⅔]|\d+(?:\.\d+)?)(\p{L}{3,})/gu, (all, number, word) => (readUnit(word) ? all : `${number} ${word}`));

// "an apple, a banana": the article before a food is written "an", which counts as one
const ARTICLE = 'an';
const markArticles = (text) => text.replace(/(^|[,;+&]|(?<!\p{L})and\s)\s*an?\s+(?=\p{L})/gu, `$1 ${ARTICLE} `);

// A whole number and a part said after it are one amount: "1 1/2" and "one and a half" are "1.5"
function mixedNumbers(text) {
  const sum = (whole, part) => String(Math.round(((NUMBER_WORDS[whole] ?? Number(whole)) + part) * 10000) / 10000);
  return text
    .replace(MIXED, (_, whole, over, under, sign) => sum(whole, sign ? FRACTIONS[sign] : over / under))
    .replace(AND_HALF, (_, whole, part) => sum(whole, NUMBER_WORDS[part]));
}

const singular = (word) => (/(ss|x|ch|sh)es$/.test(word) ? word.slice(0, -2) : word.replace(/(?<!s)s$/, ''));

function readUnit(word) {
  if (Object.hasOwn(WEIGHTS, word)) return { grams: WEIGHTS[word] };
  if (Object.hasOwn(SPOONS, word)) return { grams: SPOONS[word] };
  if (COUNTS.includes(singular(word))) return { word: singular(word) };
  return null;
}

// "450", "450 kcal" or "450 calories": the calories alone, without a food. 0 for anything else; a barcode
// is longer.
export function plainCalories(line) {
  const m = plainNumbers(line).trim().match(/^(\d{2,4})(?:\s*(?:k?cals?|calories))?$/i);
  return m ? Number(m[1]) : 0;
}

// The foods in the line, each { amount, unit, text, raw }, raw being the words it was typed with, or an empty list if it isn't such a line. A
// number with no food after it yet is left out: it is still being typed.
export function parseTyped(line) {
  const tokens = markArticles(mixedNumbers(partNumbers(plainNumbers(line).toLowerCase()))).split(/[\s,;+&]+/).filter((token) => token && token !== 'and' && token !== 'of');
  // "half a cup of rice": the article after a number says nothing more
  for (let n = tokens.length - 2; n > 0; n -= 1) if (/^an?$/.test(tokens[n]) && Object.hasOwn(NUMBER_WORDS, tokens[n - 1])) tokens.splice(n, 1);
  const numbers = tokens.map((typed, n) => {
    if (typed === ARTICLE && (n > 0 || tokens.length > 1)) return { amount: 1, unit: null, isArticle: true };
    if (Object.hasOwn(NUMBER_WORDS, typed)) return { amount: NUMBER_WORDS[typed], unit: null };
    const fraction = typed.match(/^(\d)\/(\d)$/);
    if (fraction && fraction[2] !== '0') return { amount: fraction[1] / fraction[2], unit: null };
    // "½" and "1½"
    const token = typed.replace(/^(\d*)([½¼¾⅓⅔])/, (_, whole, part) => String(Number(whole) + FRACTIONS[part]));
    const m = token.match(NUMBER);
    const unit = m && m[2] ? readUnit(m[2]) : null;
    return m && (!m[2] || unit) ? { amount: Number(m[1]), unit } : null;
  });
  if (!numbers.some(Boolean) || tokens.length < 2) return [];
  const isAfter = !numbers[0] && (numbers.at(-1) || (readUnit(tokens.at(-1)) && numbers.at(-2)));
  if (!numbers[0] && !isAfter) return [];

  const parts = [];
  let part = null;
  tokens.forEach((token, n) => {
    const number = numbers[n];
    if (isAfter) {
      if (!part) part = { text: [], raw: [] };
      part.raw.push(token);
      if (number) {
        Object.assign(part, number);
        parts.push(part);
        part = null;
        return;
      }
      // "rice 55 g": the unit belongs to the number before it
      const unit = part.text.length === 0 && parts.length > 0 && numbers[n - 1] && !parts.at(-1).unit ? readUnit(token) : null;
      if (unit) {
        parts.at(-1).unit = unit;
        parts.at(-1).raw.push(part.raw.pop());
      } else part.text.push(token);
      return;
    }
    if (number) {
      part = { ...number, text: [], raw: [token] };
      parts.push(part);
      return;
    }
    part.raw.push(token);
    const unit = part.text.length === 0 && !part.unit ? readUnit(token) : null;
    // "1 bar" alone may be the food's own name, so a unit needs a food after it
    if (unit && n + 1 < tokens.length && !numbers[n + 1]) part.unit = unit;
    else part.text.push(token);
  });
  return parts
    .map(({ amount, unit, text, raw, isArticle }) => ({ amount, unit: unit ?? null, text: text.join(' '), raw: raw.join(' '), ...(isArticle && { isArticle }) }))
    .filter(({ amount, text }) => text && amount > 0);
}

const PORTION_GRAMS = 40; // a food usually eaten in at least this much is counted by the portion

// How much of a food that is, in the food's own unit. A bare small number of a food that comes in
// pieces means pieces: "2 bread" is two slices, "50 bread" is 50 g. Up to 3 of any other food with a
// usual amount that size means portions, since nobody weighs out 1 g of mango.
export function typedAmount(food, { amount, unit, isArticle }) {
  const isWeighed = food.u === 'g' || food.u === 'ml';
  let a = amount;
  if (unit?.grams) {
    const grams = amount * unit.grams;
    if (isWeighed) a = grams;
    else a = food.w ? grams / food.w : amount;
  } else if (unit?.word) {
    if (isWeighed) a = amount * (food.w && singular(food.o ?? '') === unit.word ? food.w : food.a);
  } else if (isArticle && isWeighed) {
    a = food.w && food.o ? food.w : food.a; // "a curd" is the usual one, not 1 g
  } else if (isWeighed && food.w && food.o && amount <= 6) {
    a = amount * food.w;
  } else if (isWeighed && food.a >= PORTION_GRAMS && amount <= 3) {
    a = amount * food.a;
  }
  return Math.min(MAX_AMOUNT, Math.max(0.01, Math.round(a * 100) / 100));
}
