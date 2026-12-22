// Daily check-in photos: one shrunk JPEG per day and kind, kept on this phone in IndexedDB.
// localStorage holds about 5 MB of text, so photos live in their own database instead.
// StandBy shares this origin (github.io), so the database name must start with "scale".
import { fitWithin } from './scale-core.js';

const DB_NAME = 'scale-photos';
const DB_VERSION = 1;
const STORE = 'photos';
export const PHOTO_MAX_EDGE = 1080;
export const PHOTO_QUALITY = 0.8;

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      // Another copy of Scale upgrading the database: step aside so it can
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => { dbPromise = null; reject(req.error); };
    req.onblocked = () => { dbPromise = null; reject(new Error('Photo storage is busy')); };
  });
  return dbPromise;
}

async function run(mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Photo storage aborted'));
  });
}

export function listPhotoKeys() {
  return run('readonly', (store) => store.getAllKeys()).then((keys) => keys.map(String));
}

// A record is { bytes: ArrayBuffer, type, width, height, savedAt }.
// Bytes rather than a Blob: WebKit has had releases where Blobs read back from
// IndexedDB could not be opened after a relaunch. Plain bytes always can.
export function readPhoto(key) {
  return run('readonly', (store) => store.get(key));
}

export function writePhoto(key, record) {
  return run('readwrite', (store) => store.put(record, key));
}

export function removePhoto(key) {
  return run('readwrite', (store) => store.delete(key));
}

export function photoUrl(record) {
  return URL.createObjectURL(new Blob([record.bytes], { type: record.type || 'image/jpeg' }));
}

// Turns a saved photo left to right, for a selfie that is the other way round from how it should look
export async function flipPhoto(record) {
  const url = photoUrl(record);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Photo could not be encoded'))), 'image/jpeg', PHOTO_QUALITY);
    });
    const { width, height } = canvas;
    canvas.width = 0;
    canvas.height = 0;
    return { ...record, bytes: await blob.arrayBuffer(), type: 'image/jpeg', width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Shrinks a picked photo to 1080 px on its long side as a JPEG at 80%.
// mirror turns it left to right, for a selfie that came back the other way round from its preview.
// Drawing through an <img> keeps the camera's rotation and drops its hidden details, location included.
export async function shrinkPhoto(file, { mirror = false } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, PHOTO_MAX_EDGE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Photo could not be encoded'))), 'image/jpeg', PHOTO_QUALITY);
    });
    // iOS keeps canvas memory until the canvas is emptied
    canvas.width = 0;
    canvas.height = 0;
    return { bytes: await blob.arrayBuffer(), type: 'image/jpeg', width, height, savedAt: Date.now() };
  } finally {
    URL.revokeObjectURL(url);
  }
}
