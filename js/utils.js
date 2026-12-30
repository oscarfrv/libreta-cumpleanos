export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const PRIORITIES = {
  imprescindible: 'Imprescindible',
  me_gustaria: 'Me gustaría',
  detalle: 'Detalle'
};

export const PREFERENCES = [
  { key: 'size_top', label: 'Talla de arriba' },
  { key: 'size_bottom', label: 'Talla de abajo' },
  { key: 'size_shoes', label: 'Calzado' },
  { key: 'colors', label: 'Colores que me gustan' },
  { key: 'stores', label: 'Tiendas favoritas' },
  { key: 'likes', label: 'Gustos y pasatiempos', wide: true },
  { key: 'avoid', label: 'Cosas que no prefiero o alergias', wide: true }
];

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/* ------------------------------ Fechas ------------------------------ */

export function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

/** ¿Existe esa fecha? Sin año se acepta el 29 de febrero. */
export function isRealDate(day, month, year) {
  return Number.isInteger(day) && Number.isInteger(month) && month >= 1 && month <= 12
    && day >= 1 && day <= daysInMonth(year || 2000, month);
}

// Los días se cuentan en UTC para que el horario de verano no los altere.
const dayNumber = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000;

/**
 * Próximo cumpleaños. Cruza de diciembre a enero y pasa el 29 de febrero al 28
 * en años no bisiestos. Es la misma regla que next_birthday_info() en SQL.
 */
export function nextBirthday(month, day, today = new Date()) {
  const y = today.getFullYear();
  const now = dayNumber(y, today.getMonth() + 1, today.getDate());
  const inYear = (year) => Math.min(day, daysInMonth(year, month));
  let year = y;
  let target = dayNumber(year, month, inYear(year));
  if (target < now) {
    year = y + 1;
    target = dayNumber(year, month, inYear(year));
  }
  return { days_until: target - now, cycle_year: year, day: inYear(year), is_within_month: target - now <= 31 };
}

export function countdown(days) {
  if (days === 0) return 'Hoy es su cumpleaños';
  if (days === 1) return 'Falta 1 día';
  if (days === 30 || days === 31) return 'Falta 1 mes';
  if (days < 60) return `Faltan ${days} días`;
  return `Faltan ${Math.round(days / 30.44)} meses`;
}

export function ownCountdown(days) {
  if (days === 0) return 'Hoy es tu cumpleaños';
  if (days === 1) return 'Mañana es tu cumpleaños';
  return `Tu cumpleaños es en ${days} días`;
}

export function birthdayText(month, day) {
  return `${day} de ${MONTHS[month - 1]}`;
}

/** "sábado 3 de enero" a partir de "2026-01-03" */
export function longDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${d} de ${MONTHS[m - 1]}`;
}

export function todayParts(now = new Date()) {
  return { day: now.getDate(), month: MONTHS[now.getMonth()], monthNumber: now.getMonth() + 1, year: now.getFullYear(), weekday: WEEKDAYS[now.getDay()] };
}

export function shortDate(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** "hace 8 minutos" a partir de una hora en milisegundos. */
export function timeAgo(then, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - then) / 60000));
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${plural(minutes, 'minuto', 'minutos')}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${plural(hours, 'hora', 'horas')}`;
  return `hace ${plural(Math.floor(hours / 24), 'día', 'días')}`;
}

const money = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const moneyText = (amount) => `$${money.format(amount)}`;

export function todayKey() {
  const t = todayParts();
  return `${t.year}-${t.monthNumber}-${t.day}`;
}

/* ------------------------------ Textos ------------------------------ */

export function searchable(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

export function bytesText(bytes) {
  if (bytes === null || bytes === undefined) return 'sin dato';
  if (bytes < 1048576) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

/**
 * Primer precio que aparezca en un texto libre como "$1,200 a $1,500" o "2 mil".
 * Si hay un signo de pesos manda ese número. Sin números devuelve null.
 */
export function priceNumber(text) {
  const amount = String.raw`(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(\s*mil\b)?`;
  const found = String(text ?? '').match(new RegExp(String.raw`\$\s*${amount}`, 'i')) ?? String(text ?? '').match(new RegExp(amount, 'i'));
  if (!found) return null;
  // El último separador solo es decimal si le siguen una o dos cifras.
  const [, whole, cents] = found[1].match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  const value = Number(`${whole.replace(/[.,]/g, '')}.${cents ?? 0}`) * (found[2] ? 1000 : 1);
  return Number.isFinite(value) ? value : null;
}

export function giftLabel(gift) {
  return gift.title || (gift.description ? gift.description.slice(0, 80) : '') || domainOf(gift.product_url) || 'Regalo con foto';
}

/* ------------------------- Enlace con llave -------------------------- */

const KEY_SLOT = 'libreta:llave';

/**
 * Lee ?llave= de la dirección (antes o después del #), la guarda solo durante
 * esta visita y limpia la barra para que no quede a la vista ni en el historial.
 */
export function captureFamilyKey() {
  const url = new URL(location.href);
  const [hashPath, hashQuery = ''] = url.hash.split('?');
  const hashParams = new URLSearchParams(hashQuery);
  const key = url.searchParams.get('llave') ?? hashParams.get('llave');
  if (key === null) return;

  if (key.trim()) {
    try { sessionStorage.setItem(KEY_SLOT, key.trim()); } catch { /* modo privado */ }
  }
  url.searchParams.delete('llave');
  hashParams.delete('llave');
  const rest = hashParams.toString();
  url.hash = (hashPath || '#/') + (rest ? `?${rest}` : '');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
}

export function storedFamilyKey() {
  try { return sessionStorage.getItem(KEY_SLOT) ?? ''; } catch { return ''; }
}

export function forgetFamilyKey() {
  try { sessionStorage.removeItem(KEY_SLOT); } catch { /* modo privado */ }
}

export function familyLink(code) {
  return `${location.origin}${location.pathname}#/?llave=${encodeURIComponent(code)}`;
}
