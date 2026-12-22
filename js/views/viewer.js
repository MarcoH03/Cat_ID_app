// Full-screen photo viewer: swipe between photos, favourite, edit, share, delete, or play them all.
import { html, useState, useEffect, useLayoutEffect, useRef } from '../vendor/preact-htm.js';
import { byId, put, remove, dayAtHome } from '../store.js';
import { photoFile } from '../photos.js';
import { short, weekday, today, isDate } from '../dates.js';
import { openSheet, FormSheet, DateField, Text, Photo, confirm, deliver, useStore } from '../ui.js';
import { Icon } from '../doodles.js';

export function openViewer(ids, index = 0, { play } = {}) {
  openSheet(({ close }) => html`<${Viewer} ids=${ids} start=${index} play=${play} close=${close} />`, { raw: true });
}

function editPhoto(photo) {
  openSheet(({ close }) => html`<${EditPhoto} photo=${photo} close=${close} />`);
}
function EditPhoto({ photo, close }) {
  const [p, set] = useState({ date: photo.date, caption: photo.caption || '' });
  return html`<${FormSheet} title="Editar foto" close=${close} canSave=${isDate(p.date) && p.date <= today()} onSave=${() => { put({ id: photo.id, date: p.date, caption: p.caption.trim() }); close(); }}>
    <${DateField} label="Día" value=${p.date} max=${today()} onChange=${v => set({ ...p, date: v })} />
    <${Text} label="¿Qué hacía?" area value=${p.caption} onChange=${v => set({ ...p, caption: v })} />
  </${FormSheet}>`;
}

function Viewer({ ids, start, play, close }) {
  useStore();
  const [i, setI] = useState(start);
  const [playing, setPlaying] = useState(!!play);
  const strip = useRef(), root = useRef();
  const list = ids.map(byId).filter(Boolean);
  const at = Math.min(i, list.length - 1);
  const p = list[at];

  useLayoutEffect(() => { strip.current.scrollLeft = start * strip.current.clientWidth; root.current.focus(); }, []);
  useEffect(() => { if (!list.length) close(); }, [list.length]);
  const go = (n, smooth = true) => strip.current?.scrollTo({ left: n * strip.current.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  useEffect(() => {
    if (!playing) return;
    if (at >= list.length - 1) { const t = setTimeout(() => setPlaying(false), 1200); return () => clearTimeout(t); }
    const t = setTimeout(() => go(at + 1, false), 1100);
    return () => clearTimeout(t);
  }, [playing, at]);
  if (!p) return html`<div ref=${root}><div ref=${strip}></div></div>`;

  const onScroll = e => { const n = Math.round(e.target.scrollLeft / e.target.clientWidth); if (n !== i) setI(n); };
  const onKey = e => {
    if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); else return;
    e.preventDefault();
  };
  const del = async () => { if (await confirm({ title: '¿Borrar esta foto?', text: 'Se quita del álbum para siempre.' })) remove(p.id); };
  const share = async () => { const f = await photoFile(p.id, `anakin-${p.date}.jpg`); if (f) deliver(f); };
  const day = dayAtHome(p.date);
  return html`<div class="viewer" role="dialog" aria-modal="true" aria-label="Foto" tabindex="-1" ref=${root} onKeyDown=${onKey}>
    <div class="viewer-top">
      <button class="round" onClick=${close} aria-label="Cerrar"><${Icon} name="close" size=${20} w=${2.4} /></button>
      <span>${at + 1} de ${list.length}</span>
      ${list.length > 1 ? html`<button class="round" onClick=${() => { if (!playing && at === list.length - 1) go(0, false); setPlaying(!playing); }} aria-label=${playing ? 'Pausar' : 'Ver una tras otra'}><${Icon} name=${playing ? 'pause' : 'play'} size=${20} w=${2.2} /></button>` : html`<span class="round-gap"></span>`}
    </div>
    <div class="strip" ref=${strip} onScroll=${onScroll} onPointerDown=${() => setPlaying(false)}>
      ${list.map((q, n) => html`<div class="slide" key=${q.id}>${Math.abs(n - at) < 3 && html`<${Photo} id=${q.id} size="full" alt=${q.caption || `Foto del ${short(q.date, true)}`} />`}</div>`)}
    </div>
    <div class="viewer-info">
      <h2>${day ? `Día ${day} en casa` : short(p.date, true)}</h2>
      <p>${weekday(p.date)}${day ? `, ${short(p.date, true)}` : ''}</p>
      ${p.caption && html`<p class="caption">${p.caption}</p>`}
      <div class="viewer-tools">
        <button class="round" aria-pressed=${!!p.fav} onClick=${() => put({ id: p.id, fav: !p.fav })} aria-label="Favorita"><${Icon} name="heart" fill=${p.fav ? 'var(--pink)' : 'none'} /></button>
        <button class="round" onClick=${() => editPhoto(p)} aria-label="Editar"><${Icon} name="pencil" /></button>
        <button class="round" onClick=${share} aria-label="Compartir"><${Icon} name="share" /></button>
        <button class="round" onClick=${del} aria-label="Borrar"><${Icon} name="trash" /></button>
      </div>
    </div>
  </div>`;
}
