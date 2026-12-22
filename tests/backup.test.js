import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BackupError, buildBackup, readBackup, readZip } from '../backup.js';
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
