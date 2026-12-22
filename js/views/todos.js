// To-dos: things to buy, tricks to teach (with three paws of progress) and errands.
import { html, useState } from '../vendor/preact-htm.js';
import { todos, put, remove, LISTS, LEVELS } from '../store.js';
import { Page, Tabs, Empty, Button, FormSheet, Text, Select, openSheet, confirm, toast } from '../ui.js';
import { Sketch, Icon, Paw, celebrate } from '../doodles.js';

const isUrl = s => /^https?:\/\/\S+$/i.test((s || '').trim());

export function TodosView({ list: wanted }) {
  const list = LISTS[wanted] ? wanted : 'buy';
  const all = todos(list);
  const open = all.filter(t => !t.done), done = all.filter(t => t.done);
  const [text, setText] = useState('');
  const add = e => {
    e.preventDefault();
    if (!text.trim()) return;
    put({ type: 'todo', list, text: text.trim(), detail: '', done: 0, level: 0 });
    setText('');
  };
  return html`<${Page} title="Pendientes" tone="yellow">
    <${Tabs} label="Lista" value=${list} onChange=${v => location.replace(`#/pendientes/${v}`)} options=${Object.entries(LISTS).map(([k, l]) => [k, l.label, todos(k).filter(t => !t.done).length])} />
    <form class="add" onSubmit=${add}>
      <${Sketch} class="add-box" seed=${81} fill="var(--sheet)" twice=${false}><input value=${text} onInput=${e => setText(e.target.value)} placeholder=${LISTS[list].placeholder} aria-label=${`Añadir a ${LISTS[list].label}`} enterkeyhint="done" autocomplete="off" /></${Sketch}>
      <button class="round go" disabled=${!text.trim()} aria-label="Añadir"><${Icon} name="plus" size=${22} w=${2.6} /></button>
    </form>
    ${open.length > 0 && html`<${Sketch} class="lines" seed=${82} fill="var(--sheet)">${open.map(t => html`<${Row} key=${t.id} t=${t} />`)}</${Sketch}>`}
    ${!open.length && html`<${Empty} title=${LISTS[list].empty} />`}
    ${done.length > 0 && html`<section><div class="section-head"><h2>${list === 'teach' ? 'Ya se lo sabe' : list === 'buy' ? 'Comprado' : 'Hecho'}</h2></div>
      <${Sketch} class="lines" seed=${83} fill="var(--sheet)">${done.map(t => html`<${Row} key=${t.id} t=${t} />`)}</${Sketch}></section>`}
  </${Page}>`;
}

function Row({ t }) {
  const toggle = e => { put({ id: t.id, done: t.done ? 0 : Date.now() }); if (!t.done) celebrate(e.currentTarget); };
  const level = (n, el) => {
    // Tapping the last paw that's filled takes it away.
    const next = t.level === n ? n - 1 : n;
    put({ id: t.id, level: next, done: next === 3 ? Date.now() : 0 });
    if (next === 3) { celebrate(el); toast(`¡${t.text}: se lo sabe!`); }
  };
  return html`<div class=${`line todo${t.done ? ' done' : ''}`}>
    ${t.list !== 'teach' && html`<button class="tick" role="checkbox" aria-checked=${!!t.done} aria-label=${t.text} onClick=${toggle}><svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><path d="M5 5.500c6-.8 12-.7 18-.2.700 5.800.6 11.700.2 17.500-6 .6-12 .5-18 .1-.7-5.800-.6-11.600-.2-17.400Z" />${t.done ? html`<path class="tick-mark" d="M8 14.500c2 1.500 3.500 3.500 5 5.500C16 14 20 8.500 26 3.500" />` : ''}</svg></button>`}
    <button class="grow todo-text" onClick=${() => openTodo(t)}><span class="strike">${t.text}</span>${t.detail && !isUrl(t.detail) && html`<small>${t.detail}</small>`}</button>
    ${isUrl(t.detail) && html`<a class="link" href=${t.detail.trim()} target="_blank" rel="noopener">Ver</a>`}
    ${t.list === 'teach' && html`<div class="paws" role="group" aria-label=${`Progreso: ${LEVELS[t.level || 0]}`}>${[1, 2, 3].map(n => html`<button key=${n} class=${n <= (t.level || 0) ? 'on' : ''} aria-label=${LEVELS[n]} onClick=${e => level(n, e.currentTarget)}><${Paw} size=${26} solid=${n <= (t.level || 0)} /></button>`)}</div>`}
  </div>`;
}

const openTodo = t => openSheet(({ close }) => html`<${TodoForm} t=${t} close=${close} />`);
function TodoForm({ t, close }) {
  const [v, set] = useState({ text: t.text, detail: t.detail || '', list: t.list });
  const save = () => {
    const moved = v.list !== t.list;
    put({ id: t.id, text: v.text.trim(), detail: v.detail.trim(), list: v.list, ...(moved ? { done: 0, level: 0 } : {}) });
    close();
  };
  const del = async () => { if (await confirm({ title: `¿Borrar «${t.text}»?` })) { remove(t.id); close(); } };
  return html`<${FormSheet} title="Editar" close=${close} canSave=${!!v.text.trim()} onSave=${save}>
    <${Text} label="Qué" value=${v.text} onChange=${x => set({ ...v, text: x })} />
    <${Text} label="Notas o enlace" area value=${v.detail} placeholder=${v.list === 'buy' ? 'Precio, talla, enlace de la tienda…' : ''} onChange=${x => set({ ...v, detail: x })} />
    <${Select} label="Lista" value=${v.list} options=${Object.entries(LISTS).map(([k, l]) => [k, l.label])} onChange=${x => set({ ...v, list: x })} />
    <${Button} kind="danger" icon="trash" onClick=${del}>Borrar</${Button}>
  </${FormSheet}>`;
}
