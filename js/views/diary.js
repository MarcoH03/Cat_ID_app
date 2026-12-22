// Diary: anything worth remembering. Milestones the app already knows about show up on their own.
import { html, useState } from '../vendor/preact-htm.js';
import { notes, put, remove, profile, dosesDone, coverOf, dayAtHome, MOODS, KINDS } from '../store.js';
import { today, short, isDate, monthName, age } from '../dates.js';
import { Page, Round, Empty, Button, FormSheet, Text, DateField, Chips, Photo, openSheet, confirm, toast } from '../ui.js';
import { Sketch, Icon } from '../doodles.js';

function timeline() {
  const p = profile();
  const auto = [];
  if (p.birth) auto.push({ id: 'birth', date: p.birth, icon: 'star', title: `Nace ${p.name}` });
  if (p.arrival) auto.push({ id: 'home', date: p.arrival, icon: 'heart', title: 'Llega a casa' });
  for (const d of dosesDone()) auto.push({ id: d.id, date: d.done, icon: KINDS[d.kind].icon, title: d.name || KINDS[d.kind].label });
  const mine = notes().map(n => ({ ...n, icon: MOODS[n.mood]?.icon || 'pencil', note: n }));
  return [...mine, ...auto].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
}

export function DiaryView() {
  const [mood, setMood] = useState('');
  const all = timeline();
  const used = Object.entries(MOODS).filter(([k]) => notes().some(n => n.mood === k));
  const filter = used.some(([k]) => k === mood) ? mood : '';
  const list = filter ? all.filter(e => e.note?.mood === filter) : all;
  let month = '';
  return html`<${Page} title="Diario" tone="orange" actions=${html`<${Round} icon="plus" label="Contar algo" onClick=${() => openNote()} />`}>
    ${used.length > 1 && html`<div class="scroll"><${Chips} label="Filtrar" value=${filter} onChange=${v => setMood(v === filter ? '' : v)} options=${used.map(([k, m]) => [k, m.label, m.icon])} /></div>`}
    ${!notes().length && html`<${Empty} title="¿Qué ha hecho hoy?" text="La primera vez que ronroneó, el jarrón que tiró, lo que come y lo que ignora."><${Button} kind="main" icon="pencil" onClick=${() => openNote()}>Contar algo</${Button}></${Empty}>`}
    <ol class="timeline">${list.map((e, i) => {
      const m = e.date.slice(0, 7);
      const head = m !== month && (month = m);
      const pic = e.note && coverOf(e.date);
      const day = dayAtHome(e.date);
      return html`${head && html`<li class="month" key=${m}><h2>${monthName(m)}</h2></li>`}
        <li key=${e.id} class=${e.note ? 'entry' : 'entry auto'}>
          <span class="dot"><${Icon} name=${e.icon} size=${20} /></span>
          ${e.note ? html`<${Sketch} as="button" class="entry-card" seed=${i % 9 + 70} fill="var(--sheet)" onClick=${() => openNote(e.note)}>
            <div><small>${short(e.date)}${day ? `, día ${day}` : ''}</small>${e.title && html`<b>${e.title}</b>`}${e.text && html`<p>${e.text}</p>`}</div>
            ${pic && html`<${Photo} key=${pic.id} id=${pic.id} />`}</${Sketch}>`
            : html`<div class="auto-text"><b>${e.title}</b> <small>${short(e.date)}${e.id !== 'birth' && age(profile().birth, e.date) ? `, con ${age(profile().birth, e.date)}` : ''}</small></div>`}
        </li>`;
    })}</ol>
  </${Page}>`;
}

export const openNote = n => openSheet(({ close }) => html`<${NoteForm} note=${n} close=${close} />`);

function NoteForm({ note, close }) {
  const [n, set] = useState({ date: today(), mood: 'love', title: '', text: '', ...note });
  const on = k => v => set({ ...n, [k]: v });
  const ok = isDate(n.date) && n.date <= today() && (n.title.trim() || n.text.trim());
  const del = async () => { if (await confirm({ title: '¿Borrar esta historia?' })) { remove(note.id); close(); } };
  return html`<${FormSheet} title=${note ? 'Editar' : 'Contar algo'} close=${close} canSave=${!!ok}
      onSave=${() => { put({ ...n, type: 'note', title: n.title.trim(), text: n.text.trim() }); close(); if (!note) toast('Guardado en su diario'); }}>
    <${Chips} label="Tipo" value=${n.mood} onChange=${on('mood')} options=${Object.entries(MOODS).map(([k, m]) => [k, m.label, m.icon])} />
    <${Text} label="Título" value=${n.title} placeholder="Descubrió el espejo" onChange=${on('title')} />
    <${Text} label="¿Qué pasó?" area rows="5" value=${n.text} onChange=${on('text')} />
    <${DateField} label="Día" value=${n.date} max=${today()} onChange=${on('date')} />
    ${note && html`<${Button} kind="danger" icon="trash" onClick=${del}>Borrar</${Button}>`}
  </${FormSheet}>`;
}
