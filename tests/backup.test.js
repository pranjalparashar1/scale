import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BackupError, buildBackup, readBackup, readZip } from '../backup.js';
import { addItems, emptyFoodLog } from '../food-core.js';
import { mergeMissingEntries } from '../scale-core.js';

const join = (parts) => Buffer.concat(parts.map((p) => Buffer.from(p)));

test('1.21.0: a backup written today reads back with every number and photo', async () => {
  const bytes = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const state = { settings: { calorieTarget: 1800, rangeDays: 14 }, entries: { '2026-12-01': { weightKg: 75.2, sleepHours: 6.25 } } };
  const photos = [
    { key: '2026-12-01/body', record: { bytes: bytes.buffer, type: 'image/jpeg', width: 810, height: 1080, savedAt: 5 } },
    { key: '2026-12-01/face', record: { bytes: bytes.buffer, type: 'image/jpeg', width: 1080, height: 810, savedAt: 6 } },
  ];
  const zip = join(buildBackup({ state, photos, appVersion: '1.21.0', now: new Date('2026-12-22T10:00:00Z') }));
  const back = await readBackup(zip);
  assert.equal(back.savedAt, '2026-12-22T10:00:00.000Z');
  assert.deepEqual(back.state.entries, state.entries);
  assert.equal(back.state.settings.calorieTarget, 1800);
  assert.deepEqual(back.photos.map((p) => [p.key, p.record.width, p.record.height, p.record.savedAt]), [
    ['2026-12-01/body', 810, 1080, 5],
    ['2026-12-01/face', 1080, 810, 6],
  ]);
  assert.deepEqual([...new Uint8Array(back.photos[0].record.bytes)], [...bytes]);
});

test('1.44.0: a backup holds the food log, and one from before it restores with none', async () => {
  const { log } = addItems(emptyFoodLog(), '2026-12-01', [
    { i: 'a', f: 'egg', a: 2, m: 0, t: 500 },
    { i: 'b', f: 'rice', a: 60, m: 1, t: null },
  ], '2026-12-01');
  const state = { settings: {}, entries: { '2026-12-01': { calories: 362 } } };
  const back = await readBackup(join(buildBackup({ state, food: log, photos: [], appVersion: '1.44.0' })));
  assert.deepEqual(back.food, log);
  const old = await readBackup(fs.readFileSync('tests/fixtures/scale-backup-v1.zip'));
  assert.deepEqual(old.food, emptyFoodLog());
});

test('1.83.0: a backup holds the time of each weigh-in', async () => {
  const entries = { '2026-12-24': { weightKg: 75.1 }, '2026-12-25': { weightKg: 75, weighedAt: 430 } };
  const back = await readBackup(join(buildBackup({ state: { settings: {}, entries }, photos: [], appVersion: '1.83.0' })));
  assert.deepEqual(back.state.entries, entries);
});

test('1.235.5: a backup holds the angle of each photo, and drops one that makes no sense', async () => {
  const bytes = new Uint8Array([1, 2, 3]);
  const photo = (day, tilt) => ({ key: `${day}/body`, record: { bytes: bytes.buffer, type: 'image/jpeg', width: 3, height: 4, savedAt: 5, ...(tilt && { tilt }) } });
  const photos = [photo('2026-12-01', [12.5, -3]), photo('2026-12-02'), photo('2026-12-03', [400, 'x'])];
  const back = await readBackup(join(buildBackup({ state: { settings: {}, entries: {} }, photos, appVersion: '1.235.5' })));
  assert.deepEqual(back.photos.map(({ record }) => record.tilt), [[12.5, -3], undefined, undefined]);
  assert.equal('tilt' in back.photos[1].record, false);
});

test('1.94.0: a backup holds the photo outlines, and one from before them restores with none', async () => {
  const outlines = { face: { head: [150, 70], chin: [150, 280], eyeL: [120, 170] } };
  const state = { settings: {}, entries: {} };
  const back = await readBackup(join(buildBackup({ state, outlines, photos: [], appVersion: '1.94.0' })));
  assert.deepEqual(back.outlines, outlines);
  assert.deepEqual((await readBackup(fs.readFileSync('tests/fixtures/scale-backup-v2.zip'))).outlines, {});
});

// Never change tests/fixtures/scale-backup-v2.zip either
test('1.44.0: a version 2 backup file still restores', async () => {
  const back = await readBackup(fs.readFileSync('tests/fixtures/scale-backup-v2.zip'));
  assert.deepEqual(back.state.entries['2026-12-20'], { weightKg: 74.1, calories: 862 });
  assert.deepEqual(back.food.days['2026-12-20'].map((i) => [i.f, i.a, i.m, i.t, i.k]), [
    ['egg', 2, 0, 505, 143],
    ['rice', 60, 1, 810, 219],
  ]);
  assert.equal(back.food.foods.egg.n, 'Egg');
  assert.equal(back.food.grid.length, 16);
});

// Never change tests/fixtures/scale-backup-v1.zip. Every later Scale must restore it.
test('1.21.0: a version 1 backup file still restores', async () => {
  const back = await readBackup(fs.readFileSync('tests/fixtures/scale-backup-v1.zip'));
  assert.equal(back.state.settings.calorieTarget, 2100);
  assert.deepEqual(back.state.entries['2026-12-20'], { weightKg: 74.1, calories: 1900, sleepHours: 7.5 });
  assert.deepEqual(back.state.entries['2026-12-21'], { weightKg: 73.9 });
  assert.equal(back.photos.length, 1);
  assert.equal(back.photos[0].key, '2026-12-21/body');
  assert.equal(new Uint8Array(back.photos[0].record.bytes)[0], 0xff);
});

test('1.21.0: a backup unzipped and zipped again on a computer still restores', async () => {
  const back = await readBackup(fs.readFileSync('tests/fixtures/scale-backup-v1-rezipped.zip'));
  assert.equal(back.state.settings.calorieTarget, 2100);
  assert.equal(back.photos.length, 1);
});

test('1.21.0: other files and newer backups are refused with a reason', async () => {
  await assert.rejects(readBackup(Buffer.from('not a zip at all')), (e) => e instanceof BackupError && e.reason === 'not-backup');
  const other = join((await import('../backup.js')).writeZip([{ name: 'notes.txt', data: new TextEncoder().encode('hi') }]));
  await assert.rejects(readBackup(other), (e) => e.reason === 'not-backup');
  const newer = join(
    (await import('../backup.js')).writeZip([
      { name: 'scale-backup.json', data: new TextEncoder().encode(JSON.stringify({ format: 'scale-backup', version: 99, state: {} })) },
    ]),
  );
  await assert.rejects(readBackup(newer), (e) => e.reason === 'newer');
  const zip = await readZip(other);
  assert.equal(new TextDecoder().decode(await zip.read('notes.txt')), 'hi');
});

test('1.21.0: restoring fills in only what the phone is missing', () => {
  const phone = { '2026-12-10': { weightKg: 74 }, '2026-12-11': { calories: 2000 } };
  const backup = { '2026-12-10': { weightKg: 76, calories: 1800 }, '2026-12-12': { sleepHours: 7 }, '2026-12-11': { calories: 2500 }, bad: { weightKg: 1 } };
  const { entries, daysAdded } = mergeMissingEntries(phone, backup);
  assert.deepEqual(entries, { '2026-12-10': { weightKg: 74, calories: 1800 }, '2026-12-11': { calories: 2000 }, '2026-12-12': { sleepHours: 7 } });
  assert.equal(daysAdded, 2);
});

test('a changed byte is noticed: in the numbers nothing is read, in a photo that photo is left out', async () => {
  const state = { settings: {}, entries: { '2026-12-20': { weightKg: 78.47 } } };
  const record = { bytes: new Uint8Array(500).fill(7).buffer, type: 'image/jpeg', width: 3, height: 4, savedAt: 1 };
  const photos = ['2026-12-20/body', '2026-12-20/face'].map((key) => ({ key, record }));
  const file = join(buildBackup({ state, photos, appVersion: 'test' }));

  const numbers = Buffer.from(file);
  numbers[numbers.indexOf('78.47')] = '9'.charCodeAt(0);
  await assert.rejects(readBackup(numbers), (err) => err instanceof BackupError && err.reason === 'damaged');

  const photo = Buffer.from(file);
  photo[photo.indexOf(Buffer.alloc(20, 7)) + 30] = 8;
  const read = await readBackup(photo);
  assert.equal(read.photos.length, 1);
  assert.equal(read.photosLost, 1);
  assert.equal((await readBackup(file)).photosLost, 0);
});
