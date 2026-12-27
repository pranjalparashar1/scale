import fs from 'node:fs';

// 1. Parse Glossary plain names
const glossary = fs.readFileSync('docs/Glossary.md', 'utf8');
const glossaryBeforeRenames = glossary.split(/^##\s+Renames/m)[0];
const glossaryNames = new Set();
for (const line of glossaryBeforeRenames.split('\n')) {
  const m = line.match(/^\|\s*([^|]+?)\s*\|\s*[^|]+?\s*\|\s*[^|]+?\s*\|$/);
  if (!m) continue;
  const name = m[1].trim();
  if (name === 'Plain name' || name.startsWith(':---') || name.startsWith('---')) continue;
  glossaryNames.add(name);
}

// 2. Check index.html: every <button> and <input> must have data-part (or live inside an element with data-part for .hx),
//    and every data-part must exist in Glossary.md
const html = fs.readFileSync('index.html', 'utf8');
const errors = [];

const partAttrRe = /data-part="([^"]+)"/g;
let match;
while ((match = partAttrRe.exec(html)) !== null) {
  const name = match[1];
  if (!glossaryNames.has(name)) {
    errors.push(`index.html: data-part="${name}" is not listed in docs/Glossary.md`);
  }
}

const interactiveRe = /<(button|input)\b([^>]*)>/g;
while ((match = interactiveRe.exec(html)) !== null) {
  const tag = match[1];
  const attrs = match[2];
  if (!/data-part="[^"]+"/.test(attrs)) {
    const line = html.slice(0, match.index).split('\n').length;
    errors.push(`index.html:${line} <${tag}> is interactive but missing data-part`);
  }
}

// 3. Verify manifest.webmanifest & icons
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
if (!manifest.name || !Array.isArray(manifest.icons) || manifest.icons.length < 2) {
  errors.push('Invalid manifest.webmanifest');
}
for (const icon of manifest.icons || []) {
  if (!fs.existsSync(icon.src)) {
    errors.push(`Missing icon referenced in manifest: ${icon.src}`);
  }
}

// 4. Verify sw.js precaches every runtime asset and has __BUILD__
const sw = fs.readFileSync('sw.js', 'utf8');
if (!sw.includes('__BUILD__')) {
  errors.push('sw.js missing __BUILD__ placeholder');
}
const staged = fs.readFileSync('.github/workflows/pages.yml', 'utf8').match(/for item in ([^;]+);/)?.[1].split(/\s+/) ?? [];
const requiredAssets = [
  'index.html',
  'styles.css',
  'scale-core.js',
  'food-core.js',
  'food-common.js',
  'food.js',
  'food-rows.js',
  'day-picker.js',
  'year-grid.js',
  'day-menu.js',
  'save-button.js',
  'night-strip.js',
  'goal-words.js',
  'constellation.js',
  'food-dial.js',
  'food-table.js',
  'own-meals.js',
  'food-typed.js',
  'food-scan.js',
  'food-ean.js',
  'photos.js',
  'lapse.js',
  'align.js',
  'outline.js',
  'level.js',
  'backup.js',
  'receipt.js',
  'burn.js',
  'walking.js',
  'app.js',
  'dev-mode.js',
  'debug-log.js',
  'manifest.webmanifest',
  'icons/favicon.svg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
for (const asset of requiredAssets) {
  if (!fs.existsSync(asset)) {
    errors.push(`Missing required file: ${asset}`);
  }
  // A file missing from the site makes the service worker's all-or-nothing install fail
  if (!staged.includes(asset.split('/')[0])) {
    errors.push(`pages.yml does not copy ${asset} to the site`);
  }
  if (!sw.includes(asset)) {
    errors.push(`sw.js PRECACHE_URLS missing asset: ${asset}`);
  }
}

if (errors.length > 0) {
  console.error('Check failed:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}

console.log(`check-parts passed: ${glossaryNames.size} Glossary parts verified, all interactive elements named, SW shell complete.`);
