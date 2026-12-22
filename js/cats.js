// The drawn cat. Its colours are its own: they come from the breed (or the coat picked by hand) and
// never change with light or dark mode. A cream edge, like a sticker's, keeps it clear of any background.
import { html } from './vendor/preact-htm.js';

/**
 * Coats: fur, ear (inside), eye (and eye2 when they differ), and any of these markings:
 * stripes, spots, points (dark ears and mask), belly (light muzzle), blaze (white up the forehead),
 * patches (two colours), wrinkles. `paw` when the paws aren't the colour of the fur.
 */
export const COATS = {
  white: { label: 'Blanco', fur: '#fbf7f0', ear: '#f3b9c4', eye: '#8fc1dc', stripes: '#ddd5cc' },
  black: { label: 'Negro', fur: '#4b4756', ear: '#8d7480', eye: '#e8b64c' },
  tuxedo: { label: 'Blanco y negro', fur: '#4b4756', ear: '#a98490', eye: '#b9c65c', belly: '#fbf7f0', blaze: true, paw: '#fbf7f0' },
  gray: { label: 'Gris', fur: '#98a2b3', ear: '#cfa9b3', eye: '#a9c46a' },
  copper: { label: 'Gris de ojos cobre', fur: '#8f99aa', ear: '#cba5b0', eye: '#e0953f' },
  brown: { label: 'Atigrado marrón', fur: '#c4a582', ear: '#e3aea6', eye: '#b8c25e', stripes: '#7b5d46', belly: '#f4e8d8' },
  silver: { label: 'Atigrado gris', fur: '#c3c5cb', ear: '#e2b3ba', eye: '#a8c76a', stripes: '#6f727f', belly: '#f7f5f3' },
  orange: { label: 'Naranja', fur: '#f0b070', ear: '#f2b3a8', eye: '#c9b84e', stripes: '#cf7c3b', belly: '#fff0dc' },
  cream: { label: 'Crema', fur: '#f3dcbb', ear: '#f1b9b3', eye: '#dd9a45', stripes: '#e2bf92' },
  calico: { label: 'Tricolor', fur: '#fbf7f0', ear: '#f0b6bd', eye: '#b5c362', patches: ['#e9a05c', '#57505e'] },
  points: { label: 'Siamés', fur: '#f1e4d0', ear: '#8a6a60', eye: '#6fb3de', points: '#6b5149', paw: '#6b5149' },
  mitted: { label: 'Crema con antifaz', fur: '#f4ebdf', ear: '#b39892', eye: '#6fb3de', points: '#a18a80', paw: '#fdfaf5', blaze: true, belly: '#fdfaf5' },
  spotted: { label: 'Moteado', fur: '#dfb277', ear: '#e6aa9b', eye: '#9cc468', spots: '#7a5233', belly: '#f8e7cc' },
  ruddy: { label: 'Rojizo', fur: '#cf9464', ear: '#e6ab97', eye: '#bcc25a', belly: '#f0d3b2' },
  sable: { label: 'Chocolate', fur: '#86614f', ear: '#bd8c80', eye: '#e2bd4f' },
  bald: { label: 'Sin pelo', fur: '#efc6b8', ear: '#e59d97', eye: '#86c4bd', wrinkles: '#cf9a8c' },
};

/** Breed → the coat it's best known for. */
export const BREEDS = {
  'Común europeo': 'brown', Mestizo: 'silver', Abisinio: 'ruddy', 'Angora turco': 'white', 'Azul ruso': 'gray', 'Bengalí': 'spotted',
  Birmano: 'mitted', Bombay: 'black', 'Bosque de Noruega': 'brown', 'British Shorthair': 'copper', 'Burmés': 'sable', Chartreux: 'copper',
  'Exótico': 'cream', Himalayo: 'points', 'Maine Coon': 'brown', Munchkin: 'orange', Persa: 'cream', Ragdoll: 'mitted', Savannah: 'spotted',
  'Scottish Fold': 'silver', 'Siamés': 'points', Siberiano: 'silver', Sphynx: 'bald',
};
const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** The listed breed for what's written, whatever its accents or capitals; '' if it isn't one of them. */
export const knownBreed = text => Object.keys(BREEDS).find(b => plain(b) === plain(text)) || '';
export const coatOf = p => COATS[p.coat] || COATS[BREEDS[knownBreed(p.breed)]] || COATS.white;

const INK = '#35304f', EDGE = '#fffaf0';
const PEN = { fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

const HEAD = 'M65 93C34 93 13 80 13 56 13 45 16 35 22 29 19 20 18 12 19 4c9 3 18 8 25 15 14-4 29-4 42 0 7-7 15-12 25-15 1 8 0 16-3 25 6 6 9 16 9 27 0 24-21 37-52 37Z';
const WHISKERS = 'M28 55 7 51M28 61 8 66M102 55l21-4M102 61l20 5';

let ids = 0;
/** Head in a 130 × 96 box. `eyes`: open, happy or asleep. */
function Head({ coat: c, eyes = 'open' }) {
  const id = `head${++ids}`;
  const eye = (x, color) => html`<ellipse cx=${x} cy="45" rx="8.5" ry="9.5" fill=${color} />`;
  return html`
    <g stroke=${EDGE} stroke-linejoin="round" stroke-linecap="round"><path d=${HEAD} fill=${EDGE} stroke-width="9" /><path d=${WHISKERS} stroke-width="6.5" fill="none" /></g>
    <clipPath id=${id}><path d=${HEAD} /></clipPath>
    <path d=${HEAD} fill=${c.fur} />
    <g clip-path=${`url(#${id})`} stroke-linecap="round" fill="none">
      ${c.patches && html`<path fill=${c.patches[0]} d="M8 0h42c8 12 10 26 4 38-8 12-28 16-46 12Z" /><path fill=${c.patches[1]} d="M124 0H86c-8 8-10 18-4 26 8 10 24 14 42 10Z" />`}
      ${c.points && html`<path fill=${c.points} d="M8 0h40L20 36ZM122 0H82l28 36Z" /><path fill=${c.points} opacity=".85" d="M65 32c14 0 25 10 25 25S79 80 65 80 40 72 40 57s11-25 25-25Z" />`}
      ${c.belly && html`<path fill=${c.belly} d="M65 46c6 0 9 4 15 7 12 5 13 20 6 30-8 12-34 12-42 0-7-10-6-25 6-30 6-3 9-7 15-7Z" />`}
      ${c.blaze && html`<path fill=${c.belly} d="M65 14c4 10 5 24 11 42H54c6-18 7-32 11-42Z" />`}
      ${c.stripes && html`<g stroke=${c.stripes} stroke-width="4.5"><path d="M55 17l2 11M65 15v14M75 17l-2 11M12 44l12 3M13 74l13-4M118 44l-12 3M117 74l-13-4" /></g>`}
      ${c.spots && html`<g fill=${c.spots}><ellipse cx="56" cy="24" rx="3.5" ry="5" /><ellipse cx="66" cy="20" rx="3" ry="4.5" /><ellipse cx="76" cy="25" rx="3.5" ry="5" /><ellipse cx="66" cy="31" rx="2.5" ry="3" /><ellipse cx="21" cy="42" rx="4" ry="3" /><ellipse cx="24" cy="73" rx="4.5" ry="3" /><ellipse cx="33" cy="82" rx="4" ry="3" /><ellipse cx="109" cy="42" rx="4" ry="3" /><ellipse cx="106" cy="73" rx="4.5" ry="3" /><ellipse cx="97" cy="82" rx="4" ry="3" /></g>`}
      ${c.wrinkles && html`<path stroke=${c.wrinkles} stroke-width="2.2" d="M50 24c9-4 21-4 30 0M53 31c7-3 17-3 24 0M22 68c4 1 7 4 8 8M108 68c-4 1-7 4-8 8" />`}
    </g>
    <path fill=${c.ear} d="M25 12c5 2 9 5 13 9l-11 8c-2-5-3-11-2-17ZM105 12c-5 2-9 5-13 9l11 8c2-5 3-11 2-17Z" />
    <g ...${PEN}>
      <path d=${HEAD} /><path d=${WHISKERS} stroke-width="2" />
      ${eyes === 'open' && html`<g class="blink">${eye(44, c.eye)}${eye(86, c.eye2 || c.eye)}
        <g class="pupils" stroke="none"><ellipse cx="45" cy="46" rx="4" ry="6.8" fill=${INK} /><ellipse cx="85" cy="46" rx="4" ry="6.8" fill=${INK} /><circle cx="47" cy="42.5" r="1.9" fill="#fff" /><circle cx="87" cy="42.5" r="1.9" fill="#fff" /></g></g>`}
      ${eyes === 'happy' && html`<path stroke-width="4" stroke=${EDGE} opacity=".55" d="M37 48c3-7 11-7 14 0M79 48c3-7 11-7 14 0" /><path d="M37 48c3-7 11-7 14 0M79 48c3-7 11-7 14 0" />`}
      ${eyes === 'asleep' && html`<path stroke-width="4" stroke=${EDGE} opacity=".55" d="M37 45c3 6 11 6 14 0M79 45c3 6 11 6 14 0" /><path d="M37 45c3 6 11 6 14 0M79 45c3 6 11 6 14 0" />`}
      <path fill="#e58e9c" stroke-width="1.8" d="M60 56c3-1.5 7-1.5 10 0l-5 5Z" />
      <path d="M65 62c-1 6-8 6-9 1M65 62c1 6 8 6 9 1" />
    </g>`;
}

export const CatFace = ({ coat, eyes }) => html`<svg class="catface" viewBox="0 -4 130 104" aria-hidden="true"><${Head} coat=${coat} eyes=${eyes} /></svg>`;

/** Peeks over whatever it sits on. Poke it. */
export const PeekCat = ({ coat, happy }) => html`<svg class="peek" viewBox="0 -4 130 78" aria-hidden="true"><${Head} coat=${coat} eyes=${happy ? 'happy' : 'open'} /></svg>`;

/** Its paws go on top of whatever it peeks over. */
const PAWS = 'M23 14C22 5 28 2 35 2s13 3 12 12-6 10-12 10-11-1-12-10ZM83 14C82 5 88 2 95 2s13 3 12 12-6 10-12 10-11-1-12-10Z';
export const PeekPaws = ({ coat: c }) => html`<svg class="peek-paws" viewBox="0 -4 130 32" aria-hidden="true">
  <path d=${PAWS} fill=${EDGE} stroke=${EDGE} stroke-width="8" /><path d=${PAWS} ...${PEN} fill=${c.paw || c.fur} /><path ...${PEN} d="M31 16v7M39 16v7M91 16v7M99 16v7" />
</svg>`;

/** Fast asleep, for screens with nothing on them yet. */
const BODY = 'M40 112C30 66 78 40 126 42c46 2 74 32 66 66-3 6-150 8-152 4Z', TAIL = 'M192 104c6 13-10 15-34 14-28-1-46 2-60-3-8-3-5-11 4-11 20 0 44 5 64-1';
export function SleepCat({ coat: c }) {
  const id = `body${++ids}`;
  return html`<svg class="sleepcat" viewBox="0 0 214 128" aria-hidden="true">
    <path d=${BODY + TAIL} fill=${EDGE} stroke=${EDGE} stroke-width="9" stroke-linejoin="round" />
    <clipPath id=${id}><path d=${BODY} /></clipPath>
    <path d=${BODY} fill=${c.fur} />
    <g clip-path=${`url(#${id})`} fill="none" stroke-linecap="round">
      ${c.patches && html`<path fill=${c.patches[0]} d="M100 36c30-4 44 14 36 30s-40 10-44-6 0-22 8-24Z" /><path fill=${c.patches[1]} d="M160 50c26 4 40 24 36 60h-30c-16-18-20-50-6-60Z" />`}
      ${c.stripes && html`<path stroke=${c.stripes} stroke-width="6" d="M128 40l-3 18M146 44l-5 18M163 52l-8 16M177 64l-11 12" />`}
      ${c.spots && html`<g fill=${c.spots}>${[[118, 54], [136, 50], [152, 60], [130, 68], [168, 72], [148, 78], [180, 88], [116, 76]].map(([x, y]) => html`<ellipse cx=${x} cy=${y} rx="5.5" ry="4" />`)}</g>`}
      ${c.wrinkles && html`<path stroke=${c.wrinkles} stroke-width="2.4" d="M130 50c10 0 18 3 25 8M138 60c8 0 14 3 20 7" />`}
    </g>
    <g ...${PEN}><path d=${BODY} /><path d=${TAIL} fill=${c.points || c.fur} /></g>
    <g transform="translate(2 34) scale(.92)"><${Head} coat=${c} eyes="asleep" /></g>
    <g class="zzz" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M124 26l10-1-9 11 10-1" /><path d="M142 8l13-1-12 14 13-1" /></g>
  </svg>`;
}
