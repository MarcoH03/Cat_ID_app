// Settings: backups, sync, icon badge and installing on the Home Screen.
import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { photos, eraseAll, settings, setSetting, dosesDue } from '../store.js';
import { cloud, DEFAULT_REPO } from '../cloud.js';
import { makeBackup, restoreBackup } from '../backup.js';
import { Page, Section, Button, Text, Tabs, confirm, toast, deliver } from '../ui.js';
import { Sketch, Icon } from '../doodles.js';
import { plural } from '../dates.js';
import { badgeSupported, badgeOn, updateBadge, toCalendar } from '../reminders.js';
import { editProfile } from './home.js';

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Photos saved in Safari don't move to the installed app, so it's worth installing first. */
export function InstallTip() {
  if (installed() || !isIOS() || settings.tipHidden) return null;
  return html`<${Sketch} class="tip" seed=${90} fill="var(--yellow)">
    <p><b>Ponla en tu pantalla de inicio antes de guardar nada.</b> Toca <${Icon} name="share" size=${17} /> Compartir y luego «Añadir a pantalla de inicio». Lo que guardes en Safari no pasa a la app.</p>
    <button class="link" onClick=${() => setSetting('tipHidden', true)}>Entendido</button></${Sketch}>`;
}

function useCloud() {
  const [, set] = useState(0);
  useEffect(() => cloud.subscribe(() => set(n => n + 1)), []);
}
const when = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${plural(Math.round(m / 60), 'hora')}` : `hace ${plural(Math.round(m / 1440), 'día')}`; };
const cloudText = () => (!cloud.on ? 'Apagada' : cloud.status === 'syncing' ? cloud.progress || 'Sincronizando…' : cloud.status === 'offline' ? 'Sin conexión. Sigue cuando vuelva.' : cloud.status === 'error' ? cloud.error : cloud.last ? `Al día, ${when(cloud.last)}` : 'Conectada');

const Line = ({ icon, title, sub, danger, ...rest }) => html`<button class=${`line${danger ? ' late' : ''}`} ...${rest}><${Icon} name=${icon} size=${22} /><span class="grow"><b>${title}</b>${sub && html`<small>${sub}</small>`}</span></button>`;

export function SettingsView() {
  useCloud();
  const [busy, setBusy] = useState('');
  const [ready, setReady] = useState(null);
  const [size, setSize] = useState('');
  useEffect(() => { navigator.storage?.estimate?.().then(e => setSize(e.usage > 1e6 ? `${Math.round(e.usage / 1e6)} MB en este dispositivo` : '')).catch(() => {}); }, []);

  const backup = async () => {
    // Preparing it can take a while, and iOS only opens its share sheet right after a tap: so, two taps.
    if (ready) { if (await deliver(ready)) setReady(null); return; }
    setBusy('Preparando…');
    try { setReady(await makeBackup((n, t) => setBusy(`Guardando foto ${n} de ${t}…`))); } catch (e) { console.error(e); toast('No pude crear la copia. ¿Queda espacio en el teléfono?'); }
    setBusy('');
  };
  const restore = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy('Abriendo la copia…');
    try {
      const { count, pics } = await restoreBackup(file, (n, t) => setBusy(`Recuperando foto ${n} de ${t}…`));
      toast(count || pics ? `Recuperado: ${plural(pics, 'foto')} y ${plural(count, 'dato')}` : 'Ya lo tenías todo');
    } catch (err) { console.warn(err); toast(err.message); }
    setBusy('');
  };
  const erase = async () => {
    if (!(await confirm({ title: '¿Borrar todo?', text: `Se borran ${plural(photos().length, 'foto')}, vacunas, diario y pendientes de este dispositivo. Haz antes una copia si quieres conservarlos.`, yes: 'Borrar todo' }))) return;
    await cloud.disconnect(); // first, so nothing is deleted on the other devices
    await eraseAll();
    toast('Todo borrado');
    location.hash = '#/';
  };
  const badge = async () => {
    if (badgeOn()) { toast('Ya está activado. Se quita en Ajustes del iPhone, Notificaciones.'); return; }
    if ((await Notification.requestPermission()) === 'granted') { updateBadge(); toast('Listo. Verás un número cuando falte una semana o menos.'); } else toast('El iPhone no dio permiso. Se cambia en Ajustes, Notificaciones.');
  };

  return html`<${Page} title="Ajustes" tone="pink" back="#/">
    <${Sketch} class="lines" seed=${91} fill="var(--sheet)"><${Line} icon="card" title="Editar su carnet" onClick=${editProfile} /></${Sketch}>
    <${Section} title="Colores">
      <${Tabs} label="Modo claro u oscuro" value=${settings.theme} onChange=${v => setSetting('theme', v)} options=${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']]} />
      <p class="hint">${settings.theme === 'auto' ? 'Cambia a la vez que el iPhone.' : 'Se queda siempre así, tenga lo que tenga el iPhone.'}</p>
    </${Section}>
    <${Section} title="Que no se pierda nada">
      <${Sketch} class="lines" seed=${92} fill="var(--sheet)">
        <a class="line" href="#/sync"><${Icon} name="cloud" size=${22} /><span class="grow"><b>Sincronización</b><small>${cloudText()}</small></span><${Icon} name="next" size=${16} /></a>
        <${Line} icon="box" title=${ready ? 'Guardar la copia en Archivos' : 'Crear copia de seguridad'} sub=${busy || (ready ? `Lista, ${(ready.size / 1e6).toFixed(1).replace('.', ',')} MB. Toca otra vez.` : 'Un .zip con las fotos y todo lo demás')} disabled=${!!busy} onClick=${backup} />
        <label class="line"><${Icon} name="flip" size=${22} /><span class="grow"><b>Recuperar una copia</b><small>Se suma a lo que ya hay aquí</small></span><input type="file" accept=".zip,application/zip" onChange=${restore} disabled=${!!busy} /></label>
      </${Sketch}>
      <p class="hint">${size ? `Ocupa ${size}. ` : ''}Si borras la app de la pantalla de inicio, se borra lo que hay dentro.</p>
    </${Section}>
    <${Section} title="Recordatorios">
      <${Sketch} class="lines" seed=${93} fill="var(--sheet)">
        ${dosesDue().length > 0 && html`<${Line} icon="calendar" title="Pasar todo al Calendario" sub="Avisa una semana antes, el día antes y el mismo día" onClick=${() => toCalendar(dosesDue())} />`}
        ${badgeSupported() ? html`<${Line} icon="star" title="Número en el icono" sub=${badgeOn() ? 'Activado. Se actualiza al abrir la app.' : 'Cuando le toque algo en 7 días o menos'} onClick=${badge} />`
          : html`<p class="line"><small>El número en el icono funciona cuando abres la app desde la pantalla de inicio.</small></p>`}
      </${Sketch}>
    </${Section}>
    <section><${Sketch} class="lines" seed=${94} fill="var(--sheet)"><${Line} danger icon="trash" title="Borrar todo" onClick=${erase} /></${Sketch}></section>
  </${Page}>`;
}

export function SyncView() {
  useCloud();
  const [mode, setMode] = useState('new');
  return html`<${Page} title="Sincronizar" tone="pink" back="#/ajustes">
    ${cloud.on ? html`<${Connected} />` : html`
      <p class="note">Guarda todo, fotos incluidas, en un repositorio <b>privado</b> de tu GitHub. Sirve de copia automática y para tenerlo también en el iPad o el Mac. Es el mismo sistema de TV Tracker.</p>
      <${Tabs} label="Cómo conectar" value=${mode} onChange=${setMode} options=${[['new', 'Primera vez'], ['join', 'Tengo un código']]} />
      ${mode === 'new' ? html`<${Setup} />` : html`<${Join} />`}`}
  </${Page}>`;
}

function useConnect() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return [busy, error, async read => {
    setBusy(true); setError('');
    try { await cloud.connect(read()); toast('Conectado. Las fotos van subiendo poco a poco.'); } catch (e) { setError(e.message); setBusy(false); }
  }];
}

function Setup() {
  const [f, set] = useState({ owner: '', repo: DEFAULT_REPO, token: '' });
  const [busy, error, connect] = useConnect();
  const newRepo = `https://github.com/new?${new URLSearchParams({ name: f.repo || DEFAULT_REPO, visibility: 'private', description: 'Datos y fotos de Anakin' })}`;
  const newToken = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'Anakin', description: 'Guardar los datos y fotos de Anakin', contents: 'write' })}`;
  const plain = { autocapitalize: 'off', autocorrect: 'off', spellcheck: false };
  return html`<form class="setup" onSubmit=${e => { e.preventDefault(); connect(() => f); }}>
    <ol>
      <li><b>Crea el repositorio privado.</b> <a class="link" href=${newRepo} target="_blank" rel="noopener">Crear repositorio</a></li>
      <li><b>Crea un token para él.</b> En «Repository access» elige «Only select repositories» y marca solo ese. <a class="link" href=${newToken} target="_blank" rel="noopener">Crear token</a></li>
      <li><b>Conecta la app.</b></li>
    </ol>
    <${Text} label="Tu usuario de GitHub" value=${f.owner} onChange=${v => set({ ...f, owner: v })} ...${plain} />
    <${Text} label="Repositorio" value=${f.repo} onChange=${v => set({ ...f, repo: v })} ...${plain} />
    <${Text} label="Token" type="password" value=${f.token} placeholder="github_pat_…" onChange=${v => set({ ...f, token: v })} ...${plain} />
    ${error && html`<p class="note warn" role="alert">${error}</p>`}
    <${Button} kind="main" type="submit" icon="cloud" disabled=${busy || !f.owner || !f.token}>${busy ? 'Conectando…' : 'Conectar'}</${Button}>
    <p class="hint">El token se guarda solo en este dispositivo y solo se envía a GitHub.</p>
  </form>`;
}

function Join() {
  const [code, setCode] = useState('');
  const [busy, error, connect] = useConnect();
  return html`<form class="setup" onSubmit=${e => { e.preventDefault(); connect(() => cloud.readCode(code)); }}>
    <${Text} label="Código del otro dispositivo" hint="Está en Ajustes, Sincronización." area value=${code} onChange=${setCode} autocapitalize="off" spellcheck=${false} />
    ${error && html`<p class="note warn" role="alert">${error}</p>`}
    <${Button} kind="main" type="submit" icon="cloud" disabled=${busy || !code.trim()}>${busy ? 'Conectando…' : 'Conectar'}</${Button}>
  </form>`;
}

function Connected() {
  const copy = async () => { try { await navigator.clipboard.writeText(cloud.code()); toast('Código copiado. Mándatelo solo a ti: incluye tu token.'); } catch { toast('No pude copiarlo'); } };
  const off = async () => { if (await confirm({ title: '¿Desconectar este dispositivo?', text: 'Aquí se queda todo, pero deja de sincronizarse. En GitHub no se borra nada.', yes: 'Desconectar' })) cloud.disconnect(); };
  return html`<${Sketch} class="lines" seed=${95} fill="var(--sheet)">
    <div class="line"><${Icon} name="cloud" size=${22} /><span class="grow"><b class=${cloud.status === 'error' ? 'late' : ''}>${cloudText()}</b><small>${cloud.cfg.owner}/${cloud.cfg.repo}</small></span></div>
    <${Line} icon="flip" title="Sincronizar ahora" disabled=${cloud.status === 'syncing'} onClick=${() => cloud.now()} />
    <${Line} icon="share" title="Copiar código para otro dispositivo" sub="Incluye tu token: mándatelo solo a ti" onClick=${copy} />
    <${Line} danger icon="close" title="Desconectar" onClick=${off} />
  </${Sketch}>`;
}
