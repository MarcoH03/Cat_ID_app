// Home: Anakin's identity card, plus what's going on today.
import { html, useState, useRef } from '../vendor/preact-htm.js';
import { profile, hasProfile, put, photos, coverOf, weights, kg, dayAtHome, dosesDue, KINDS, LISTS, todos } from '../store.js';
import { age, short, relative, today, plural } from '../dates.js';
import { Button, Photo, Section, FormSheet, Text, DateField, Select, openSheet, toast } from '../ui.js';
import { Sketch, Icon, Paw, celebrate } from '../doodles.js';
import { PeekCat, PeekPaws, CatFace, COATS, BREEDS, coatOf, knownBreed } from '../cats.js';
import { PhotoButton } from './addphotos.js';
import { openViewer } from './viewer.js';
import { openNote } from './diary.js';
import { InstallTip } from './settings.js';

const SAYS = ['miau', '¿comida?', 'prrrr', 'mrrp', 'no.', '¡esa mano!', 'zzz… ¿eh?'];

export function HomeView() {
  const p = profile();
  const photoToday = coverOf(today());
  const next = dosesDue()[0];
  const pending = Object.keys(LISTS).map(k => [k, todos(k).filter(t => !t.done)]).filter(([, l]) => l.length);
  return html`<div class="page">
    <h1 class="sr">Carnet de ${p.name}</h1>
    <${InstallTip} />
    <${Carnet} p=${p} />
    ${!hasProfile() && html`<${Button} kind="main" icon="pencil" class="wide" onClick=${editProfile}>Rellenar su carnet</${Button}>`}

    <div class="quick">
      ${photoToday
        ? html`<${PhotoButton} seed=${21} date=${today()}>Más fotos</${PhotoButton}>`
        : html`<${PhotoButton} camera seed=${21} fill="var(--yellow)">Foto de hoy</${PhotoButton}>`}
      <${Button} icon="pencil" seed=${22} onClick=${() => openNote()}>Contar algo</${Button}>
    </div>

    ${next && html`<a class="plain" href="#/salud"><${Sketch} class="strip-card" seed=${31} fill=${next.due < today() ? 'var(--red)' : 'var(--mint)'}>
      <${Icon} name=${KINDS[next.kind].icon} size=${30} />
      <div><b>${next.name || KINDS[next.kind].label}</b><p>${next.due < today() ? `Le tocaba ${relative(next.due)}` : `Le toca ${relative(next.due)}`}, ${short(next.due)}</p></div>
      <${Icon} name="next" size=${18} /></${Sketch}></a>`}

    ${pending.length > 0 && html`<${Section} title="Pendiente">
      <${Sketch} class="lines" seed=${41} fill="var(--sheet)">
        ${pending.map(([k, l]) => html`<a class="line" href=${`#/pendientes/${k}`} key=${k}>
          <b>${LISTS[k].label}</b><span>${l.slice(0, 3).map(t => t.text).join(', ')}${l.length > 3 ? ` y ${plural(l.length - 3, 'cosa')} más` : ''}</span></a>`)}
      </${Sketch}></${Section}>`}
  </div>`;
}

const Datum = ({ k, v }) => html`<div class="datum"><dt>${k}</dt><dd>${v || '¿?'}</dd></div>`;

function Carnet({ p }) {
  const [back, setBack] = useState(false);
  const [boil, setBoil] = useState(0);
  const [say, setSay] = useState('');
  const photo = photos()[0];
  const weight = weights()[0];
  const day = dayAtHome();
  const coat = coatOf(p);
  const flip = () => { setBack(!back); setBoil(b => b + 1); };
  const poke = () => {
    const word = SAYS.filter(s => s !== say)[Math.floor(Math.random() * (SAYS.length - 1))];
    setSay(word);
    clearTimeout(poke.t);
    poke.t = setTimeout(() => setSay(''), 1500);
  };
  const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<');
  const mrz = `IDGATO<<${plain(p.name)}<<${plain(p.job)}`.padEnd(34, '<').slice(0, 34);
  const facts = [['Raza', p.breed], ['Color', p.color], ['Nació', short(p.birth, true)], ['Llegó a casa', short(p.arrival, true)], ['Esterilizado', p.neutered], ['Microchip', p.chip], ['Alergias', p.allergies], ['Veterinario', p.vet]];

  return html`<div class="carnet-wrap">
    <a class="round to-settings" href="#/ajustes" aria-label="Ajustes"><${Icon} name="gear" size=${22} w=${2.1} /></a>
    <button class="peeker" onClick=${poke} aria-label=${`Tocar a ${p.name}`}><${PeekCat} coat=${coat} happy=${!!say} /></button>
    <${PeekPaws} coat=${coat} />
    ${say && html`<span class="says" role="status">${say}</span>`}
    <div class=${`carnet${back ? ' flipped' : ''}`}>
      <${Sketch} class="face front" r=${24} amp=${1.7} seed=${7} stroke=${2.4} fill="var(--card)" boil=${boil} inert=${back}>
        <${Guilloche} />
        <header><${Paw} size=${20} /><h2>Carnet de identidad gatuna</h2></header>
        <div class="carnet-main">
          <${Sketch} as="button" class="mug" r=${10} seed=${13} fill="var(--sheet)" boil=${boil} aria-label=${photo ? 'Ver la foto' : 'Aún sin foto'}
            onClick=${() => (photo ? openViewer(photos().map(x => x.id)) : toast('Añade una foto y saldrá aquí'))}>
            ${photo ? html`<${Photo} key=${photo.id} id=${photo.id} size="full" alt=${`${p.name}, ${short(photo.date)}`} />` : html`<${CatFace} coat=${coat} />`}
          </${Sketch}>
          <div class="carnet-data">
            <div class="cat-name">${p.name}</div>
            <dl>
              <${Datum} k="Edad" v=${age(p.birth)} />
              <${Datum} k="Sexo" v=${p.sex} />
              <${Datum} k="Nació" v=${short(p.birth, true)} />
              <${Datum} k="Peso" v=${weight && kg(weight.kg)} />
              <${Datum} k="Oficio" v=${p.job || 'Gato'} />
              <${Datum} k="En casa" v=${day && `Día ${day}`} />
            </dl>
          </div>
        </div>
        <div class="mrz" aria-hidden="true">${mrz}</div>
        <button class="flip" onClick=${flip} aria-label="Ver el reverso"><${Icon} name="flip" size=${20} /></button>
      </${Sketch}>
      <${Sketch} class="face rear" r=${24} amp=${1.7} seed=${19} stroke=${2.4} fill="var(--card)" boil=${boil} inert=${!back}>
        <${Guilloche} />
        <dl class="facts">${facts.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v || '¿?'}</dd></div>`)}</dl>
        <div class="rear-foot">
          <button class="chip" onClick=${editProfile}><${Icon} name="pencil" size=${17} />Editar</button>
          ${p.vetPhone && html`<a class="chip" href=${`tel:${p.vetPhone.replace(/[^\d+]/g, '')}`}><${Icon} name="phone" size=${17} />Llamar al vete</a>`}
        </div>
        <button class="flip" onClick=${flip} aria-label="Ver el frente"><${Icon} name="flip" size=${20} /></button>
      </${Sketch}>
    </div>
  </div>`;
}

/** The fine wavy lines of official documents. */
const WAVES = Array.from({ length: 13 }, (_, i) => `M-10 ${i * 22 - 6}c40-26 80 26 120 0s80 26 120 0 80 26 120 0 80 26 120 0`).join('');
const Guilloche = () => html`<svg class="guilloche" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d=${WAVES} /></svg>`;

export const editProfile = () => openSheet(({ close }) => html`<${ProfileForm} close=${close} />`);

const OTHER = 'otra';
function ProfileForm({ close }) {
  const [p, set] = useState(profile());
  const [other, setOther] = useState(!!p.breed && !knownBreed(p.breed));
  const first = useRef(coatOf(p)).current; // his current drawing goes first, and stays put while choosing
  const coats = Object.entries(COATS).sort((a, b) => (b[1] === first) - (a[1] === first));
  const on = k => v => set({ ...p, [k]: v });
  const save = () => {
    const { updatedAt, createdAt, ...rest } = p;
    for (const k of Object.keys(rest)) if (typeof rest[k] === 'string') rest[k] = rest[k].trim();
    put({ ...rest, name: rest.name || 'Anakin' });
    close();
    celebrate();
    toast('Carnet expedido 🐾');
  };
  return html`<${FormSheet} title="Su carnet" close=${close} onSave=${save}>
    <${Text} label="Nombre" value=${p.name} onChange=${on('name')} />
    <${DateField} label="Llegó a casa" hint="Desde este día cuenta el álbum." value=${p.arrival} max=${today()} onChange=${on('arrival')} />
    <${DateField} label="Nació" hint="Si no lo sabes exacto, pon una fecha aproximada." value=${p.birth} max=${today()} onChange=${on('birth')} />
    <${Select} label="Sexo" value=${p.sex} onChange=${on('sex')} options=${[['Macho', 'Macho'], ['Hembra', 'Hembra']]} />
    <${Text} label="Oficio" value=${p.job} placeholder="Jefe de la casa" onChange=${on('job')} />
    <${Select} label="Raza" value=${other ? OTHER : knownBreed(p.breed)} options=${[['', 'Sin apuntar'], ...Object.keys(BREEDS).map(b => [b, b]), [OTHER, 'Otra…']]}
      onChange=${v => { setOther(v === OTHER); set({ ...p, breed: v === OTHER ? '' : v, coat: '' }); }} />
    ${other && html`<${Text} label="¿Cuál?" value=${p.breed} onChange=${on('breed')} />`}
    <div class="field"><span id="coat-label">Su dibujo</span>
      <div class="coats" role="group" aria-labelledby="coat-label">${coats.map(([k, c]) => html`<button type="button" key=${k} aria-label=${c.label} aria-pressed=${c === coatOf(p)} onClick=${() => set({ ...p, coat: k })}><${CatFace} coat=${c} /></button>`)}</div>
      <small>${coatOf(p).label}. Cambia solo al elegir la raza, pero si no se le parece puedes escoger otro.</small></div>
    <${Text} label="Color" value=${p.color} placeholder="Negro con calcetines blancos…" onChange=${on('color')} />
    <${Select} label="Esterilizado" value=${p.neutered} onChange=${on('neutered')} options=${[['', 'Sin apuntar'], ['Sí', 'Sí'], ['Todavía no', 'Todavía no']]} />
    <${Text} label="Microchip" value=${p.chip} inputmode="numeric" onChange=${on('chip')} />
    <${Text} label="Alergias" value=${p.allergies} placeholder="Ninguna conocida" onChange=${on('allergies')} />
    <${Text} label="Veterinario" value=${p.vet} onChange=${on('vet')} />
    <${Text} label="Teléfono del veterinario" type="tel" value=${p.vetPhone} onChange=${on('vetPhone')} />
  </${FormSheet}>`;
}
