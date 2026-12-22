// Dates are plain local 'YYYY-MM-DD' strings, so a photo taken at 23:30 stays on its day.
const p2 = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => iso(new Date());
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
/** Adds months without spilling over: 31 Jan + 1 month is 28 Feb, not 3 Mar. */
export function addMonths(s, n) {
  const d = toDate(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEK = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const monthName = ym => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
export const weekday = s => WEEK[toDate(s).getDay()];

/** "3 nov", with the year when it isn't this one (or always). */
export function short(s, withYear) {
  if (!isDate(s)) return '';
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${SHORT[m - 1]}${withYear || y !== new Date().getFullYear() ? ` ${y}` : ''}`;
}

/** "hoy", "mañana", "en 12 días", "hace 3 días"… */
export function relative(s) {
  const n = diffDays(today(), s);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  const a = Math.abs(n);
  const span = a < 45 ? `${a} días` : a < 345 ? plural(Math.round(a / 30.4), 'mes', 'meses') : plural(Math.round(a / 365.25), 'año');
  return n > 0 ? `en ${span}` : `hace ${span}`;
}

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** A cat's age the way people say it: days, weeks, months, then years. */
export function age(birth, at = today()) {
  if (!isDate(birth) || birth > at) return '';
  const days = diffDays(birth, at);
  let months = 0;
  while (addMonths(birth, months + 1) <= at) months++;
  if (days < 14) return plural(days, 'día');
  if (months < 2) return plural(Math.floor(days / 7), 'semana');
  if (months < 12) return plural(months, 'mes', 'meses');
  const y = Math.floor(months / 12), m = months % 12;
  return plural(y, 'año') + (m && y < 5 ? ` y ${plural(m, 'mes', 'meses')}` : '');
}
