import assert from 'node:assert/strict';
import test from 'node:test';
import { readEAN } from '../food-ean.js';
import { lookUpPacket, packetFrom } from '../food-scan.js';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const inverse = (bits) => [...bits].map((b) => (b === '1' ? '0' : '1')).join('');

function barsOf(code) {
  const G = (d) => [...inverse(L[d])].reverse().join('');
  const digits = [...code].map(Number);
  if (code.length === 8) return `101${digits.slice(0, 4).map((d) => L[d]).join('')}01010${digits.slice(4).map((d) => inverse(L[d])).join('')}101`;
  const left = digits.slice(1, 7).map((d, i) => (PARITY[digits[0]][i] === 'L' ? L[d] : G(d))).join('');
  return `101${left}01010${digits.slice(7).map((d) => inverse(L[d])).join('')}101`;
}

// A grey picture of a barcode, turned by deg degrees, bars px wide each
function picture(code, { px = 3, deg = 0, W = 640, H = 420, light = 220, dark = 40, quarter = false } = {}) {
  const bars = barsOf(code);
  const g = new Uint8Array(W * H).fill(150);
  const a = (deg * Math.PI) / 180;
  const half = (bars.length * px) / 2;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let [u, v] = [(x - W / 2) * Math.cos(a) + (y - H / 2) * Math.sin(a), -(x - W / 2) * Math.sin(a) + (y - H / 2) * Math.cos(a)];
      if (quarter) [u, v] = [v, -u];
      if (Math.abs(u) > half + 12 * px || Math.abs(v) > 90) continue;
      const n = Math.floor((u + half) / px);
      g[y * W + x] = bars[n] === '1' ? dark : light;
    }
  }
  return [g, W, H];
}

test('reads thirteen and eight digits, straight, tilted, sideways and upside down', () => {
  for (const code of ['8901262010320', '0012345678905', '4006381333931']) {
    for (const deg of [0, 7, -12, 25, 180]) assert.equal(readEAN(...picture(code, { deg })), code, `${code} at ${deg} degrees`);
    assert.equal(readEAN(...picture(code, { px: 3, quarter: true, W: 420, H: 640 })), code, `${code} sideways`);
  }
  assert.equal(readEAN(...picture('96385074')), '96385074');
  assert.equal(readEAN(...picture('8901262010320', { light: 130, dark: 85 })), '8901262010320');
});

test('a live frame that is level needs only its two angles', () => {
  assert.equal(readEAN(...picture('8901262010320', { deg: 4 }), [0, 90]), '8901262010320');
});

test('a wrong check digit, a plain picture and stripes are not a barcode', () => {
  assert.equal(readEAN(...picture('8901262010321')), null);
  assert.equal(readEAN(new Uint8Array(640 * 420).fill(128), 640, 420), null);
  const stripes = Uint8Array.from({ length: 640 * 420 }, (_, i) => ((i % 640) % 8 < 4 ? 40 : 220));
  assert.equal(readEAN(stripes, 640, 420), null);
});

test('a product from Open Food Facts becomes a food, unless its numbers can’t be right', () => {
  const product = { product_name: 'Oat biscuits', brands: 'Acme, Other', serving_quantity: '25', nutriments: { 'energy-kcal_100g': 450, proteins_100g: 8 } };
  assert.deepEqual(packetFrom('1', product), { n: 'Acme Oat biscuits', u: 'g', k: 4.5, p: 0.08, a: 25, s: 1, c: '1' });
  assert.equal(packetFrom('1', { ...product, nutriments: { energy_100g: 1883 } }).k, 4.5005);
  assert.equal(packetFrom('1', { ...product, brands: 'oat' }).n, 'Oat biscuits');
  assert.equal(packetFrom('1', { ...product, serving_quantity: 900 }).a, 100);
  assert.equal(packetFrom('1', { ...product, nutriments: {} }), null);
  assert.equal(packetFrom('1', { ...product, nutriments: { 'energy-kcal_100g': 100, proteins_100g: 60 } }), null);
  assert.equal(packetFrom('1', { nutriments: { 'energy-kcal_100g': 100 } }), null);
  assert.equal(packetFrom('1', undefined), null);
});

test('the lookup sends only the digits, and knows a missing packet from a failure', async () => {
  const asked = [];
  const reply = (status, body = {}) => async (url) => {
    asked.push(url);
    return { status, ok: status === 200, json: async () => body };
  };
  assert.equal(await lookUpPacket('8901262010320', reply(404)), null);
  await assert.rejects(lookUpPacket('8901262010320', reply(500)));
  assert.equal((await lookUpPacket('8901262010320', reply(200, { product: { product_name: 'X', nutriments: { 'energy-kcal_100g': 50 } } }))).k, 0.5);
  assert.equal(asked[0], 'https://world.openfoodfacts.org/api/v2/product/8901262010320?fields=product_name,brands,serving_quantity,nutriments');
});
