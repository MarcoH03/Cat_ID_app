// Health: what's coming (vaccines, deworming, vet), what's been done, and his weight.
import { html, useState } from '../vendor/preact-htm.js';
import { dosesDue, dosesDone, completeDose, nextDate, put, remove, byId, weights, kg, profile, KINDS, REPEATS } from '../store.js';
import { today, short, relative, isDate } from '../dates.js';
import { Page, Round, Section, Button, Empty, FormSheet, Text, DateField, Select, Chips, Tabs, Field, openSheet, confirm, toast } from '../ui.js';
import { Sketch, Icon, celebrate } from '../doodles.js';
import { toCalendar } from '../reminders.js';

const NAMES = {
  vaccine: ['Trivalente felina', 'Rabia', 'Leucemia felina'],
  deworm: ['Interna', 'Externa (pipeta)'],
  vet: ['Revisión', 'Esterilización', 'Limpieza dental'],
};
const nameOf = d => d.name || KINDS[d.kind].label;

export function HealthView() {
  const due = dosesDue(), done = dosesDone(), w = weights();
  const [next, ...later] = due;
  return html`<${Page} title="Salud" tone="mint" actions=${html`<${Round} icon="plus" label="Apuntar vacuna o cita" onClick=${() => openDose()} />`}>
    ${next && html`<${Next} d=${next} />`}
    ${later.length > 0 && html`<${Section} title="Después" action=${html`<button class="link" onClick=${() => toCalendar(due)}>Todo al calendario</button>`}>
      <${Sketch} class="lines" seed=${61} fill="var(--sheet)">${later.map(d => html`<${Row} key=${d.id} d=${d} />`)}</${Sketch}></${Section}>`}
    ${!due.length && !done.length && html`<${Empty} title="Su cartilla está en blanco" text="Apunta las vacunas que ya tiene y las que le quedan. Las fechas exactas te las da su veterinario.">
      <${Button} kind="main" icon="syringe" onClick=${() => openDose()}>Apuntar la primera</${Button}></${Empty}>`}
    ${!due.length && done.length > 0 && html`<p class="note">No tiene nada pendiente. ¿Sabes cuándo le toca la próxima? <button class="link" onClick=${() => openDose()}>Apuntarla</button></p>`}
    ${done.length > 0 && html`<${Section} title="Ya puestas"><${Sketch} class="lines" seed=${62} fill="var(--sheet)">${done.map(d => html`<${Row} key=${d.id} d=${d} />`)}</${Sketch}></${Section}>`}
    <${Section} title="Peso" action=${html`<button class="link" onClick=${() => openWeight()}>Pesarlo</button>`}>
      ${w.length ? html`<${Sketch} class="lines" seed=${63} fill="var(--sheet)">${w.map((x, i) => {
        const diff = w[i + 1] ? Math.round((x.kg - w[i + 1].kg) * 100) / 100 : 0;
        return html`<button class="line" key=${x.id} onClick=${() => openWeight(x)}><${Icon} name="scale" size=${22} /><b class="grow">${kg(x.kg)}</b>
          ${diff !== 0 && html`<small>${diff > 0 ? '+' : '−'}${kg(Math.abs(diff))}</small>`}<span>${short(x.date)}</span></button>`;
      })}</${Sketch}>` : html`<p class="note">El último peso sale en su carnet. Súbete a la báscula con él en brazos y resta el tuyo.</p>`}
    </${Section}>
  </${Page}>`;
}

function Next({ d }) {
  const late = d.due < today();
  return html`<${Sketch} class="next" r=${24} seed=${60} stroke=${2.4} fill=${late ? 'var(--red)' : 'var(--mint)'}>
    <button class="next-main" onClick=${() => openDose(d)}>
      <${Icon} name=${KINDS[d.kind].icon} size=${44} w=${1.5} />
      <span><small>${late ? 'Se le pasó' : 'Le toca'}</small><b>${nameOf(d)}</b><span class="when">${relative(d.due)}</span><small>${short(d.due, true)}${d.time ? `, ${d.time}` : ''}${d.clinic ? `, ${d.clinic}` : ''}</small></span>
    </button>
    <div class="next-tools">
      <${Button} icon="check" seed=${64} onClick=${() => openDone(d)}>${KINDS[d.kind].doneText}</${Button}>
      ${late ? html`<${Button} icon="calendar" seed=${65} onClick=${() => openDose(d)}>Cambiar fecha</${Button}>`
        : html`<${Button} icon="calendar" seed=${65} onClick=${() => toCalendar([d])}>Avísame</${Button}>`}
    </div>
  </${Sketch}>`;
}

const Row = ({ d }) => html`<button class="line" onClick=${() => openDose(d)}>
  <${Icon} name=${KINDS[d.kind].icon} size=${22} /><span class="grow"><b>${nameOf(d)}</b>${(d.clinic || d.notes) && html`<small>${[d.clinic, d.notes].filter(Boolean).join(', ')}</small>`}</span>
  <span class=${!d.done && d.due < today() ? 'late' : ''}>${short(d.done || d.due)}</span></button>`;

export const openDose = d => openSheet(({ close }) => html`<${DoseForm} dose=${d} close=${close} />`);
const openDone = d => openSheet(({ close }) => html`<${DoneForm} d=${d} close=${close} />`);

function announce(next) {
  celebrate();
  toast(next ? `¡Valiente! La próxima, el ${short(next.due, true)}` : '¡Qué valiente! 🐾', next && { action: 'Avísame', onAction: () => toCalendar([next]) });
}

function RepeatField({ value, onChange, from }) {
  const next = nextDate(from, value);
  return html`<${Select} label="¿Cuándo le toca otra vez?" options=${REPEATS} value=${value} onChange=${onChange} hint=${next ? `Apuntaré la próxima para el ${short(next, true)}.` : null} />`;
}

function DoneForm({ d, close }) {
  const [done, setDone] = useState(today());
  const [repeat, setRepeat] = useState(d.repeat || '');
  return html`<${FormSheet} title=${nameOf(d)} close=${close} canSave=${isDate(done) && done <= today()} onSave=${() => { close(); announce(completeDose(d, done, repeat)); }}>
    <${DateField} label=${d.kind === 'vet' ? '¿Qué día fueron?' : '¿Qué día fue?'} value=${done} max=${today()} onChange=${setDone} />
    <${RepeatField} value=${repeat} onChange=${setRepeat} from=${done} />
  </${FormSheet}>`;
}

function DoseForm({ dose, close }) {
  const [d, set] = useState({ kind: 'vaccine', name: '', time: '', repeat: '', clinic: profile().vet, notes: '', ...dose });
  const [given, setGiven] = useState(!!dose?.done);
  const [date, setDate] = useState(dose ? dose.done || dose.due : today());
  const on = k => v => set({ ...d, [k]: v });
  const ok = isDate(date) && (!given || date <= today()) && (d.name.trim() || d.kind === 'vet');
  const save = () => {
    const data = { ...d, type: 'dose', name: d.name.trim(), clinic: d.clinic.trim(), notes: d.notes.trim() };
    close();
    if (!given) { put({ ...data, due: date, done: '' }); toast(`Apuntado para el ${short(date, true)}`); }
    else if (dose?.done) put({ ...data, done: date }); // only correcting details
    else announce(completeDose(data, date, d.repeat));
  };
  const del = async () => { if (await confirm({ title: `¿Borrar «${nameOf(dose)}»?` })) { remove(dose.id); close(); } };
  return html`<${FormSheet} title=${dose ? nameOf(dose) : 'Apuntar'} close=${close} onSave=${save} canSave=${!!ok}>
    <${Chips} label="Tipo" value=${d.kind} onChange=${on('kind')} options=${Object.entries(KINDS).map(([k, v]) => [k, v.label, v.icon])} />
    <${Text} label=${d.kind === 'vet' ? 'Motivo' : 'Nombre'} value=${d.name} onChange=${on('name')} placeholder=${NAMES[d.kind][0]} />
    <${Chips} label="Sugerencias" value=${d.name} onChange=${on('name')} options=${NAMES[d.kind].map(n => [n, n])} />
    <${Tabs} label="Estado" value=${given ? 'done' : 'due'} onChange=${v => setGiven(v === 'done')} options=${[['due', 'Le toca'], ['done', d.kind === 'vet' ? 'Ya fuimos' : 'Ya se la puso']]} />
    <${DateField} label=${given ? '¿Qué día fue?' : '¿Qué día le toca?'} value=${date} max=${given ? today() : undefined} onChange=${setDate} />
    ${!given && html`<${Field} label="Hora (si hay cita)"><input type="time" value=${d.time} onInput=${e => on('time')(e.target.value)} /></${Field}>`}
    ${!(given && dose?.done) && html`<${RepeatField} value=${d.repeat} onChange=${on('repeat')} from=${given ? date : ''} />`}
    <${Text} label="Clínica" value=${d.clinic} onChange=${on('clinic')} />
    <${Text} label="Notas" area value=${d.notes} placeholder="Lote, cómo se portó…" onChange=${on('notes')} />
    ${dose && html`<${Button} kind="danger" icon="trash" onClick=${del}>Borrar</${Button}>`}
  </${FormSheet}>`;
}

const openWeight = w => openSheet(({ close }) => html`<${WeightForm} w=${w} close=${close} />`);
function WeightForm({ w, close }) {
  const [value, setValue] = useState(w ? String(w.kg).replace('.', ',') : '');
  const [date, setDate] = useState(w?.date || today());
  const n = Math.round(parseFloat(value.replace(',', '.')) * 100) / 100;
  const ok = n > 0 && n < 30 && isDate(date) && date <= today();
  const del = async () => { if (await confirm({ title: '¿Borrar este peso?' })) { remove(w.id); close(); } };
  return html`<${FormSheet} title="Peso" close=${close} canSave=${ok} onSave=${() => { put({ ...(w && byId(w.id)), type: 'weight', kg: n, date }); close(); }}>
    <${Text} label="Kilos" value=${value} inputmode="decimal" placeholder="2,4" onChange=${setValue} hint=${n >= 30 ? 'Eso es un perro grande. Revisa la coma.' : null} />
    <${DateField} label="Día" value=${date} max=${today()} onChange=${setDate} />
    ${w && html`<${Button} kind="danger" icon="trash" onClick=${del}>Borrar</${Button}>`}
  </${FormSheet}>`;
}
