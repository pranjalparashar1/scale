// The backup file: one .zip holding every number and every check-in photo.
// It must stay readable by every later Scale, so its layout is versioned (BACKUP_VERSION)
// and readBackup keeps accepting every older version. tests/backup.test.js reads a real
// version 1 file kept in tests/fixtures; never change that file, add a new one instead.
// No DOM here, so the same code runs in the app and in the tests.
import { emptyFoodLog, sanitizeFoodLog } from './food-core.js';
import { cleanTilt, sanitizeOutlines } from './outline.js';
import { parseSavedState } from './scale-core.js';

export const BACKUP_FORMAT = 'scale-backup';
// 1: numbers, settings and photos. 2: the food log as well (1.44.0).
export const BACKUP_VERSION = 2;
const MANIFEST = 'scale-backup.json';
const PHOTO_KEY_RE = /^\d{4}-\d{2}-\d{2}\/(body|face)$/;

const README = `This is a backup of Scale, made on the iPhone it ran on.

To put it back, open Scale, tap Settings, then Restore from backup, and choose this file.
Restoring adds anything the phone is missing and never removes what is already there.

The photos folder holds the daily check-in photos as ordinary JPEG files.
scale-backup.json holds the weights, calories, sleep, steps, foods, settings, height and photo outlines.
`;

/* CRC-32, needed by the zip format */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

// Writes a zip with every file stored as is: JPEGs gain nothing from compressing again,
// and stored files are the simplest for any computer to open.
export function writeZip(files, date = new Date()) {
  const encoder = new TextEncoder();
  const { time, day } = dosDateTime(date);
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // names are UTF-8
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, time, true);
    local.setUint16(12, day, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, time, true);
    entry.setUint16(14, day, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return [...chunks, ...central, new Uint8Array(end.buffer)];
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('compressed');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Reads any plain zip, including one a computer compressed again after unzipping it
export async function readZip(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('not a zip');
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const files = new Map();
  for (let n = 0; n < count; n += 1) {
    if (view.getUint32(pos, true) !== 0x02014b50) throw new Error('damaged zip');
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const size = view.getUint32(pos + 24, true);
    const nameLength = view.getUint16(pos + 28, true);
    const extraLength = view.getUint16(pos + 30, true);
    const commentLength = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    pos += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/') || name.startsWith('__MACOSX/')) continue;
    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    const raw = bytes.subarray(dataStart, dataStart + compressedSize);
    // Zipped again on a computer, the files can sit one folder deeper; that folder is ignored
    let shortName = name;
    const slash = name.indexOf('/');
    if (slash > 0 && !name.startsWith('photos/')) {
      const rest = name.slice(slash + 1);
      if (rest === MANIFEST || rest === 'README.txt' || rest.startsWith('photos/')) shortName = rest;
    }
    files.set(shortName, { method, raw, size, crc });
  }
  return {
    has: (name) => files.has(name),
    async read(name) {
      const file = files.get(name);
      if (!file) return null;
      if (file.method !== 0 && file.method !== 8) throw new Error('unsupported zip');
      const data = file.method === 0 ? file.raw : await inflateRaw(file.raw);
      // The zip's own checksum: one changed byte could otherwise pass for another weight
      if (crc32(data) !== file.crc) throw new Error('damaged file');
      return data;
    },
  };
}

function photoFileName(key) {
  return `photos/${key.replace('/', ' ')}.jpg`;
}

// Builds the backup's files. photos is [{ key, record }] with records as photos.js stores them.
export function buildBackup({ state, food, outlines, photos, appVersion, now = new Date() }) {
  const encoder = new TextEncoder();
  const manifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: appVersion,
    savedAt: now.toISOString(),
    state: { settings: state.settings, entries: state.entries },
    food: food ?? emptyFoodLog(),
    outlines: outlines ?? {}, // since 1.94.0; earlier versions pass over it
    photos: photos.map(({ key, record }) => ({
      key,
      file: photoFileName(key),
      type: record.type || 'image/jpeg',
      width: record.width,
      height: record.height,
      savedAt: record.savedAt,
      ...(record.tilt && { tilt: record.tilt }), // how the phone was held, since 1.235.5
    })),
  };
  const files = [
    { name: MANIFEST, data: encoder.encode(JSON.stringify(manifest, null, 1)) },
    { name: 'README.txt', data: encoder.encode(README) },
    ...photos.map(({ key, record }) => ({ name: photoFileName(key), data: new Uint8Array(record.bytes) })),
  ];
  return writeZip(files, now);
}

export class BackupError extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason; // 'not-backup' | 'newer' | 'damaged'
  }
}

// Reads a backup of any version up to this one into { savedAt, state, food, outlines, photos: [{ key, record }],
// photosLost: how many photos it lists that can't be read }
export async function readBackup(buffer) {
  let zip;
  try {
    zip = await readZip(buffer);
  } catch {
    throw new BackupError('not-backup');
  }
  if (!zip.has(MANIFEST)) throw new BackupError('not-backup');
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(await zip.read(MANIFEST)));
  } catch {
    throw new BackupError('damaged');
  }
  if (manifest?.format !== BACKUP_FORMAT || !Number.isInteger(manifest.version) || manifest.version < 1) {
    throw new BackupError('not-backup');
  }
  if (manifest.version > BACKUP_VERSION) throw new BackupError('newer');

  // Version 1 has no foods; everything else is the same in version 2
  const state = parseSavedState(JSON.stringify(manifest.state ?? {}));
  if (!state) throw new BackupError('damaged');
  const food = sanitizeFoodLog(manifest.food) ?? emptyFoodLog();
  const photos = [];
  let photosLost = 0;
  for (const photo of Array.isArray(manifest.photos) ? manifest.photos : []) {
    if (!PHOTO_KEY_RE.test(photo?.key) || typeof photo.file !== 'string') continue;
    let bytes;
    try {
      bytes = await zip.read(photo.file);
    } catch {
      bytes = null;
    }
    if (!bytes || bytes.length === 0) {
      photosLost += 1;
      continue;
    }
    const tilt = cleanTilt(photo.tilt);
    photos.push({
      key: photo.key,
      record: {
        bytes: bytes.slice().buffer,
        type: typeof photo.type === 'string' ? photo.type : 'image/jpeg',
        width: Number(photo.width) || 1080,
        height: Number(photo.height) || 1080,
        savedAt: Number(photo.savedAt) || Date.parse(manifest.savedAt) || 0,
        ...(tilt && { tilt }),
      },
    });
  }
  return { savedAt: manifest.savedAt, state, food, outlines: sanitizeOutlines(manifest.outlines), photos, photosLost };
}
