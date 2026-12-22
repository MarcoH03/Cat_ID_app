// Optional sync through a PRIVATE GitHub repository of yours, with no server: the same idea as in
// TV Tracker. anakin.json holds every record (the newest change to each one wins) and fotos/<id>.jpg
// each photo. Every save is a commit, so the repository is also a backup with history.
import * as db from './db.js';
import { everything, merge, byId, subscribe as onStore, touch } from './store.js';
import { makeThumb } from './photos.js';

const API = 'https://api.github.com';
const FILE = 'anakin.json';
export const DEFAULT_REPO = 'anakin-datos';

const s = { cfg: null, sent: {}, last: 0, status: 'off', error: '', progress: '', sha: null, etag: null, remote: null, busy: false, again: false };
const listeners = new Set();
let timer, started = false;
const set = patch => { Object.assign(s, patch); listeners.forEach(fn => fn()); };
const fail = (message, extra) => Object.assign(new Error(message), extra);

async function api(method, path, { body, headers, cfg = s.cfg } = {}) {
  try {
    return await fetch(API + path, {
      method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${cfg.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...headers },
    });
  } catch { throw fail('No hay conexión con GitHub.', { offline: true }); }
}

function problem(res) {
  if (res.status === 401) return fail('El token no es válido o caducó. Crea uno nuevo y vuelve a conectar.');
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) return fail('GitHub pide una pausa. Lo reintento en un rato.');
  if (res.status === 403) return fail('El token no puede escribir ahí. Dale permiso «Contents: Read and write».');
  if (res.status === 404) return fail('No encuentro ese repositorio. Revisa el nombre y que el token tenga acceso.');
  return fail(`GitHub respondió con un error (${res.status}).`);
}

const repo = (c = s.cfg) => `/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`;
const at = path => `${repo()}/contents/${path}`;

function toB64(data) {
  const b = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(bin);
}
const fromB64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function pull() {
  const res = await api('GET', at(FILE), { headers: s.remote && s.etag ? { 'If-None-Match': s.etag } : {} });
  if (res.status === 304) return s.remote;
  if (res.status === 404) { s.sha = s.etag = null; return []; }
  if (!res.ok) throw problem(res);
  const j = await res.json();
  let { content } = j;
  if (!content && j.size) { // files over 1 MB come without their content
    const b = await api('GET', `${repo()}/git/blobs/${j.sha}`);
    if (!b.ok) throw problem(b);
    ({ content } = await b.json());
  }
  let data;
  try { data = JSON.parse(fromB64(content)); } catch { /* checked below */ }
  if (data?.app !== 'anakin' || !Array.isArray(data.items)) throw fail(`El archivo ${FILE} del repositorio está dañado. Recupéralo desde su historial.`);
  s.sha = j.sha;
  s.etag = res.headers.get('ETag');
  return data.items;
}

/** False when another device saved in between: pull and try again. */
async function push(items) {
  const lines = items.slice().sort((a, b) => (a.id < b.id ? -1 : 1)).map(i => JSON.stringify(i));
  const res = await api('PUT', at(FILE), { body: { message: 'Actualizar datos de Anakin', content: toB64(`{"app":"anakin","schema":1,"items":[\n${lines.join(',\n')}\n]}\n`), ...(s.sha ? { sha: s.sha } : {}) } });
  if (res.status === 409 || res.status === 422) return false;
  if (!res.ok) throw problem(res);
  s.sha = (await res.json()).content.sha;
  s.etag = null;
  return true;
}

async function syncRecords() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const remote = await pull();
    await merge(remote);
    const mine = everything();
    const theirs = new Map(remote.map(i => [i.id, i.updatedAt]));
    if (mine.every(i => theirs.get(i.id) >= i.updatedAt)) { s.remote = remote; return; }
    if (await push(mine)) { s.remote = mine; return; }
    s.etag = null;
    await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
  }
  throw fail('Otro dispositivo está guardando a la vez. Lo reintento en un rato.');
}

const saveSent = () => db.set('meta', 'sent', s.sent);

async function syncPhotos() {
  const have = new Set(await db.keys('full'));
  const pics = everything().filter(i => i.type === 'photo');
  const up = pics.filter(p => !p.deleted && have.has(p.id) && !s.sent[p.id]);
  const down = pics.filter(p => !p.deleted && !have.has(p.id)).sort((a, b) => b.date.localeCompare(a.date));
  const gone = pics.filter(p => p.deleted && s.sent[p.id]);
  let n = 0;
  const step = text => set({ progress: `${text} ${++n} de ${up.length + down.length}` });
  for (const p of up) {
    step('Subiendo foto');
    const data = await db.get('full', p.id);
    if (!data || !byId(p.id)) continue;
    const body = { message: `Foto del ${p.date}`, content: toB64(data) };
    let res = await api('PUT', at(`fotos/${p.id}.jpg`), { body });
    if (res.status === 409) { await new Promise(r => setTimeout(r, 1500)); res = await api('PUT', at(`fotos/${p.id}.jpg`), { body }); }
    // 422: it's there already (another device sent it, or the answer got lost last time).
    if (!res.ok && res.status !== 422) throw problem(res);
    s.sent[p.id] = 1;
    await saveSent();
  }
  for (const p of down) {
    step('Bajando foto');
    const res = await api('GET', at(`fotos/${p.id}.jpg`), { headers: { Accept: 'application/vnd.github.raw+json' } });
    if (res.status === 404) continue; // the other device hasn't sent it yet
    if (!res.ok) throw problem(res);
    const full = await res.arrayBuffer();
    await db.putFiles(p.id, full, await makeThumb(full));
    s.sent[p.id] = 1;
    await saveSent();
    touch();
  }
  for (const p of gone) {
    const res = await api('GET', at(`fotos/${p.id}.jpg`));
    if (res.ok) {
      const { sha } = await res.json();
      const d = await api('DELETE', at(`fotos/${p.id}.jpg`), { body: { message: `Borrar foto ${p.id}`, sha } });
      if (!d.ok && d.status !== 404) continue; // next time
    } else if (res.status !== 404) continue;
    delete s.sent[p.id];
    await saveSent();
  }
}

async function run() {
  if (!s.cfg) return;
  if (s.busy) { s.again = true; return; }
  s.busy = true;
  set({ status: 'syncing', progress: '' });
  try {
    await syncRecords();
    await syncPhotos();
    s.last = Date.now();
    await db.set('meta', 'lastSync', s.last);
    if (s.cfg) set({ status: 'idle', error: '', progress: '' });
  } catch (e) {
    console.warn('[sync]', e);
    if (s.cfg) set({ status: e.offline ? 'offline' : 'error', error: e.message, progress: '' });
  } finally {
    s.busy = false;
    if (s.again) { s.again = false; later(500); }
  }
}
const later = (ms = 1500) => { if (s.cfg) { clearTimeout(timer); timer = setTimeout(run, ms); } };

function start() {
  if (started) return;
  started = true;
  onStore((_, source) => { if (source === 'local') later(); });
  setInterval(() => { if (document.visibilityState === 'visible') run(); }, 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
  addEventListener('online', run);
}

/** Accepts "user" + "repo", "user/repo" or a GitHub link. */
function parseRepo(owner, name) {
  let o = owner.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/^@/, ''), r = name.trim();
  if (o.includes('/')) { const [a, b] = o.split('/'); o = a; r = b || r; }
  return { owner: o, repo: r.replace(/\.git$/, '') };
}

export const cloud = {
  get on() { return !!s.cfg; }, get cfg() { return s.cfg; }, get status() { return s.status; }, get error() { return s.error; },
  get last() { return s.last; }, get progress() { return s.progress; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  now: run,

  async init() {
    s.cfg = (await db.get('meta', 'cloud')) || null;
    s.sent = (await db.get('meta', 'sent')) || {};
    s.last = (await db.get('meta', 'lastSync')) || 0;
    if (s.cfg) { set({ status: 'idle' }); start(); run(); }
  },

  async connect({ owner, repo: name, token }) {
    const cfg = { ...parseRepo(owner, name), token: token.trim() };
    if (!cfg.owner || !cfg.repo || !cfg.token) throw fail('Faltan datos.');
    const res = await api('GET', repo(cfg), { cfg });
    if (!res.ok) throw problem(res);
    if (!(await res.json()).private) throw fail('Ese repositorio es público y cualquiera podría ver las fotos. Usa uno privado.');
    Object.assign(s, { cfg, sent: {}, sha: null, etag: null, remote: null });
    await db.set('meta', 'cloud', cfg);
    await saveSent();
    start();
    try { await syncRecords(); } catch (e) { await this.disconnect(); throw e; }
    run(); // photos follow in the background
  },

  async disconnect() {
    clearTimeout(timer);
    await Promise.all(['cloud', 'sent', 'lastSync'].map(k => db.del('meta', k)));
    set({ cfg: null, sent: {}, last: 0, sha: null, etag: null, remote: null, status: 'off', error: '', progress: '' });
  },

  /** Paste it on another device to join. It includes the token. */
  code: () => `anakin-${toB64(JSON.stringify([s.cfg.owner, s.cfg.repo, s.cfg.token]))}`,
  readCode(text) {
    try { const [owner, name, token] = JSON.parse(fromB64(text.trim().replace(/^anakin-/, ''))); return { owner, repo: name, token }; } catch { throw fail('Ese código no es válido. Cópialo otra vez.'); }
  },
};
