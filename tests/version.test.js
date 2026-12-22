import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The rule for choosing the next number is under "Working rules" in PROGRESS.md
test('the version is the same everywhere it is written', () => {
  const read = (file, pattern) => fs.readFileSync(file, 'utf8').match(pattern)?.[1];
  const version = read('app.js', /APP_VERSION = '([^']+)'/);
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(read('index.html', />Scale v([\d.]+)</), version, 'index.html version label');
  assert.equal(read('package.json', /"version": "([^"]+)"/), version, 'package.json');
  assert.equal(read('PROGRESS.md', /\*\*Version\*\*: `v([^`]+)`/), version, 'PROGRESS.md Current state');
  // The newest numbered Changelog entry, which may cover a range such as `v1.9.0` to `v1.10.0`
  const entry = read('PROGRESS.md', /^- \*\*\d{4}-\d{2}-\d{2} \(([^)]*`v[^)]*)\)/m);
  assert.ok(entry?.includes(`\`v${version}\``), 'PROGRESS.md newest Changelog entry');
});
