// Album: a calendar with a photo per day since he came home, or every photo in a grid.
import { html, useState } from '../vendor/preact-htm.js';
import { photos, photosByDay, coverOf, profile, settings, setSetting, streak, dayAtHome } from '../store.js';
import { today, iso, monthName, plural, diffDays, toDate } from '../dates.js';
import { Page, Photo, Tabs, Empty, Button } from '../ui.js';
import { Icon, Ring } from '../doodles.js';
import { PhotoButton, openAddTo } from './addphotos.js';
import { openViewer } from './viewer.js';
import { editProfile } from './home.js';

export function PhotosView() {
  const list = photos();
  const [fav, setFav] = useState(false);
  const { arrival } = profile();
  const mode = settings.calendarView;
  const days = [...photosByDay().keys()].filter(d => !arrival || d >= arrival).length;
  const total = arrival ? diffDays(arrival, today()) + 1 : null;
  const run = streak();
  const shown = fav ? list.filter(p => p.fav) : list;
  const sub = !list.length ? null : `${total ? `${days} de ${plural(total, 'día')} con foto` : plural(list.length, 'foto')}${run > 1 ? `, y llevas ${run} seguidos` : ''}`;
  const play = () => openViewer(list.map(p => p.id).reverse(), 0, { play: true });
  return html`<${Page} title="Álbum" tone="sky" sub=${sub}
      actions=${list.length > 1 && html`<button class="round" onClick=${play} aria-label="Verlo crecer"><${Icon} name="play" size=${20} w=${2.2} /></button>`}>
    <div class="quick">
      <${PhotoButton} camera seed=${51} fill="var(--sky)">Tirar foto</${PhotoButton}>
      <${PhotoButton} seed=${52}>De la galería</${PhotoButton}>
    </div>
    <${Tabs} label="Ver el álbum como" value=${mode} onChange=${v => setSetting('calendarView', v)} options=${[['calendar', 'Día a día'], ['grid', 'Todas', list.length]]} />
    ${mode === 'calendar' ? html`<${Calendar} arrival=${arrival} first=${list.at(-1)?.date} />` : html`
      ${list.some(p => p.fav) && html`<div class="chips"><button class="chip" aria-pressed=${fav} onClick=${() => setFav(!fav)}><${Icon} name="heart" size=${17} />Solo favoritas</button></div>`}
      ${shown.length ? html`<${Grid} list=${shown} />` : html`<${Empty} title="El álbum está vacío" text="Puedes traer de golpe todas las que ya tienes en la galería: cada una irá a su día." />`}`}
  </${Page}>`;
}

function Grid({ list }) {
  const ids = list.map(p => p.id);
  const months = [];
  list.forEach((p, i) => {
    const m = p.date.slice(0, 7);
    if (months.at(-1)?.m !== m) months.push({ m, l: [] });
    months.at(-1).l.push([p, i]);
  });
  return months.map(({ m, l }) => html`<section key=${m}><div class="section-head"><h2>${monthName(m)}</h2></div>
    <div class="polaroids">${l.map(([p, i]) => html`<button class="polaroid" key=${p.id} onClick=${() => openViewer(ids, i)} aria-label=${`Foto del ${p.date}`}>
      <${Photo} id=${p.id} /><span>${toDate(p.date).getDate()}${p.fav && html`<${Icon} name="heart" size=${13} fill="var(--pink)" />`}</span></button>`)}</div></section>`);
}

function Calendar({ arrival, first }) {
  const now = today();
  const from = [arrival, first].filter(Boolean).sort()[0] || now;
  const months = [];
  for (let d = new Date(toDate(from).getFullYear(), toDate(from).getMonth(), 1, 12); iso(d) <= now; d.setMonth(d.getMonth() + 1)) months.unshift(iso(d).slice(0, 7));
  const open = p => { const ids = photos().map(x => x.id); openViewer(ids, ids.indexOf(p.id)); };
  return html`
    ${!arrival && html`<p class="note">Para ver todos sus días, falta saber cuándo llegó a casa. <button class="link" onClick=${editProfile}>Ponerlo</button></p>`}
    ${months.map(m => {
      const [y, mo] = m.split('-').map(Number);
      const lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
      const count = new Date(y, mo, 0).getDate();
      return html`<section key=${m}><div class="section-head"><h2>${monthName(m)}</h2></div>
        <div class="cal">
          ${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(w => html`<span class="cal-w" aria-hidden="true">${w}</span>`)}
          ${Array.from({ length: lead }, () => html`<span></span>`)}
          ${Array.from({ length: count }, (_, i) => {
            const date = `${m}-${String(i + 1).padStart(2, '0')}`;
            const cover = coverOf(date);
            const n = photosByDay().get(date)?.length;
            const cls = `cal-d${date === now ? ' now' : ''}${date === arrival ? ' home' : ''}`;
            if (cover) return html`<button key=${date} class=${`${cls} has`} onClick=${() => open(cover)} aria-label=${`${i + 1}, ${plural(n, 'foto')}`}><${Photo} key=${cover.id} id=${cover.id} /><b>${i + 1}</b>${n > 1 && html`<i>${n}</i>`}${date === now && html`<${Ring} />`}</button>`;
            if (date > now || (arrival && date < arrival)) return html`<span key=${date} class=${`${cls} off`}>${i + 1}</span>`;
            return html`<button key=${date} class=${cls} onClick=${() => openAddTo(date)} aria-label=${`${i + 1}, sin foto. Añadir`}>${i + 1}${date === now && html`<${Ring} />`}</button>`;
          })}
        </div></section>`;
    })}
    ${arrival && html`<p class="hint center">Todo empezó el ${monthName(arrival.slice(0, 7)).replace(/^/, `${Number(arrival.slice(8))} de `).replace(/ (\d{4})$/, ' de $1')}. Hoy es el día ${dayAtHome()}.</p>`}`;
}
