// Adding photos: the camera and gallery buttons, and the sheet to check them before saving.
import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { addPhoto, photos, dayAtHome } from '../store.js';
import { prepare } from '../photos.js';
import { today, short, weekday, isDate } from '../dates.js';
import { openSheet, FormSheet, DateField, Text, toast, deliver, Button } from '../ui.js';
import { Icon, Sketch, celebrate } from '../doodles.js';

/** A button that opens the camera (`camera`) or the gallery. */
export function PhotoButton({ camera, date, seed = 1, fill = 'var(--sheet)', class: cls = '', children, onPick }) {
  const pick = e => {
    const files = [...e.target.files];
    e.target.value = ''; // so the same photo can be picked twice in a row
    if (files.length) { onPick?.(); openImport(files, { camera, date }); }
  };
  return html`<${Sketch} as="label" class=${`btn photo-btn ${cls}`} r=${18} seed=${seed} fill=${fill}>
    <input type="file" accept="image/*" capture=${camera ? 'environment' : undefined} multiple=${!camera} onChange=${pick} />
    <${Icon} name=${camera ? 'camera' : 'photo'} size=${24} /><span>${children}</span>
  </${Sketch}>`;
}

export function openAddTo(date) {
  openSheet(({ close }) => html`<div class="confirm">
    <h2>${weekday(date)}, ${short(date)}</h2>
    <p>Aún no hay foto de este día${dayAtHome(date) ? `, el ${dayAtHome(date)} en casa` : ''}.</p>
    ${date === today() && html`<${PhotoButton} camera fill="var(--pink)" date=${date} onPick=${close}>Tirarle una foto</${PhotoButton}>`}
    <${PhotoButton} date=${date} seed=${2} onPick=${close}>Elegir de la galería</${PhotoButton}>
  </div>`, { small: true });
}

function openImport(files, opts) {
  openSheet(({ close }) => html`<${Import} files=${files} opts=${opts} close=${close} />`,
    { ask: { title: opts.camera ? '¿Descartar la foto?' : '¿Descartar estas fotos?', text: opts.camera ? 'La foto que acabas de tirar se perderá.' : 'No se guardarán en el álbum.', yes: 'Descartar' } });
}

function Import({ files, opts, close }) {
  const [list, setList] = useState([]);
  const [n, setN] = useState(0);
  const [info, setInfo] = useState({ dup: 0, bad: 0 });
  const [saving, setSaving] = useState(false);
  const ready = n === files.length;

  useEffect(() => {
    let alive = true;
    const made = [];
    (async () => {
      for (const file of files) {
        try {
          const p = await prepare(file, { camera: opts.camera, fallbackDate: opts.date });
          if (!alive) return;
          const dup = !opts.camera && photos().some(q => q.srcSize === p.srcSize && q.takenAt === p.takenAt);
          if (dup) setInfo(i => ({ ...i, dup: i.dup + 1 }));
          else {
            const url = URL.createObjectURL(new Blob([p.thumb], { type: 'image/jpeg' }));
            made.push(url);
            const item = { ...p, key: made.length, url, caption: '', asked: !p.known };
            setList(l => [...l, item].sort((a, b) => b.asked - a.asked)); // the ones to check go first
          }
        } catch (e) { console.warn(e); if (alive) setInfo(i => ({ ...i, bad: i.bad + 1 })); }
        if (alive) setN(x => x + 1);
      }
    })();
    return () => { alive = false; made.forEach(u => URL.revokeObjectURL(u)); };
  }, []);

  const edit = (key, patch) => setList(l => l.map(p => (p.key === key ? { ...p, ...patch } : p)));
  const save = async () => {
    setSaving(true);
    const left = [...list];
    try {
      while (left.length) {
        const { full, thumb, date, takenAt, caption, w, h, srcSize } = left[0];
        await addPhoto({ date, takenAt, caption: caption.trim(), w, h, srcSize }, full, thumb);
        left.shift();
      }
      close();
      celebrate();
      toast(list.length === 1 ? '¡Al álbum! 📸' : `${list.length} fotos al álbum 📸`);
    } catch { setList(left); setSaving(false); }
  };

  const one = files.length === 1;
  return html`<${FormSheet} title=${one ? 'Foto nueva' : ready ? `${list.length} fotos` : `Revelando ${n + 1} de ${files.length}…`}
      close=${close} onSave=${save} canSave=${ready && !saving && list.length > 0 && list.every(p => isDate(p.date) && p.date <= today())}>
    ${one && !ready && html`<p class="note">Revelando la foto…</p>`}
    ${info.dup > 0 && html`<p class="note">${info.dup === 1 ? 'Una ya estaba en el álbum, así que la salté.' : `${info.dup} ya estaban en el álbum, así que las salté.`}</p>`}
    ${info.bad > 0 && html`<p class="note warn">${info.bad === 1 ? 'Hay una imagen que no pude abrir.' : `Hay ${info.bad} imágenes que no pude abrir.`}</p>`}
    ${ready && list.some(p => !p.known) && html`<p class="note warn">${one ? 'Esta foto no trae su fecha. Revísala antes de guardar.' : 'Hay fotos que no traen su fecha. Las puse las primeras para que las revises.'}</p>`}
    ${list.map(p => html`<div class=${`import${one ? ' one' : ''}${p.known ? '' : ' check'}`} key=${p.key}>
      <img src=${p.url} alt="" />
      <div class="import-fields">
        <${DateField} label=${p.known ? 'Día' : 'Día (revísalo)'} value=${p.date} max=${today()} onChange=${v => edit(p.key, { date: v, known: true })} />
        <${Text} label="¿Qué hacía?" value=${p.caption} placeholder="Durmiendo en el teclado…" onChange=${v => edit(p.key, { caption: v })} />
        ${!one && html`<button type="button" class="link" onClick=${() => setList(l => l.filter(q => q !== p))}>Quitar</button>`}
      </div>
    </div>`)}
    ${opts.camera && ready && html`<${Button} icon="share" onClick=${() => deliver(files[0])}>Guardarla también en Fotos</${Button}>
      <p class="hint center">Las que tiras desde aquí no pasan solas a la app Fotos del iPhone.</p>`}
  </${FormSheet}>`;
}
