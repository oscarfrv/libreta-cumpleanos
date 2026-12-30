import { h } from '../security.js';
import { icon, monthSeal } from '../icons.js';
import { button, chapter, choice, downloadFile, emptyState, foldPanel, tabs, toast } from '../ui.js';
import { getDirectory, getWishlist } from '../api.js';
import { turnPage } from '../motion.js';
import { buildCalendar, printAgenda, seasonOrnament } from '../seasons.js';
import { MONTHS, capitalize, searchable, todayParts } from '../utils.js';
import { datesList } from './homeView.js';

let currentTab = 'dates';
let onlySoon = false;

const LAST_KEY = 'libreta:ultima-persona';

/** Solo se guarda qué perfil se abrió, nada de lo que se vio ahí. */
export const rememberVisit = (id) => { try { localStorage.setItem(LAST_KEY, id); } catch { /* modo privado */ } };

function lastVisited(members) {
  let id = null;
  try { id = localStorage.getItem(LAST_KEY); } catch { return null; }
  if (!id) return null;
  const person = members.find((m) => m.id === id && !m.is_me);
  if (!person) localStorage.removeItem(LAST_KEY); // Ya no existe o ahora es mi propio perfil
  return person ? h('a', { class: 'last-visit', href: `#/lista/${person.id}` }, icon('undo'), h('span', null, 'Seguir con ', h('strong', null, person.label))) : null;
}

export async function render(ctx) {
  const { members } = await getDirectory();
  const soon = members.filter((m) => m.is_within_month);
  const results = h('div', { role: 'tabpanel', 'aria-label': 'Resultados' });
  const input = h('input', { class: 'field__input', type: 'search', placeholder: 'Buscar por nombre o apodo', 'aria-label': 'Buscar por nombre o apodo', enterkeyhint: 'search', autocomplete: 'off', onInput: () => draw() });

  function draw() {
    const query = searchable(input.value);
    const found = (onlySoon ? soon : members).filter((m) => searchable(`${m.label} ${m.first_name} ${m.last_name}`).includes(query));
    if (!found.length && !query) {
      results.replaceChildren(emptyState({ art: 'notebook', title: 'Nadie cumple años pronto', text: 'No hay cumpleaños en los próximos 31 días. Toca "Todos" para ver a la familia completa.' }));
      return;
    }
    if (!found.length) {
      results.replaceChildren(emptyState({ art: 'notebook', title: 'No encontramos a nadie', text: onlySoon
        ? `Ninguno de los próximos cumpleaños es de "${input.value.trim()}". Toca "Todos" para buscar en toda la familia.`
        : `Nadie de la familia aparece como "${input.value.trim()}". Prueba solo con el nombre.` }));
      return;
    }
    results.replaceChildren(currentTab === 'dates' ? datesList(found) : almanac(found));
  }
  draw();

  return h('div', null,
    h('header', { class: 'view-head' }, chapter('02', 'Familia'), seasonOrnament(),
      h('h1', null, 'Familia'),
      h('p', null, 'Toca un nombre para ver su lista de regalos.'),
      lastVisited(members)),
    h('div', { class: 'family-tools' },
      h('div', { class: 'family-tools__row' },
        h('div', { class: 'search' }, icon('search'), input),
        choice({
          label: 'A quién mostrar', selected: onlySoon ? 'soon' : 'all',
          items: [{ id: 'all', text: 'Todos' }, { id: 'soon', text: `Próximos 31 días (${soon.length})` }],
          onSelect: (id) => { onlySoon = id === 'soon'; draw(); }
        })),
      tabs({
        label: 'Forma de ver a la familia', selected: currentTab,
        items: [{ id: 'dates', text: 'Por cercanía' }, { id: 'almanac', text: 'Almanaque del año' }],
        onSelect: (id) => { currentTab = id; draw(); turnPage(results); }
      })),
    results,
    h('section', { class: 'agenda-tools' },
      h('div', null, h('h2', null, 'Llévate la agenda'), h('p', { class: 'small muted' }, 'Agrega los cumpleaños a Google Calendar o al calendario del iPhone, o pégalos en el refrigerador.')),
      h('div', { class: 'form__actions' },
        button('Descargar calendario (.ics)', { iconName: 'calendar', onClick: () => {
          downloadFile('cumpleanos-familia.ics', buildCalendar(members, ctx.config.site_title), 'text/calendar;charset=utf-8');
          toast('Calendario descargado');
        } }),
        button('Imprimir agenda', { iconName: 'print', onClick: () => printAgenda(members, ctx.config.site_title) }))),
    members.length > 1 && affinityPanel(members));
}

/* ----------------------- Mapa de afinidades ------------------------- */

const SHARED_KEYS = ['colors', 'stores', 'likes']; // Alergias y "no prefiero" nunca se comparan
const CONNECTORS = /[,;.\n/]+|\s+(?:y|e|o)\s+/;

/** "Café, plantas y novelas" -> gustos sueltos, comparables sin acentos ni mayúsculas. */
export function tasteTerms(preferences = {}) {
  const terms = new Map();
  for (const key of SHARED_KEYS) {
    for (const raw of String(preferences[key] ?? '').split(CONNECTORS)) {
      const text = raw.trim();
      if (text.length >= 3 && text.length <= 40) terms.set(searchable(text), text.toLowerCase());
    }
  }
  return terms;
}

export function sharedTastes(people) {
  const pairs = [];
  people.forEach((a, i) => people.slice(i + 1).forEach((b) => {
    const theirs = tasteTerms(b.preferences);
    const common = [...tasteTerms(a.preferences)].filter(([key]) => theirs.has(key)).map(([, text]) => text);
    if (common.length) pairs.push({ a, b, common });
  }));
  return pairs.sort((x, y) => y.common.length - x.common.length);
}

function affinityPanel(members) {
  const slot = h('div', null, h('p', { class: 'muted', role: 'status' }, 'Leyendo los gustos de cada quien...'));
  let loaded = false;
  return foldPanel({
    title: 'Quiénes comparten gustos', note: 'Una pista para regalos en común', className: 'affinity',
    onToggle: async (open) => {
      if (!open || loaded) return;
      loaded = true;
      try {
        const lists = await Promise.all(members.map((m) => getWishlist(m.id)));
        const people = lists.map(({ owner }) => ({ id: owner.id, label: owner.label, preferences: owner.preferences }));
        const pairs = sharedTastes(people);
        slot.replaceChildren(pairs.length ? affinityMap(pairs) : h('p', { class: 'muted' }, 'Todavía no hay coincidencias. Aparecen cuando dos personas escriben el mismo color, tienda o gusto en su perfil.'));
      } catch (error) {
        loaded = false;
        slot.replaceChildren(h('p', { class: 'muted' }, error.message ?? 'No pudimos leer los gustos. Cierra este panel y vuelve a abrirlo.'));
      }
    }
  }, slot);
}

const SVG = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, text) {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text) el.textContent = text;
  return el;
}

/** Nombres en óvalo unidos por hilos finos. La lista de abajo dice lo mismo con palabras. */
function affinityMap(pairs) {
  const people = [...new Map(pairs.flatMap(({ a, b }) => [[a.id, a], [b.id, b]])).values()].slice(0, 12);
  const spot = new Map(people.map((p, i) => {
    const angle = (i / people.length) * Math.PI * 2 - Math.PI / 2;
    return [p.id, { x: 180 + Math.cos(angle) * 118, y: 125 + Math.sin(angle) * 92 }];
  }));
  const svg = svgEl('svg', { viewBox: '0 0 360 250', class: 'affinity__map', 'aria-hidden': 'true' });
  for (const { a, b, common } of pairs) {
    const [from, to] = [spot.get(a.id), spot.get(b.id)];
    if (!from || !to) continue;
    svg.append(svgEl('path', { d: `M${from.x} ${from.y}Q180 125 ${to.x} ${to.y}`, class: 'affinity__thread', 'stroke-width': Math.min(2.6, 0.8 + common.length * 0.5) }));
  }
  for (const p of people) {
    const { x, y } = spot.get(p.id);
    const label = p.label.length > 13 ? `${p.label.slice(0, 12)}…` : p.label;
    svg.append(svgEl('circle', { cx: x, cy: y, r: 3.5, class: 'affinity__knot' }),
      svgEl('text', { x, y: y + (y < 125 ? -10 : 20), 'text-anchor': 'middle', class: 'affinity__name' }, label));
  }
  return h('div', null, svg, h('ul', { class: 'affinity__list' }, pairs.slice(0, 12).map(({ a, b, common }) =>
    h('li', null, h('strong', null, `${a.label} y ${b.label}`), h('span', null, common.join(', '))))));
}

/* ----------------------------- Almanaque ---------------------------- */

function almanac(members) {
  const now = todayParts().monthNumber;
  return h('div', { class: 'almanac' }, MONTHS.map((name, i) => {
    const people = members.filter((m) => m.birth_month === i + 1).sort((a, b) => a.birth_day - b.birth_day);
    return h('section', { class: 'almanac__month', dataset: { now: i + 1 === now ? 'yes' : undefined, empty: people.length ? undefined : 'yes' }, vars: { '--delay': `${i * 28}ms` } },
      h('h3', null, people.length > 0 && h('i', { class: 'almanac__dot', 'aria-hidden': 'true' }), capitalize(name), monthSeal(i + 1),
        i + 1 === now && h('small', null, 'Este mes')),
      people.length
        ? h('ul', null, people.map((m) => h('li', null, h('a', { href: `#/lista/${m.id}` }, h('b', null, m.birth_day), h('span', null, m.is_me ? `${m.label} (tú)` : m.label)))))
        : h('p', null, 'Sin cumpleaños'));
  }));
}
