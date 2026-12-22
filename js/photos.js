// Bringing photos in: read when they were taken, shrink them, and hand out URLs to show them.
import * as db from './db.js';
import { iso } from './dates.js';

const FULL = 2048, THUMB = 480;

/**
 * When the photo was taken, from its EXIF data. Looks for the EXIF header anywhere in the file, so
 * it works for JPEG, HEIC, PNG and WebP alike. Returns a Date or null.
 */
export function exifDate(buffer) {
  const b = new Uint8Array(buffer);
  const v = new DataView(buffer);
  for (let i = 0; i < b.length - 20; i++) {
    // A TIFF header: "II*\0" or "MM\0*"
    if (b[i] === 0x49 ? !(b[i + 1] === 0x49 && b[i + 2] === 0x2a && b[i + 3] === 0) : !(b[i] === 0x4d && b[i + 1] === 0x4d && b[i + 2] === 0 && b[i + 3] === 0x2a)) continue;
    try { const d = readTiff(v, b, i, b[i] === 0x49); if (d) return d; } catch { /* not EXIF after all */ }
  }
  return null;
}

function readTiff(v, b, base, le) {
  const u16 = o => v.getUint16(base + o, le), u32 = o => v.getUint32(base + o, le);
  const tag = (ifd, wanted) => {
    for (let n = u16(ifd), i = 0; i < n; i++) if (u16(ifd + 2 + i * 12) === wanted) return u32(ifd + 2 + i * 12 + 8);
    return null;
  };
  const date = off => {
    if (off == null) return null;
    const s = String.fromCharCode(...b.subarray(base + off, base + off + 19));
    const m = s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (!m || m[1] < '1990') return null;
    const [, y, mo, d, h, mi, se] = m.map(Number);
    return new Date(y, mo - 1, d, h, mi, se);
  };
  const ifd0 = u32(4);
  const exif = tag(ifd0, 0x8769);
  return (exif && (date(tag(exif, 0x9003)) || date(tag(exif, 0x9004)))) || date(tag(ifd0, 0x0132));
}

function decode(blob) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  // An <img> applies the photo's rotation by itself, unlike other ways of decoding.
  return new Promise((resolve, reject) => { img.onload = () => resolve(img); img.onerror = () => reject(new Error('No pude abrir esa imagen')); })
    .finally(() => setTimeout(() => URL.revokeObjectURL(url), 1000));
}

async function shrink(img, max, quality) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; // transparent PNGs would turn black in JPEG
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
  if (!blob) throw new Error('No pude preparar la foto');
  const out = { data: await blob.arrayBuffer(), w: c.width, h: c.height };
  c.width = c.height = 0; // iOS is slow to give canvas memory back otherwise
  return out;
}

/** A picked file → what's needed to save it, plus its date and whether that date can be trusted. */
export async function prepare(file, { fallbackDate, camera } = {}) {
  const raw = await file.arrayBuffer();
  const img = await decode(new Blob([raw], { type: file.type || 'image/jpeg' }));
  const full = await shrink(img, FULL, 0.85);
  const thumb = await shrink(img, THUMB, 0.8);
  let taken = exifDate(raw);
  if (taken && taken > Date.now() + 864e5) taken = null;
  let known = !!taken || !!camera;
  if (!taken && !camera && !fallbackDate && Date.now() - file.lastModified > 120e3) taken = new Date(file.lastModified);
  taken ||= new Date();
  return {
    full: full.data, thumb: thumb.data, w: full.w, h: full.h, srcSize: file.size, takenAt: +taken,
    date: known || !fallbackDate ? iso(taken) : fallbackDate, known,
  };
}

/** For photos that arrive by sync, which travel without their thumbnail. */
export async function makeThumb(full) {
  return (await shrink(await decode(new Blob([full], { type: 'image/jpeg' })), THUMB, 0.8)).data;
}

// ---------- Showing them ----------

const urls = new Map(); // 'thumb:id' → url, for as long as the app is open
export async function photoUrl(id, size = 'thumb') {
  const key = `${size}:${id}`;
  if (urls.has(key)) return urls.get(key);
  const data = await db.get(size, id);
  if (!data) return null;
  if (urls.has(key)) return urls.get(key);
  const url = URL.createObjectURL(new Blob([data], { type: 'image/jpeg' }));
  urls.set(key, url);
  // Full-size photos are heavy: keep only the last few.
  if (size === 'full') {
    const full = [...urls.keys()].filter(k => k.startsWith('full:'));
    if (full.length > 8) { URL.revokeObjectURL(urls.get(full[0])); urls.delete(full[0]); }
  }
  return url;
}
export const cachedUrl = (id, size) => urls.get(`${size}:${id}`);
export const photoFile = async (id, name) => { const d = await db.get('full', id); return d && new File([d], name, { type: 'image/jpeg' }); };
