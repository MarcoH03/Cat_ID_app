// IndexedDB: everything lives here, on the device.
//   items  every record (profile, photos' metadata, vaccines, notes, …) by id
//   full   photo files, as ArrayBuffers (more reliable than Blobs in WebKit)
//   thumb  small versions for the album
//   meta   local-only bits: settings, sync configuration
const NAME = 'anakin';
const STORES = ['items', 'full', 'thumb', 'meta'];
let opening;

function open() {
  opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => STORES.forEach(s => req.result.createObjectStore(s));
    req.onsuccess = () => {
      // iOS can drop the connection while the app is in the background: reopen on next use.
      req.result.onclose = () => { opening = null; };
      resolve(req.result);
    };
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening;
}

/** Runs fn(...stores) in one transaction; resolves with the request's result once it's committed. */
async function tx(names, mode, fn) {
  const run = db => new Promise((resolve, reject) => {
    const t = db.transaction(names, mode);
    const req = fn(...[].concat(names).map(n => t.objectStore(n)));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = t.onabort = () => reject(t.error || new Error('No se pudo guardar'));
  });
  try { return await run(await open()); } catch (e) {
    if (e?.name !== 'InvalidStateError') throw e;
    opening = null;
    return run(await open());
  }
}

export const get = (store, key) => tx(store, 'readonly', s => s.get(key));
export const all = store => tx(store, 'readonly', s => s.getAll());
export const keys = store => tx(store, 'readonly', s => s.getAllKeys());
export const set = (store, key, value) => tx(store, 'readwrite', s => s.put(value, key));
export const del = (store, key) => tx(store, 'readwrite', s => s.delete(key));
export const putItems = items => tx('items', 'readwrite', s => { for (const i of items) s.put(i, i.id); });

/** A photo's record and its files are written together, so there's never one without the other. */
export const putPhoto = (item, full, thumb) => tx(['items', 'full', 'thumb'], 'readwrite', (i, f, t) => {
  i.put(item, item.id);
  f.put(full, item.id);
  t.put(thumb, item.id);
});
export const putFiles = (id, full, thumb) => tx(['full', 'thumb'], 'readwrite', (f, t) => { f.put(full, id); t.put(thumb, id); });
export const dropFiles = id => tx(['full', 'thumb'], 'readwrite', (f, t) => { f.delete(id); t.delete(id); });
export const wipe = () => tx(STORES, 'readwrite', (...stores) => { stores.forEach(s => s.clear()); });
