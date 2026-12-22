// Reminders. A web app can't wake up by itself, so the ones that ring go to the iPhone's Calendar
// (.ics with alarms). The number on the app's icon is updated every time you open it.
import { dosesDue, profile, KINDS } from './store.js';
import { today, addDays } from './dates.js';
import { deliver, toast } from './ui.js';

export const SOON = 7;
export const dueSoon = () => dosesDue().filter(d => d.due <= addDays(today(), SOON));

const esc = t => String(t || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
const flat = d => d.replace(/-/g, '');
/** The format allows at most 75 bytes per line; longer ones continue on the next, after a space. */
function fold(line) {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > 73) { out.push(cur); cur = ' '; bytes = 1; }
    cur += ch; bytes += n;
  }
  return [...out, cur].join('\r\n');
}

export function buildCalendar(doses, now = new Date()) {
  const { name, vet, vetPhone } = profile();
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Anakin//ES', 'CALSCALE:GREGORIAN'];
  for (const d of doses) {
    const what = d.kind === 'vaccine' ? `Vacuna de ${name}: ${d.name}` : `${name}: ${d.name || KINDS[d.kind].label}`;
    const place = d.clinic || vet;
    const start = d.time ? [`DTSTART:${flat(d.due)}T${d.time.replace(':', '')}00`, 'DURATION:PT1H'] : [`DTSTART;VALUE=DATE:${flat(d.due)}`, `DTEND;VALUE=DATE:${flat(addDays(d.due, 1))}`];
    // All-day events count from midnight, so these ring at 9 in the morning.
    const alarms = d.time ? ['-P1D', '-PT2H', '-P7D'] : ['-PT15H', 'PT9H', '-P6DT15H'];
    lines.push('BEGIN:VEVENT', `UID:${d.id}@anakin`, `DTSTAMP:${stamp}`, ...start, `SUMMARY:${esc(`🐾 ${what}`)}`,
      ...(place ? [`LOCATION:${esc(place)}`] : []),
      ...(d.notes || vetPhone ? [`DESCRIPTION:${esc([d.notes, vetPhone && `Tel. ${vetPhone}`].filter(Boolean).join('\n'))}`] : []),
      ...alarms.flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(what)}`, `TRIGGER:${t}`, 'END:VALARM']), 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function toCalendar(doses) {
  const list = doses.filter(d => d.due >= today());
  if (!list.length) { toast('Esa fecha ya pasó. Ponle una nueva primero.'); return; }
  return deliver(new File([buildCalendar(list)], list.length === 1 ? 'recordatorio-anakin.ics' : 'recordatorios-anakin.ics', { type: 'text/calendar' }));
}

export const badgeSupported = () => 'setAppBadge' in navigator && 'Notification' in window;
export const badgeOn = () => badgeSupported() && Notification.permission === 'granted';
export function updateBadge() {
  if (!badgeOn()) return;
  const n = dueSoon().length;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
