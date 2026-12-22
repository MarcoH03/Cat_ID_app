// Shared building blocks: pages, sheets, messages, form fields, photos.
import { html, useState, useEffect, useRef } from './vendor/preact-htm.js';
import { subscribe, profile } from './store.js';
import { Sketch, Icon, Marker } from './doodles.js';
import { SleepCat, coatOf } from './cats.js';
import { photoUrl, cachedUrl } from './photos.js';

export function useStore() {
  const [, set] = useState(0);
  useEffect(() => subscribe(v => set(v)), []);
}

// ---------- Sheets and messages ----------

const bus = new Set();
let overlays = [], toasts = [], seq = 0;
const emit = () => bus.forEach(fn => fn(++seq));

/**
 * Opens a sheet. `render({ close })` draws it. `ask` is a question to confirm before throwing the
 * sheet away by dragging or tapping outside. `raw` leaves out the sheet itself (photo viewer).
 */
export function openSheet(render, opts = {}) {
  const id = ++seq;
  overlays = [...overlays, { id, render, opts, back: document.activeElement }];
  emit();
  return () => closeSheet(id);
}
function closeSheet(id) {
  const o = overlays.find(x => x.id === id);
  if (!o || o.closing) return;
  overlays = overlays.map(x => (x.id === id ? { ...x, closing: true } : x));
  emit();
  o.back?.focus?.({ preventScroll: true });
  setTimeout(() => { overlays = overlays.filter(x => x.id !== id); emit(); }, 260);
}
async function dismiss(o) {
  if (o.opts.ask && !(await confirm(o.opts.ask))) return;
  o.opts.onDismiss?.();
  closeSheet(o.id);
}
export const closeTop = () => { const o = overlays.filter(x => !x.closing).at(-1); if (o) dismiss(o); };

export function confirm({ title, text, yes = 'Borrar', danger = true }) {
  return new Promise(resolve => openSheet(({ close }) => html`
    <div class="confirm">
      <h2>${title}</h2>${text && html`<p>${text}</p>`}
      <${Button} kind=${danger ? 'danger' : 'main'} seed=${4} onClick=${() => { close(); resolve(true); }}>${yes}</${Button}>
      <${Button} seed=${5} onClick=${() => { close(); resolve(false); }}>Cancelar</${Button}>
    </div>`, { onDismiss: () => resolve(false), small: true }));
}

export function toast(text, { action, onAction, ms = 3200 } = {}) {
  const id = ++seq;
  const drop = () => { toasts = toasts.filter(t => t.id !== id); emit(); };
  toasts = [...toasts.slice(-1), { id, text, action, onAction: () => { drop(); onAction(); } }];
  emit();
  setTimeout(drop, action ? Math.max(ms, 6000) : ms);
}

export function Overlays() {
  const [, set] = useState(0);
  useEffect(() => { bus.add(set); return () => bus.delete(set); }, []);
  const open = overlays.some(o => !o.closing);
  useEffect(() => { document.documentElement.classList.toggle('locked', open); }, [open]);
  return html`
    ${overlays.map(o => (o.opts.raw
      ? html`<div key=${o.id} class=${o.closing ? 'closing' : ''}>${o.render({ close: () => closeSheet(o.id) })}</div>`
      : html`<${Sheet} key=${o.id} o=${o} />`))}
    <div class="toasts" role="status">${toasts.map(t => html`<${Sketch} key=${t.id} class="toast" r=${18} seed=${t.id} fill="var(--toast)">
      <span>${t.text}</span>${t.action && html`<button onClick=${t.onAction}>${t.action}</button>`}</${Sketch}>`)}</div>`;
}

function Sheet({ o }) {
  const ref = useRef(), drag = useRef(null);
  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);
  const move = e => {
    if (!drag.current) return;
    drag.current.dy = Math.max(0, e.touches[0].clientY - drag.current.y);
    ref.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const end = () => {
    const dy = drag.current?.dy || 0;
    drag.current = null;
    ref.current.style.transform = '';
    if (dy > 100) dismiss(o);
  };
  return html`<div class=${`sheet-wrap${o.closing ? ' closing' : ''}`}>
    <div class="backdrop" onClick=${() => dismiss(o)}></div>
    <div class=${`sheet${o.opts.small ? ' small' : ''}`} role="dialog" aria-modal="true" tabindex="-1" ref=${ref}>
      <div class="grab" onTouchStart=${e => { drag.current = { y: e.touches[0].clientY, dy: 0 }; }} onTouchMove=${move} onTouchEnd=${end} onTouchCancel=${end}><span></span></div>
      ${o.render({ close: () => closeSheet(o.id) })}
    </div>
  </div>`;
}

/** The usual sheet with a form: ✕ on the left, ✓ on the right, as in iOS. */
export function FormSheet({ title, close, onSave, canSave = true, children }) {
  const save = e => { e?.preventDefault(); if (canSave) onSave(); };
  return html`<form class="form" onSubmit=${save}>
    <header class="form-head">
      <button type="button" class="round" onClick=${close} aria-label="Cancelar"><${Icon} name="close" size=${20} w=${2.4} /></button>
      <h2>${title}</h2>
      <button type="submit" class="round go" disabled=${!canSave} aria-label="Guardar"><${Icon} name="check" size=${22} w=${2.6} /></button>
    </header>
    <div class="form-body">${children}</div>
  </form>`;
}

// ---------- Pages and buttons ----------

export function Page({ title, sub, tone = 'yellow', back, actions, children }) {
  return html`<div class="page" style=${`--tone:var(--${tone})`}>
    <header class="top">
      ${back && html`<a class="round" href=${back} aria-label="Volver"><${Icon} name="back" size=${22} w=${2.4} /></a>`}
      <div class="title"><h1><span>${title}<${Marker} /></span></h1>${sub && html`<p>${sub}</p>`}</div>
      <div class="actions">${actions}</div>
    </header>
    ${children}
  </div>`;
}

export const Round = ({ icon, label, ...rest }) => html`<button class="round" aria-label=${label} ...${rest}><${Icon} name=${icon} size=${22} w=${2.2} /></button>`;

const FILLS = { main: 'var(--tone, var(--yellow))', danger: 'var(--red)', plain: 'var(--sheet)' };
export function Button({ kind = 'plain', icon, children, class: cls = '', as = 'button', seed = 3, ...rest }) {
  return html`<${Sketch} as=${as} type=${as === 'button' ? rest.type || 'button' : undefined} class=${`btn ${kind} ${cls}`} r=${16} seed=${seed} fill=${FILLS[kind]} ...${rest}>
    ${icon && html`<${Icon} name=${icon} size=${20} />`}<span>${children}</span></${Sketch}>`;
}

export const Section = ({ title, action, children }) => html`<section><div class="section-head"><h2>${title}</h2>${action}</div>${children}</section>`;

export const Empty = ({ title, text, children }) => html`<div class="empty"><${SleepCat} coat=${coatOf(profile())} /><h3>${title}</h3>${text && html`<p>${text}</p>`}${children}</div>`;

export function Tabs({ options, value, onChange, label }) {
  return html`<${Sketch} class="tabs" role="tablist" aria-label=${label} r=${16} seed=${9} fill="var(--sheet)" twice=${false}>
    ${options.map(([v, text, n]) => html`<button type="button" role="tab" aria-selected=${v === value} key=${v} onClick=${() => onChange(v)}>${text}${n ? html` <small>${n}</small>` : ''}</button>`)}
  </${Sketch}>`;
}

// ---------- Form fields ----------

export const Field = ({ label, hint, children }) => html`<label class="field"><span>${label}</span>${children}${hint && html`<small>${hint}</small>`}</label>`;
export const Text = ({ label, hint, value, onChange, area, ...rest }) => html`<${Field} label=${label} hint=${hint}>
  ${area ? html`<textarea rows="3" value=${value} onInput=${e => onChange(e.target.value)} ...${rest}></textarea>`
    : html`<input value=${value} onInput=${e => onChange(e.target.value)} autocomplete="off" ...${rest} />`}</${Field}>`;
export const DateField = ({ label, hint, value, onChange, ...rest }) => html`<${Field} label=${label} hint=${hint}><input type="date" value=${value} onInput=${e => onChange(e.target.value)} ...${rest} /></${Field}>`;
export const Select = ({ label, hint, value, onChange, options }) => html`<${Field} label=${label} hint=${hint}><select value=${value} onChange=${e => onChange(e.target.value)}>${options.map(([v, t]) => html`<option value=${v} selected=${v === value}>${t}</option>`)}</select></${Field}>`;

export function Chips({ label, options, value, onChange }) {
  return html`<div class="chips" role="group" aria-label=${label}>${options.map(([v, text, icon]) => html`
    <button type="button" key=${v} class="chip" aria-pressed=${v === value} onClick=${() => onChange(v)}>${icon && html`<${Icon} name=${icon} size=${17} />`}${text}</button>`)}</div>`;
}

// ---------- Photos ----------

const seen = typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); e.target._show?.(); } }), { rootMargin: '600px' });

/** A photo from the album, loaded when it's about to be on screen. */
export function Photo({ id, size = 'thumb', alt = '' }) {
  const ref = useRef();
  const [url, setUrl] = useState(() => cachedUrl(id, size));
  const [near, setNear] = useState(!!url || size === 'full');
  useEffect(() => { if (near) return; const el = ref.current; el._show = () => setNear(true); seen.observe(el); return () => seen.unobserve(el); }, []);
  useEffect(() => {
    let alive = true;
    // Runs on every render: a photo's file can arrive after its record, through sync.
    if (near && !url) photoUrl(id, size).then(u => { if (alive && u) setUrl(u); }).catch(() => {});
    return () => { alive = false; };
  });
  return url ? html`<img class="ph" src=${url} alt=${alt} draggable=${false} decoding="async" />` : html`<span class="ph loading" ref=${ref}></span>`;
}

/** Save or send a file: iOS's share sheet where there is one, a download elsewhere. */
export async function deliver(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; if (e.name !== 'NotAllowedError') console.warn(e); }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30e3);
  return true;
}
