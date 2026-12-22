import { html, render, useState, useEffect, useLayoutEffect } from './vendor/preact-htm.js';
import { load, onSaveError, settings } from './store.js';
import { applyTheme } from './theme.js';
import { Overlays, useStore, closeTop, toast } from './ui.js';
import { Icon, Sketch } from './doodles.js';
import { updateBadge } from './reminders.js';
import { cloud } from './cloud.js';
import { HomeView } from './views/home.js';
import { PhotosView } from './views/photos.js';
import { HealthView } from './views/health.js';
import { DiaryView } from './views/diary.js';
import { TodosView } from './views/todos.js';
import { SettingsView, SyncView } from './views/settings.js';

const TABS = [
  ['', 'Carnet', 'card', 'pink'],
  ['fotos', 'Álbum', 'photo', 'sky'],
  ['salud', 'Salud', 'syringe', 'mint'],
  ['diario', 'Diario', 'book', 'orange'],
  ['pendientes', 'Pendientes', 'list', 'yellow'],
];
const VIEWS = { fotos: PhotosView, salud: HealthView, diario: DiaryView, pendientes: TodosView, ajustes: SettingsView, sync: SyncView };

const parse = () => location.hash.replace(/^#\/?/, '').split('/');
const scrolls = new Map();

function App() {
  useStore();
  const [[root, arg], setRoute] = useState(parse);
  useEffect(() => {
    let prev = parse()[0];
    const go = () => {
      const next = parse();
      if (next[0] !== prev) scrolls.set(prev, scrollY);
      const same = next[0] === prev;
      prev = next[0];
      setRoute(next);
      if (!same) requestAnimationFrame(() => scrollTo(0, scrolls.get(next[0]) || 0));
    };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);
  // iOS keeps the app frozen in the background: when it comes back it may be another day.
  const [, wake] = useState(0);
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') wake(Date.now()); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  useEffect(updateBadge);
  const View = VIEWS[root] || HomeView;
  const tab = TABS.some(t => t[0] === root) ? root : '';
  useLayoutEffect(() => applyTheme(settings.theme, TABS.find(t => t[0] === tab)[3]), [settings.theme, tab]);
  return html`
    <main key=${root}><${View} list=${arg} /></main>
    <nav class="dock" aria-label="Secciones"><${Sketch} class="dock-in" r=${30} seed=${17} amp=${1.5}>
      ${TABS.map(([id, label, icon, tone]) => html`<a key=${id} href=${`#/${id}`} style=${`--tone:var(--${tone})`} aria-current=${tab === id ? 'page' : null}
        onClick=${e => { if (root === id) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); } }}>
        <span class="blob"><${Icon} name=${icon} size=${25} w=${tab === id ? 2.2 : 1.8} /></span><span>${label}</span></a>`)}
    </${Sketch}></nav>
    <${Overlays} />`;
}

onSaveError(e => toast(e?.name === 'QuotaExceededError' ? 'No queda espacio en el teléfono, no se guardó' : 'No se pudo guardar. Inténtalo otra vez.'));
addEventListener('keydown', e => { if (e.key === 'Escape') closeTop(); });

const root = document.getElementById('app');
load().then(() => {
  root.textContent = '';
  render(html`<${App} />`, root);
  cloud.init().catch(e => console.warn(e));
  navigator.storage?.persist?.().catch(() => {});
}).catch(e => {
  console.error(e);
  root.textContent = 'No pude abrir los datos guardados. Cierra la app del todo y vuelve a abrirla.';
});

if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => console.warn(e));
  // A new version is ready: offer it instead of reloading by surprise while something's being written.
  if (sw.controller) sw.addEventListener('controllerchange', () => toast('Hay una versión nueva de la app', { action: 'Actualizar', onAction: () => location.reload(), ms: 15000 }), { once: true });
}
