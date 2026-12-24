// The barcode camera: shows the back camera, reads its frames, and gives back a barcode. Loaded only
// when it is opened. One photo is a poor way to read a barcode (blur, focus, distance); frames come
// 30 times a second and only one of them has to be sharp.
import { ALL_ANGLES, readEAN } from './food-ean.js';

const FRAME_GAP_MS = 90; // time between two reads, so the phone stays cool and the page smooth
const MAX_WIDTH = 1200; // px across the part that is read
const ANGLES = [[0, 90], [0, 12, -12], [90, 78, 102], [0, 25, -25]]; // one set per frame, in turn

let canvas = null;

// The middle of a picture as grey bytes, no more than maxWidth px wide
function greyOf(source, sx, sy, sw, sh, maxWidth) {
  const scale = Math.min(1, maxWidth / sw);
  const w = Math.round(sw * scale);
  const h = Math.round(sh * scale);
  canvas ??= document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  const { data } = context.getImageData(0, 0, w, h);
  const grey = new Uint8Array(w * h);
  for (let i = 0; i < grey.length; i += 1) grey[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
  return { grey, w, h };
}

/* Starts the camera in a video element. onCode gets the digits once, then the camera is off.
   Rejects if there is no camera or it isn't allowed. Returns { stop }. */
export async function startScan(video, onCode) {
  const media = navigator.mediaDevices;
  if (!media?.getUserMedia) throw new DOMException('No camera', 'NotFoundError');
  const stream = await media.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
  let isOn = true;
  let timer = 0;
  let frame = 0;
  let shortCode = null; // eight digits check themselves poorly, so they must be read twice

  const stop = () => {
    isOn = false;
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };

  function read() {
    if (!isOn) return;
    timer = setTimeout(read, FRAME_GAP_MS);
    const { videoWidth: vw, videoHeight: vh, clientWidth: cw, clientHeight: ch } = video;
    if (!vw || !cw || video.readyState < 2) return;
    // Only what the video element shows of the picture (object-fit: cover)
    const scale = Math.max(cw / vw, ch / vh);
    const sw = Math.min(vw, cw / scale);
    const sh = Math.min(vh, ch / scale);
    const { grey, w, h } = greyOf(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, MAX_WIDTH);
    const code = readEAN(grey, w, h, ANGLES[frame % ANGLES.length]);
    frame += 1;
    if (!code) return;
    if (code.length === 8 && code !== shortCode) {
      shortCode = code;
      return;
    }
    stop();
    onCode(code);
  }

  try {
    video.srcObject = stream;
    await video.play();
    // A packet held close is out of focus on many iPhones; with twice the zoom it can be held further away
    const [track] = stream.getVideoTracks();
    const zoom = track.getCapabilities?.().zoom;
    if (zoom && zoom.max >= 2) await track.applyConstraints({ advanced: [{ zoom: Math.max(zoom.min, 2) }] }).catch(() => {});
  } catch (error) {
    stop();
    throw error;
  }
  read();
  return { stop };
}

// The barcode in one photo, at a few sizes: a small one hides blur, a large one keeps thin bars
export async function readPhoto(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    for (const width of [1600, 1000, 2400]) {
      const { grey, w, h } = greyOf(image, 0, 0, image.width, image.height, width);
      const code = readEAN(grey, w, h, ALL_ANGLES);
      if (code) return code;
    }
    return null;
  } finally {
    image.close();
  }
}

/* A packet from Open Food Facts' own server, for barcodes the table on the phone doesn't have.
   Only the digits are sent. Null if nobody has entered its calories yet. */
export async function lookUpPacket(code, get = fetch) {
  const fields = 'product_name,brands,serving_quantity,nutriments';
  const response = await get(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${fields}`, { signal: AbortSignal.timeout?.(8000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Open Food Facts ${response.status}`);
  return packetFrom(code, (await response.json()).product);
}

const number = (value) => {
  const n = Number(value);
  return value === undefined || value === null || value === '' || !Number.isFinite(n) || n < 0 ? null : n;
};

export function packetFrom(code, product) {
  const values = product?.nutriments ?? {};
  const kcal = number(values['energy-kcal_100g']) ?? (number(values.energy_100g) === null ? null : number(values.energy_100g) / 4.184);
  const protein = number(values.proteins_100g) ?? 0;
  const brand = String(product?.brands ?? '').split(',')[0].trim();
  const name = String(product?.product_name ?? '').trim();
  if (kcal === null || kcal > 950 || protein > 100 || protein * 4 > kcal * 1.15 + 5 || !(name || brand)) return null;
  const n = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}`.trim() : name;
  const serving = Math.round(number(product.serving_quantity) ?? 0);
  const a = serving >= 1 && serving <= 300 ? serving : 100;
  return { n: n.slice(0, 80), u: 'g', k: Math.round(kcal * 100) / 10000, p: Math.round(protein * 100) / 10000, a, s: a < 30 ? 1 : 5, c: code };
}
