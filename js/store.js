// All the app's data: a flat set of records kept in memory and saved to IndexedDB.
// Every record is { id, type, updatedAt, … }. Deleting leaves { id, type, deleted } behind so a
// deletion reaches your other devices when sync is on.
//
//   profile (one)  name, birth, arrival, sex, breed, coat, color, job, chip, neutered, vet, vetPhone, allergies
//   photo          date, takenAt, caption, fav, w, h, srcSize
//   dose           kind, name, due, time, done, repeat, clinic, notes
//   weight         date, kg
//   note           date, mood, title, text
//   todo           list (buy | teach | do), text, detail, done, level, createdAt
import * as db from './db.js';
import { today, addDays, addMonths, diffDays } from './dates.js';

const items = new Map();
const listeners = new Set();
let version = 0;

export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function emit(source) { version++; cache.clear(); listeners.forEach(fn => fn(version, source)); }

const cache = new Map();
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const byId = id => { const i = items.get(id); return i && !i.deleted ? i : null; };
export const everything = () => [...items.values()];
const ofType = type => memo(type, () => [...items.values()].filter(i => i.type === type && !i.deleted));

const DEFAULTS = { calendarView: 'calendar', theme: 'auto' };
export let settings = { ...DEFAULTS };

export async function load() {
  for (const i of await db.all('items')) items.set(i.id, i);
  settings = { ...settings, ...(await db.get('meta', 'settings')) };
}

export function setSetting(key, value) {
  settings = { ...settings, [key]: value };
  db.set('meta', 'settings', settings).catch(() => {});
  emit('settings');
}

// If a write fails (disk full, for instance) the person has to know, not just the console.
let onError = () => {};
export const onSaveError = fn => { onError = fn; };
const guard = promise => promise.catch(e => { console.error(e); onError(e); throw e; });

const stamp = item => ({ ...item, updatedAt: Math.max(Date.now(), (items.get(item.id)?.updatedAt || 0) + 1) });

/** Create or change a record. Pass only what changes for one that exists. */
export function put(patch) {
  const id = patch.id || uid();
  const item = stamp({ createdAt: Date.now(), ...byId(id), ...patch, id });
  items.set(id, item);
  emit('local');
  guard(db.putItems([item])).catch(() => {});
  return item;
}

export async function addPhoto(meta, full, thumb) {
  const item = stamp({ id: uid(), type: 'photo', createdAt: Date.now(), ...meta });
  await guard(db.putPhoto(item, full, thumb));
  items.set(item.id, item);
  emit('local');
  return item;
}

export function remove(id) {
  const old = byId(id);
  if (!old) return;
  const tomb = stamp({ id, type: old.type, deleted: true });
  items.set(id, tomb);
  emit('local');
  guard(db.putItems([tomb])).catch(() => {});
  if (old.type === 'photo') db.dropFiles(id).catch(() => {});
}

/** Records coming from sync or a backup: per record, the newest change wins. */
export async function merge(incoming) {
  const fresh = incoming.filter(i => i && i.id && i.type && !(items.get(i.id)?.updatedAt >= i.updatedAt));
  if (!fresh.length) return 0;
  await guard(db.putItems(fresh));
  for (const i of fresh) {
    items.set(i.id, i);
    if (i.deleted && i.type === 'photo') db.dropFiles(i.id).catch(() => {});
  }
  emit('merge');
  return fresh.length;
}

export async function eraseAll() {
  await db.wipe();
  items.clear();
  settings = { ...DEFAULTS };
  emit('settings');
}

/** Tell the screens that photo files arrived (they aren't records). */
export const touch = () => emit('files');

// ---------- Anakin ----------

export const BLANK_PROFILE = {
  id: 'profile', type: 'profile', name: 'Anakin', sex: 'Macho', birth: '', arrival: '', breed: '', coat: '', color: '',
  job: 'El Elegido', chip: '', neutered: '', vet: '', vetPhone: '', allergies: '',
};
export const profile = () => ({ ...BLANK_PROFILE, ...byId('profile') });
export const hasProfile = () => !!byId('profile');

/** "Día 1" is the day he came home. */
export const dayAtHome = (date = today()) => {
  const { arrival } = profile();
  return arrival && date >= arrival ? diffDays(arrival, date) + 1 : null;
};

// ---------- Photos ----------

/** Newest first. */
export const photos = () => memo('photos', () => ofType('photo').slice().sort((a, b) =>
  b.date.localeCompare(a.date) || (b.takenAt || 0) - (a.takenAt || 0) || b.createdAt - a.createdAt));
export const photosByDay = () => memo('byDay', () => {
  const m = new Map();
  for (const p of photos()) { if (!m.has(p.date)) m.set(p.date, []); m.get(p.date).push(p); }
  return m;
});
/** The photo that stands for a day: a favourite if there is one, or else the last one taken. */
export const coverOf = date => { const l = photosByDay().get(date); return l && (l.find(p => p.fav) || l[0]); };

/** Days in a row with a photo, up to today (or yesterday, if today's is still missing). */
export function streak() {
  const days = photosByDay();
  let d = today(), n = 0;
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// ---------- Health ----------

export const KINDS = {
  vaccine: { label: 'Vacuna', icon: 'syringe', doneText: '¡Puesta!' },
  deworm: { label: 'Desparasitar', icon: 'bug', doneText: '¡Ya está!' },
  vet: { label: 'Veterinario', icon: 'steth', doneText: '¡Ya fuimos!' },
};
export const REPEATS = [
  ['', 'No se repite'], ['3w', 'En 3 semanas'], ['4w', 'En 4 semanas'], ['1m', 'En 1 mes'], ['3m', 'En 3 meses'],
  ['6m', 'En 6 meses'], ['12m', 'En 1 año'], ['36m', 'En 3 años'],
];
export const nextDate = (date, repeat) => {
  if (!repeat || !date) return '';
  const n = parseInt(repeat, 10);
  return repeat.endsWith('w') ? addDays(date, n * 7) : addMonths(date, n);
};

export const dosesDue = () => memo('due', () => ofType('dose').filter(d => !d.done).sort((a, b) => a.due.localeCompare(b.due) || (a.time || '').localeCompare(b.time || '')));
export const dosesDone = () => memo('done', () => ofType('dose').filter(d => d.done).sort((a, b) => b.done.localeCompare(a.done) || b.createdAt - a.createdAt));

const same = (a, b) => a.kind === b.kind && a.name.trim().toLowerCase() === b.name.trim().toLowerCase();

/**
 * Marks a dose as given and, if it repeats, writes down the next one. Doesn't when there's already
 * one pending, or when a later one was given (you're filling in old history).
 */
export function completeDose(dose, done, repeat) {
  const saved = put({ ...dose, type: 'dose', done, due: dose.due || done, repeat });
  const due = nextDate(done, repeat);
  if (!due) return null;
  const others = ofType('dose').filter(d => d.id !== saved.id && same(d, saved));
  if (others.some(d => !d.done || d.done > done)) return null;
  return put({ type: 'dose', kind: saved.kind, name: saved.name, due, done: '', repeat, clinic: saved.clinic || '', notes: '', time: '' });
}

export const weights = () => memo('weights', () => ofType('weight').slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt));
export const kg = n => `${n.toLocaleString('es', { maximumFractionDigits: 2 })} kg`;

// ---------- Diary and to-dos ----------

export const MOODS = {
  first: { label: 'Primera vez', icon: 'star' },
  prank: { label: 'Travesura', icon: 'zap' },
  love: { label: 'Ternura', icon: 'heart' },
  play: { label: 'Juego', icon: 'yarn' },
  food: { label: 'Comida', icon: 'fish' },
  health: { label: 'Salud', icon: 'steth' },
  other: { label: 'Otra cosa', icon: 'pencil' },
};
export const notes = () => ofType('note');

export const LISTS = {
  buy: { label: 'Comprar', placeholder: 'Un ratón de cuerda…', empty: 'Nada por comprar. Anakin opina distinto.' },
  teach: { label: 'Enseñarle', placeholder: 'Dar la patita…', empty: '¿Qué le enseñamos primero?' },
  do: { label: 'Hacer', placeholder: 'Cortarle las uñas…', empty: 'Todo hecho. A dormir la siesta.' },
};
/** How far along a trick is: tap a paw at a time. */
export const LEVELS = ['Sin empezar', 'Empezando', 'Casi lo tiene', '¡Se lo sabe!'];
export const todos = list => memo(`todo-${list}`, () => ofType('todo').filter(t => t.list === list)
  .sort((a, b) => !!a.done - !!b.done || (a.done ? b.done - a.done : a.createdAt - b.createdAt)));
