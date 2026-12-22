// Backup: a normal .zip with every photo as a .jpg and the rest as JSON, so it can be opened
// anywhere even without this app. Photos are already compressed, so files are stored as they are.
import * as db from './db.js';
import { everything, merge, touch } from './store.js';
import { makeThumb } from './photos.js';
import { today } from './dates.js';

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
function crc32(bytes) { let c = ~0; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8; return ~c >>> 0; }

function header(central, name, size, crc, offset) {
  const v = new DataView(new ArrayBuffer(central ? 46 : 30));
  const o = central ? 2 : 0;
  v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
  if (central) v.setUint16(4, 20, true);
  v.setUint16(4 + o, 20, true);
  v.setUint16(6 + o, 0x0800, true); // names are UTF-8
  v.setUint16(12 + o, 0x21, true); // 1 Jan 1980, the format's "no date"
  v.setUint32(14 + o, crc, true);
  v.setUint32(18 + o, size, true);
  v.setUint32(22 + o, size, true);
  v.setUint16(26 + o, name.length, true);
  if (central) v.setUint32(42, offset, true);
  return v.buffer;
}

async function zip(files) {
  const parts = [], index = [];
  let at = 0, indexSize = 0;
  for await (const [path, data] of files) {
    const name = new TextEncoder().encode(path), bytes = new Uint8Array(data), crc = crc32(bytes);
    // Wrapping each file in a Blob lets the browser move it out of memory.
    parts.push(header(false, name, bytes.length, crc), name, new Blob([bytes]));
    index.push(header(true, name, bytes.length, crc, at), name);
    at += 30 + name.length + bytes.length;
    indexSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, index.length / 2, true);
  end.setUint16(10, index.length / 2, true);
  end.setUint32(12, indexSize, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end.buffer], { type: 'application/zip' });
}

/** Path → function that reads that file. Only for zips without compression, like the ones made here. */
async function unzip(blob) {
  const tail = new DataView(await blob.slice(Math.max(0, blob.size - 66000)).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Ese archivo no es una copia de seguridad.');
  const count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
  const dir = new DataView(await blob.slice(start, start + size).arrayBuffer());
  const files = new Map();
  for (let i = 0, p = 0; i < count; i++) {
    const len = dir.getUint32(p + 24, true), n = dir.getUint16(p + 28, true), at = dir.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, n));
    if (dir.getUint16(p + 10, true) !== 0) throw new Error('Esa copia se volvió a comprimir. Usa el .zip original que creó la app.');
    files.set(name, async () => {
      const h = new DataView(await blob.slice(at, at + 30).arrayBuffer());
      const from = at + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      return blob.slice(from, from + len).arrayBuffer();
    });
    p += 46 + n + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
  }
  return files;
}

export async function makeBackup(onProgress) {
  const items = everything().filter(i => !i.deleted);
  const pics = items.filter(i => i.type === 'photo');
  const blob = await zip((async function* () {
    yield ['anakin.json', new TextEncoder().encode(JSON.stringify({ app: 'anakin', schema: 1, savedAt: new Date().toISOString(), items }, null, 1))];
    let n = 0;
    for (const p of pics) {
      const data = await db.get('full', p.id);
      if (data) yield [`fotos/${p.date}_${p.id}.jpg`, data];
      onProgress?.(++n, pics.length);
    }
  })());
  return new File([blob], `anakin-${today()}.zip`, { type: 'application/zip' });
}

/** Adds what's in the backup to what's here. Returns how many records and photos came back. */
export async function restoreBackup(file, onProgress) {
  const files = await unzip(file);
  let data;
  try { data = JSON.parse(new TextDecoder().decode(await files.get('anakin.json')())); } catch { /* checked below */ }
  if (data?.app !== 'anakin' || !Array.isArray(data.items)) throw new Error('Ese archivo no es una copia de seguridad de Anakin.');
  const here = new Map(everything().map(i => [i.id, i]));
  const have = new Set(await db.keys('full'));
  const paths = new Map([...files.keys()].filter(k => k.startsWith('fotos/')).map(k => [k.slice(k.lastIndexOf('_') + 1, -4), k]));
  const items = [];
  let n = 0, pics = 0;
  for (const i of data.items) {
    if (!i?.id || !i.type || i.deleted) continue;
    if (i.type === 'photo') {
      onProgress?.(++n, paths.size);
      if (!have.has(i.id)) {
        if (!paths.has(i.id)) continue;
        const full = await files.get(paths.get(i.id))();
        await db.putFiles(i.id, full, await makeThumb(full));
        pics++;
      }
    }
    // Something deleted since then comes back: restoring means wanting it.
    items.push(here.get(i.id)?.deleted ? { ...i, updatedAt: Math.max(Date.now(), here.get(i.id).updatedAt + 1) } : i);
  }
  const count = await merge(items);
  touch();
  return { count, pics };
}
