// The two large food tables, fetched once and kept on the phone by the service worker:
//   food-data/usda-2.txt     12,912 foods, name, kcal, protein, usual grams, a portion's word, its grams if other
//   food-data/packets-2.txt  15,587 packets sold in India, barcode, name, kcal, protein, grams in a serving
// Values are per 100 g. Each table stays text and only the lines shown become foods, so opening
// them takes no time that shows. No DOM, so the tests can run it.
import { getFood, otherForms, partCompounds, rankFoods, rememberFood, words } from './food-core.js';

const FILES = { usda: './food-data/usda-2.txt', packets: './food-data/packets-2.txt' };

const fold = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// name: which column holds it
function openTable(text, name) {
  const body = text.replace(/\n$/, '');
  return { lines: body.split('\n'), folded: fold(body).split('\n'), name };
}

export function openTables(usdaText, packetsText) {
  return { usda: openTable(usdaText, 0), packets: openTable(packetsText, 1) };
}

let loading = null;

export function loadTables(get = (url) => fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(new Error(url))))) {
  loading ??= Promise.all([get(FILES.usda), get(FILES.packets)])
    .then(([usda, packets]) => openTables(usda, packets))
    .catch((error) => {
      loading = null; // no network yet; the next time tries again
      throw error;
    });
  return loading;
}

const perGram = (text) => Math.round(Number(text) * 100) / 10000;

function foodFrom(kind, line) {
  const cells = line.split('\t');
  const [code, n, k, p, grams, word, one] = kind === 'packets' ? cells : ['', ...cells];
  // Some packets give the whole pack as one serving
  const portion = Number(grams) || 100;
  const a = kind === 'packets' && portion > 300 ? 100 : Math.max(1, Math.round(portion));
  const food = { n: n[0].toUpperCase() + n.slice(1), u: 'g', k: perGram(k), p: perGram(p), a, s: a < 30 ? 1 : 5 };
  if (word) Object.assign(food, { w: Number(one || grams), o: word });
  if (code) food.c = code;
  return { id: code ? `b:${code}` : `u:${n.toLowerCase()}`, food };
}

const isLetter = (code) => (code >= 97 && code <= 122) || (code >= 48 && code <= 57) || code > 127;

// Where a word starting with token begins inside line[from, to), or -1
function findWord(line, token, from, to) {
  let at = line.indexOf(token, from);
  while (at >= 0 && at < to) {
    if (at === 0 || !isLetter(line.charCodeAt(at - 1))) return at;
    at = line.indexOf(token, at + 1);
  }
  return -1;
}

// Where a word is, or another form of it, and whether it is there whole. Another form only
// counts for a whole word (see otherForms in food-core.js).
function findToken(line, token, one, from, to) {
  const isWholeAt = (at, length) => at + length >= to || !isLetter(line.charCodeAt(at + length));
  const at = findWord(line, token, from, to);
  if (at >= 0 && isWholeAt(at, token.length)) return { at, isWhole: true };
  for (const form of one) {
    for (let n = findWord(line, form, from, to); n >= 0; n = findWord(line, form, n + 1, to)) {
      if (isWholeAt(n, form.length)) return { at: n, isWhole: true };
    }
  }
  return at < 0 ? null : { at, isWhole: false };
}

// The best foods for a query: every word must begin a word of the name. Early words, whole words
// and short names come first.
export function searchTables(tables, query, max) {
  const tokens = words(query).map((token) => ({ token, one: otherForms(token) }));
  if (!tables || tokens.length === 0 || max <= 0) return [];
  const hits = [];
  for (const kind of ['usda', 'packets']) {
    const { folded, name } = tables[kind];
    for (let n = 0; n < folded.length; n += 1) {
      const line = folded[n];
      if (![tokens[0].token, ...tokens[0].one].some((form) => line.includes(form))) continue;
      const from = name === 0 ? 0 : line.indexOf('\t') + 1;
      const to = line.indexOf('\t', from);
      let score = (to - from) * 0.5;
      let isWhole = true;
      for (const { token, one } of tokens) {
        const hit = findToken(line, token, one, from, to);
        if (!hit) {
          score = -1;
          break;
        }
        score += (hit.at - from) + (hit.isWhole ? 0 : 12);
        if (!hit.isWhole) isWhole = false;
      }
      if (score >= 0) hits.push({ kind, n, score, isWhole });
    }
  }
  hits.sort((a, b) => a.score - b.score);
  const found = [];
  const seen = new Set();
  for (const { kind, n, isWhole } of hits) {
    const hit = { ...foodFrom(kind, tables[kind].lines[n]), isWhole };
    const name = hit.food.n.toLowerCase();
    if (seen.has(name)) continue;
    seen.add(name);
    found.push(hit);
    if (found.length === max) break;
  }
  return found;
}

// The ids of the foods a search shows: yours and the everyday ones first, then the tables'. A food that
// fits only loosely comes after the table's foods with that very word: kheer before "kheera", cucumber.
export function findFoods(log, tables, query, max) {
  const parted = partCompounds(query);
  if (parted !== query.toLowerCase()) {
    // Both ways of writing it, each with room for its best
    const [apart, joined] = [parted, query].map((text) => findSpelled(log, tables, text, max));
    return [...new Set([...apart.slice(0, Math.ceil(max / 2)), ...joined, ...apart])].slice(0, max);
  }
  return findSpelled(log, tables, query, max);
}

function findSpelled(log, tables, query, max) {
  const known = rankFoods(log, query);
  const [near, loose] = [known.filter((hit) => !hit.isLoose), known.filter((hit) => hit.isLoose)];
  if (near.length >= max) return near.slice(0, max).map((hit) => hit.id);
  const ids = new Set(known.map((hit) => hit.id));
  const names = new Set(known.map((hit) => getFood(log, hit.id).n.toLowerCase()));
  const more = searchTables(tables, query, max + known.length).filter(({ id, food }) => !ids.has(id) && !names.has(food.n.toLowerCase()));
  return [...near, ...more.filter((hit) => hit.isWhole), ...loose, ...more.filter((hit) => !hit.isWhole)]
    .slice(0, max)
    .map(({ id, food }) => (food ? rememberFood(id, food) : id));
}

// The packet with this barcode, or null. Leading zeros differ between readers, so they don't count.
export function findPacket(tables, code) {
  const wanted = `${code.replace(/^0+/, '')}\t`;
  const line = tables?.packets.lines.find((l) => l.startsWith(wanted));
  return line ? foodFrom('packets', line) : null;
}
