// Light, dark or whatever the iPhone is using, plus the colour of the section on screen.
const KEY = 'anakin.theme'; // also read in index.html, before the app loads
const system = matchMedia('(prefers-color-scheme: dark)');
let mode = 'auto', tone = 'pink';

export function applyTheme(newMode = mode, newTone = tone) {
  mode = newMode;
  tone = newTone;
  const root = document.documentElement;
  root.dataset.theme = mode === 'auto' ? (system.matches ? 'dark' : 'light') : mode;
  root.dataset.tone = tone;
  try { localStorage.setItem(KEY, mode); } catch { /* it only avoids a flash on opening */ }
  // The status bar wants a plain colour: paint the paper on a pixel and read it back.
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  ctx.fillStyle = getComputedStyle(root).backgroundColor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  document.querySelector('meta[name=theme-color]').content = `rgb(${r}, ${g}, ${b})`;
}
system.addEventListener('change', () => applyTheme());
