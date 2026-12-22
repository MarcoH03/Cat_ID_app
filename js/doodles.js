// Everything that looks drawn by hand: wobbly boxes, icons and cats.
import { html, useState, useLayoutEffect, useEffect, useRef } from './vendor/preact-htm.js';

// ---------- Wobbly outlines ----------

/** Small seeded random generator, so a box keeps its shape every time it's drawn. */
function rng(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const f = n => n.toFixed(1);

/** Smooth curve through the points. Handles are sized to each stretch, so long sides don't kink the corners. */
function curve(pts, closed) {
  const n = pts.length;
  const at = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 0.36;
    const t1 = len / (Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) || 1), t2 = len / (Math.hypot(p3[0] - p1[0], p3[1] - p1[1]) || 1);
    d += `C${f(p1[0] + (p2[0] - p0[0]) * t1)} ${f(p1[1] + (p2[1] - p0[1]) * t1)} ${f(p2[0] - (p3[0] - p1[0]) * t2)} ${f(p2[1] - (p3[1] - p1[1]) * t2)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

/** A rounded rectangle as someone would draw it: sides that wander, corners that don't match. */
function boxPoints(w, h, radius, amp, rand) {
  const j = (k = 1) => (rand() - 0.5) * 2 * amp * k;
  const pts = [];
  const max = Math.min(w, h) / 2;
  const r = [0, 1, 2, 3].map(() => Math.min(max, radius * (0.8 + rand() * 0.45)));
  const side = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.round(len / 70));
    for (let i = 0; i <= n; i++) pts.push([x1 + (x2 - x1) * i / n + j(), y1 + (y2 - y1) * i / n + j()]);
  };
  const corner = (cx, cy, rad, from) => {
    for (const turn of [22, 45, 68]) { const a = (from + turn) * Math.PI / 180; pts.push([cx + Math.cos(a) * rad + j(0.3), cy + Math.sin(a) * rad + j(0.3)]); }
  };
  side(r[0], 0, w - r[1], 0); corner(w - r[1], r[1], r[1], -90);
  side(w, r[1], w, h - r[2]); corner(w - r[2], h - r[2], r[2], 0);
  side(w - r[2], h, r[3], h); corner(r[3], h - r[3], r[3], 90);
  side(0, h - r[3], 0, r[0]); corner(r[0], r[0], r[0], 180);
  return pts;
}

export function boxPaths(w, h, { r = 20, amp = 1.3, seed = 1 } = {}) {
  const first = boxPoints(w, h, r, amp, rng(seed));
  const second = boxPoints(w, h, r, amp * 1.25, rng(seed + 57));
  return {
    fill: curve(first, true),
    line: curve([...first, first[0], [first[1][0], first[1][1] + 1.5]], false),
    // The second pass of the pen covers only part of the way round.
    again: curve(second.slice(0, Math.ceil(second.length * 0.62)), false),
  };
}

const observer = typeof ResizeObserver !== 'undefined' && new ResizeObserver(entries => entries.forEach(e => e.target._measure?.()));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A box with a hand-drawn outline. `fill` is a CSS colour; it's printed slightly off the line, like
 * a badly aligned stamp. Changing `boil` redraws it a few times, as in old cartoons.
 */
export function Sketch({ as = 'div', seed = 1, r, amp, fill, stroke = 2, twice = true, boil, class: cls = '', children, ...rest }) {
  const ref = useRef();
  const [size, setSize] = useState(null);
  const [shake, setShake] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    el._measure = () => setSize(s => { const w = el.offsetWidth, h = el.offsetHeight; return s && s.w === w && s.h === h ? s : { w, h }; });
    el._measure();
    observer && observer.observe(el);
    return () => observer && observer.unobserve(el);
  }, []);
  useEffect(() => {
    if (!boil || calm()) return;
    let n = 0;
    const t = setInterval(() => { setShake(n % 3 + 1); if (++n > 7) { clearInterval(t); setShake(0); } }, 90);
    return () => clearInterval(t);
  }, [boil]);
  const p = size && size.w && boxPaths(size.w, size.h, { r, amp, seed: seed + shake * 101 });
  return html`<${as} ref=${ref} class=${`sk ${cls}`} ...${rest}>
    ${p && html`<svg class="sk-ink" width=${size.w} height=${size.h} aria-hidden="true">
      ${fill && html`<path d=${p.fill} style=${`fill:${fill}`} transform="translate(1.5 2)" />`}
      <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width=${stroke}><path d=${p.line} />${twice && html`<path d=${p.again} opacity=".45" stroke-width=${stroke * 0.7} />`}</g>
    </svg>`}
    ${children}
  </${as}>`;
}

/** Loose hand-drawn ring, to circle something on a page. */
export const Ring = () => html`<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><path d="M30 5C15 2 4 11 4 24s10 21 22 20 19-11 18-22S34 5 19 7" /></svg>`;

/** Swipe of a highlighter behind a title. */
export const Marker = () => html`<svg class="marker" viewBox="0 0 200 24" preserveAspectRatio="none" aria-hidden="true"><path d="M3 8c40-5 120-6 194-4l-3 6c-30 0-50 1-70 2 24-1 48-1 68 0l-4 8C130 18 60 19 6 22l3-6 30-2-34 1z" /></svg>`;

// ---------- Icons ----------

const I = {
  card: 'M3.2 6.3c5.8-.7 12-.6 17.5-.2.5 4 .4 8 .1 11.8-6 .6-11.800.5-17.500.1-.5-4-.4-8-.1-11.700ZM8.400 9.200c1.300-.1 2.200.8 2.200 2s-1 2.100-2.200 2-2.100-.9-2-2.100.9-1.900 2-1.900ZM5.800 15.700c1.600-1.300 3.700-1.300 5.300.1M14 10.300l4-.1M14 13.800l3.300.1',
  camera: 'M3.300 8.200 7.400 8l1.700-2.700 5.900-.1L16.700 8l4 .2c.4 3.500.3 7 0 10.500-5.800.5-11.700.4-17.400 0-.4-3.500-.3-7 0-10.500ZM12 9.800c2 0 3.500 1.500 3.500 3.500s-1.500 3.400-3.600 3.400-3.400-1.600-3.400-3.500S10 9.800 12 9.800Z',
  photo: 'M3.500 5.200c5.700-.5 11.500-.4 17-.1.5 4.700.4 9.300.1 13.800-5.700.4-11.400.4-17 0-.5-4.600-.4-9.200-.1-13.700ZM4 16.300l4.800-4.500 3.700 3.500 2.600-2.200 5 4M15.700 8.300c.8 0 1.400.6 1.400 1.300s-.6 1.300-1.400 1.300-1.300-.6-1.300-1.300.5-1.300 1.300-1.300Z',
  syringe: 'M17.200 3.200l3.700 3.700M19 5l-2.700 2.800M12.800 5.400l6 6M14.300 7l-8.500 8.400.1 3 2.900-.1 8.300-8.300M5.900 18.200l-3 3M10.500 10.800l1.800 1.700M8 13.300l1.700 1.700',
  book: 'M12 6.300C9.500 4.700 6.500 4.300 3.300 4.700c-.3 4.700-.3 9.200 0 13.500 3.200-.4 6.200 0 8.700 1.700 2.500-1.700 5.500-2.200 8.700-1.700.3-4.500.3-9 0-13.500-3.200-.4-6.200 0-8.700 1.600ZM12 6.500v13',
  list: 'M4.200 4.600l3.500-.1.100 3.500-3.600.1ZM4.200 14.900l3.500-.1.100 3.600-3.600.1ZM11 6.300l9.200-.1M11 16.700l8.600.1M4.800 6l1.400 1.200 2.800-3.800',
  plus: 'M12.100 4.500c-.2 5 0 10-.1 15M4.500 12.100c5-.2 10 0 15-.1',
  check: 'M4.500 12.800c1.700 1.500 3 3.200 4.300 5C11.500 13 15 8.700 19.700 5.300',
  close: 'M6 6.200c4 3.700 8 7.800 12 11.700M18.200 6C14 10 10 14 5.900 18.100',
  back: 'M14.800 4.500C12 7 9.600 9.500 7.500 12.100c2.300 2.500 4.700 5 7.400 7.400',
  next: 'M9.200 4.500c2.700 2.500 5.200 5 7.300 7.600-2.300 2.500-4.700 5-7.400 7.400',
  gear: 'M12 8.700c1.900 0 3.300 1.500 3.300 3.300S13.900 15.300 12 15.300 8.700 13.800 8.700 12 10.100 8.700 12 8.700ZM12 3.300v2.600M12 18.200v2.600M3.300 12h2.600M18.200 12h2.500M5.900 5.800l1.800 1.900M16.400 16.300l1.800 1.900M18.200 5.900l-1.900 1.800M7.700 16.400l-1.900 1.800',
  heart: 'M12 20C7.500 16.700 3.600 13.300 3.500 9.200c0-4.800 6.300-6 8.500-1.700 2.300-4.300 8.500-3 8.500 1.700C20.400 13.400 16.500 16.800 12 20Z',
  star: 'M12.100 3.300l2.600 5.600 6.100.8-4.500 4.200 1.200 6.100-5.400-3-5.500 3 1.200-6.100-4.600-4.300 6.200-.7Z',
  zap: 'M13.300 2.900 5.200 13.500l5.700.2-1 7.500 8.700-11-5.900-.2Z',
  yarn: 'M11.500 3.700c4.700 0 8 3.200 8 7.500s-3.500 7.700-8 7.700-8-3.300-8-7.600 3.400-7.600 8-7.600ZM5.500 7.300c4 1.200 7.500 4.700 9 10.500M9.500 4.200c4.300 1.600 7.700 5 9.300 9.500M4 13.500c2.300.7 4 2.300 5 5M14.500 18.300c2 2.300 4.200 2.700 6.800 1.700',
  fish: 'M3.200 12c3-4.500 9.300-6.500 13.300-.2l4.300-3.600c-.6 2.600-.6 5 0 7.700l-4.300-3.700C12.500 18.500 6.200 16.500 3.200 12ZM7.300 11.200v.1M11 8.700c1.300 2 1.300 4.400 0 6.600',
  steth: 'M5.300 3.700 4 4c-.6 5.300 1 9 4.700 9.200C12.500 13 14 9.300 13.300 4l-1.400-.3M8.700 13.300c-.2 4.500 1.500 7 4.600 7 3.200 0 4.700-2.300 4.500-6.300M17.700 9.700c1.200 0 2.100.9 2.100 2.100s-.9 2.100-2.100 2.100-2.100-1-2.100-2.100.9-2.100 2.100-2.100Z',
  pencil: 'M4.200 19.900l1-4.500L16.300 4.200c1.500-1 4.500 1.800 3.500 3.500L8.600 18.900ZM14.300 6.300l3.500 3.500',
  bug: 'M12 8c2.800 0 4.300 2 4.300 5.300s-1.600 6-4.300 6-4.300-2.600-4.300-6S9.200 8 12 8ZM9.300 8.500C9 5.500 10 4.300 12 4.300s3 1.200 2.700 4.200M12 11v8M7.700 12l-3.500-1.700M7.700 15l-3.700.8M8.700 17.500l-2.700 2.700M16.300 12l3.500-1.700M16.300 15l3.700.8M15.300 17.500l2.700 2.700',
  trash: 'M4.300 6.800c5.200-.3 10.300-.2 15.400 0M9 6.500l.4-2.800 5.300.1.3 2.700M6.200 7l.9 13c3.300.4 6.600.4 9.800 0l1-13M10.200 10.500l.2 6M13.900 10.500l-.2 6',
  share: 'M12 3.300c-.1 4 0 7.800 0 11.700M8 7c1.500-1.200 2.800-2.400 4-3.800C13.200 4.600 14.500 5.900 16 7M7.300 10.300l-2.500.2c-.3 3.300-.2 6.600 0 9.800 4.800.4 9.600.4 14.300 0 .3-3.200.3-6.500 0-9.800l-2.400-.2',
  calendar: 'M4 5.700c5.300-.4 10.700-.4 16-.1.4 4.700.3 9.300 0 14-5.300.4-10.700.3-16 0-.4-4.600-.3-9.300 0-13.900ZM3.800 10.300c5.500-.3 11-.2 16.400-.1M8.200 3.300v4.200M15.800 3.200v4.200',
  play: 'M7 4.300c4.500 2.300 8.700 4.900 12.500 7.700C15.700 15 11.500 17.500 7 19.800c-.4-5.200-.3-10.400 0-15.500Z',
  pause: 'M8 5c-.2 4.700-.1 9.300 0 14M16 5c-.2 4.700-.1 9.300 0 14',
  flip: 'M4.500 10c1-3.700 4-5.800 7.700-5.700 3 .1 5.300 1.500 6.800 3.900M19.300 4l-.1 4.500-4.400-.2M19.500 14c-1 3.700-4 5.800-7.700 5.700-3-.1-5.300-1.500-6.800-3.900M4.700 20l.1-4.500 4.400.2',
  scale: 'M4.500 7.300c5-.4 10-.4 15 0 .8 4.200 1 8.300.8 12.500-5.500.5-11 .5-16.600 0-.2-4.200 0-8.300.8-12.500ZM8 11.800c2.300-2.500 5.700-2.500 8 0M12 13.500l1.500-3.200',
  phone: 'M7.800 3.800 4.500 5c-.7 7.500 6.700 15 14.500 14.500l1.200-3.300-4.500-2.500-2 1.800c-2.300-1-4.200-3-5.200-5.200L10.300 8.300Z',
  cloud: 'M7 18.700c-6 0-5.300-7.500-.3-7.300.3-7 9.700-7 10.500-.5 5.300-.4 5.500 7.700.2 7.800Z',
  box: 'M4 8.300 12 4.200l8 4.100-.1 8.300L12 20.700l-8-4ZM4.200 8.400l7.900 4 7.800-4M12 12.600v8',
  bag: 'M5.300 8.300c4.500-.3 9-.3 13.400 0l1 11.500c-5.200.4-10.300.4-15.400 0ZM8.700 10.700c-.3-8.200 6.700-8.200 6.600 0',
  cap: 'M2.700 9.700 12 5.500l9.300 4.200-9.300 4.500ZM6.500 11.700l.1 4.600c3.300 2.300 7.600 2.300 10.800 0l.1-4.600M21 10v5.500',
};
export function Icon({ name, size = 24, fill = 'none', w = 1.9 }) {
  return html`<svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill=${fill} stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${I[name]} /></svg>`;
}

const PAW = 'M12 12.200c3 0 5.800 3.200 5.500 6-.3 2.500-3.200 2.300-5.500 2.300s-5.200.2-5.500-2.300c-.3-2.800 2.500-6 5.500-6ZM4.500 9.500c1.300-.3 2.600 1 2.800 2.600.2 1.500-.6 2.700-1.800 2.800-1.300.1-2.500-1.100-2.700-2.600-.1-1.400.5-2.600 1.700-2.800ZM9 4.200c1.400-.1 2.500 1.400 2.500 3.200s-1 3.200-2.300 3.200-2.400-1.400-2.500-3.100S7.700 4.300 9 4.200ZM15.100 4.200c1.300.1 2.300 1.600 2.200 3.300s-1.200 3.200-2.500 3.100-2.300-1.500-2.200-3.300 1.200-3.200 2.500-3.100ZM19.500 9.500c1.200.2 1.800 1.400 1.700 2.800-.2 1.500-1.400 2.700-2.700 2.600-1.200-.1-2-1.300-1.800-2.800.2-1.600 1.500-2.900 2.800-2.600Z';
export const Paw = ({ size = 24, solid = true, class: cls = '' }) => html`<svg class=${`icon paw ${cls}`} width=${size} height=${size} viewBox="0 0 24 24" fill=${solid ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.500" stroke-linejoin="round" aria-hidden="true"><path d=${PAW} /></svg>`;

// ---------- Cats ----------

const INK = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

/** Peeks over whatever it sits on. Poke it. */
export function PeekCat({ happy }) {
  return html`<svg class="peek" viewBox="0 0 130 72" aria-hidden="true" ...${INK}>
    <path class="cat-fur" d="M18 74C12 54 14 38 22 29 19 20 18 12 19 4c9 3 18 8 25 15 14-4 29-4 42 0 7-7 15-12 25-15 1 8 0 16-3 25 8 9 10 25 4 45Z" />
    <path class="cat-pink" stroke="none" d="M25 12c5 2 9 5 13 9l-10 7c-2-5-3-10-3-16ZM105 12c-5 2-9 5-13 9l10 7c2-5 3-10 3-16Z" />
    <path d="M58 19l1 8M65 18v10M72 19l-1 8" />
    ${happy
      ? html`<path d="M37 46c3-6 11-6 14 0M79 46c3-6 11-6 14 0" />`
      : html`<g class="blink"><ellipse class="cat-eye" cx="44" cy="43" rx="7.500" ry="8.500" /><ellipse class="cat-eye" cx="86" cy="43" rx="7.500" ry="8.500" /><g class="pupils" fill="currentColor" stroke="none"><ellipse cx="45" cy="44" rx="3.600" ry="6" /><ellipse cx="85" cy="44" rx="3.600" ry="6" /></g></g>`}
    <path fill="currentColor" d="M62 52c2-1 4-1 6 0l-3 3.500Z" />
    <path d="M65 56c-1 5-7 5-8 1M65 56c1 5 7 5 8 1M30 52 10 48M30 57l-19 3M100 52l20-4M100 57l19 3" />
  </svg>`;
}
/** Its paws go on top of whatever it peeks over. */
export const PeekPaws = () => html`<svg class="peek-paws" viewBox="0 0 130 26" aria-hidden="true" ...${INK}>
  <path class="cat-fur" d="M23 14C22 5 28 2 35 2s13 3 12 12-6 10-12 10-11-1-12-10ZM83 14C82 5 88 2 95 2s13 3 12 12-6 10-12 10-11-1-12-10Z" /><path d="M31 16v7M39 16v7M91 16v7M99 16v7" />
</svg>`;

/** Fast asleep, for screens with nothing on them yet. */
export const SleepCat = () => html`<svg class="sleepcat" viewBox="0 0 210 120" aria-hidden="true" ...${INK}>
  <path class="cat-fur" d="M34 104C24 62 70 34 120 36c46 2 74 34 66 70-3 4-150 4-152-2Z" />
  <path d="M132 40l-3 12M146 45l-5 11M159 53l-7 10" />
  <path class="cat-fur" d="M186 98c6 14-10 16-34 15-28-1-52 2-66-3-8-3-5-11 4-11 20 0 44 5 64-1" />
  <path class="cat-fur" d="M22 84c0-8 3-15 8-20-1-8 0-15 2-22 7 3 13 7 17 12 8-2 16-2 23 0 5-5 11-9 18-11 1 7 1 14-1 22 5 6 7 13 6 21-3 17-17 25-37 25S24 102 22 84Z" />
  <path d="M35 82c3 5 10 5 13 0M69 82c3 5 10 5 13 0M34 92l-15-1M35 97l-14 4M83 92l15-1M82 97l14 4M58 90c-1 5-7 4-8 1M58 90c1 5 7 4 8 1" />
  <path fill="currentColor" d="M55 87c2-1 4-1 6 0l-3 3Z" />
  <g class="zzz"><path d="M104 26l10-1-9 11 10-1" /><path d="M122 10l13-1-12 14 13-1" /></g>
</svg>`;

/** Stand-in for the carnet's photo until there's one. */
export const FaceCat = () => html`<svg class="facecat" viewBox="0 0 120 120" aria-hidden="true" ...${INK}>
  <path class="cat-fur" d="M16 66c0-11 3-20 9-27-2-10-2-19 0-28 9 3 17 9 22 15 9-2 18-2 27 0 5-7 12-12 21-15 2 9 2 18 0 28 6 7 9 16 9 27 0 24-18 38-44 38S16 90 16 66Z" />
  <path d="M55 27l1 8M61 26v10M67 27l-1 8M36 62c-1-5 3-9 7-7 3 1 3 6 0 8-2 1-4 3-4 5M39 73v.5M78 62c-1-5 3-9 7-7 3 1 3 6 0 8-2 1-4 3-4 5M81 73v.5M60 77c-1 6-8 6-9 1M60 77c1 6 8 6 9 1M26 76 8 74M27 82 9 86M94 76l18-2M93 82l18 4" />
  <path fill="currentColor" d="M56 73c3-1 6-1 8 0l-4 4Z" />
</svg>`;

/** Paws popping out of a spot on screen, to celebrate small things. */
export function celebrate(el) {
  if (calm()) return;
  const r = el?.getBoundingClientRect?.() || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const box = document.createElement('div');
  box.className = 'party';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`;
  const colors = ['--pink', '--yellow', '--mint', '--orange', '--sky'];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * 6.28 + Math.random() * 0.4, d = 60 + Math.random() * 80;
    box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" width="${16 + Math.random() * 14}" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 180 - 90}deg;fill:var(${colors[i % 5]})"><path d="${PAW}"/></svg>`);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1000);
}
