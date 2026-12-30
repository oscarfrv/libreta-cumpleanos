// La libreta cambia con el calendario: estación, papel del mes y luz de la hora.
// También arma la agenda para descargar o imprimir.

import { h } from './security.js';
import { monthSeal, ornament } from './icons.js';
import { MONTHS, capitalize } from './utils.js';

const SEASONS = ['winter', 'spring', 'summer', 'autumn'];

/** Estación del hemisferio norte, con los cambios del 21 de marzo, 21 de junio, 23 de septiembre y 21 de diciembre. */
export function seasonOf(date = new Date()) {
  const day = (date.getMonth() + 1) * 100 + date.getDate();
  return SEASONS[day >= 1221 || day < 321 ? 0 : day < 621 ? 1 : day < 923 ? 2 : 3];
}

export const isDaylight = (date = new Date()) => date.getHours() >= 7 && date.getHours() < 19;

export function applyCalendar(date = new Date()) {
  const root = document.documentElement;
  const keep = [...root.classList].filter((name) => !/^(season|month|light)-/.test(name));
  root.className = [...keep, `season-${seasonOf(date)}`, `month-${date.getMonth() + 1}`, `light-${isDaylight(date) ? 'day' : 'night'}`].join(' ');
}

export const seasonOrnament = (className = '') => ornament(seasonOf(), `season-mark ${className}`.trim());

/* ----------------------- Agenda para el celular --------------------- */

const pad = (n) => String(n).padStart(2, '0');
const escapeIcs = (text) => String(text).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

// El formato pide renglones de 75 bytes como máximo.
function fold(line) {
  const bytes = new TextEncoder();
  const out = [];
  let row = '';
  for (const char of line) {
    if (bytes.encode(row + char).length > 73) { out.push(row); row = ''; }
    row += char;
  }
  return [...out, row].join('\r\n ');
}

/** Un evento anual de todo el día por persona. El 29 de febrero pasa al 28 en años no bisiestos. */
export function buildCalendar(members, title, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const events = members.flatMap((m) => {
    const start = m.next_date.replace(/-/g, '');
    const [y, mo, d] = m.next_date.split('-').map(Number);
    const after = new Date(Date.UTC(y, mo - 1, d + 1));
    const end = `${after.getUTCFullYear()}${pad(after.getUTCMonth() + 1)}${pad(after.getUTCDate())}`;
    const rule = m.birth_month === 2 && m.birth_day === 29 ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'FREQ=YEARLY';
    return [
      'BEGIN:VEVENT', `UID:${m.id}@libreta-de-cumpleanos`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`, `RRULE:${rule}`,
      `SUMMARY:${escapeIcs(`Cumpleaños de ${m.label}`)}`,
      // birth_year solo llega si esa persona decidió mostrarlo.
      m.birth_year && `DESCRIPTION:${escapeIcs(`Nació en ${m.birth_year}`)}`,
      'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcs(`Falta una semana para el cumpleaños de ${m.label}`)}`,
      'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Libreta de cumpleanos//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcs(title)}`, ...events, 'END:VCALENDAR'].filter(Boolean).map(fold).join('\r\n') + '\r\n';
}

/** Arma una hoja limpia, abre el diálogo de impresión y la retira al terminar. */
export function printAgenda(members, title) {
  document.querySelector('.agenda-print')?.remove();
  const sheet = h('section', { class: 'agenda-print' },
    h('header', null, h('h1', null, title), h('p', null, 'Agenda de cumpleaños')),
    h('div', { class: 'agenda-print__months' }, MONTHS.map((name, i) => {
      const people = members.filter((m) => m.birth_month === i + 1).sort((a, b) => a.birth_day - b.birth_day);
      return h('section', null, h('h2', null, monthSeal(i + 1), capitalize(name)),
        people.length
          ? h('ul', null, people.map((m) => h('li', null, h('b', null, m.birth_day), h('span', null, m.label, m.birth_year ? h('small', null, ` ${m.birth_year}`) : null))))
          : h('p', null, 'Sin cumpleaños'));
    })));
  document.body.append(sheet);
  addEventListener('afterprint', () => sheet.remove(), { once: true });
  print();
}
