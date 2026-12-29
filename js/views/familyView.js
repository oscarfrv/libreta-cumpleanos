import { h } from '../security.js';
import { icon } from '../icons.js';
import { choice, emptyState, tabs } from '../ui.js';
import { getDirectory } from '../api.js';
import { MONTHS, capitalize, searchable, todayParts } from '../utils.js';
import { datesList } from './homeView.js';

let currentTab = 'dates';
let onlySoon = false;

export async function render() {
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
    h('header', { class: 'view-head' },
      h('h1', null, 'Familia'),
      h('p', null, 'Toca un nombre para ver su lista de regalos.')),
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
        onSelect: (id) => { currentTab = id; draw(); }
      })),
    results);
}

function almanac(members) {
  const now = todayParts().monthNumber;
  return h('div', { class: 'almanac' }, MONTHS.map((name, i) => {
    const people = members.filter((m) => m.birth_month === i + 1).sort((a, b) => a.birth_day - b.birth_day);
    return h('section', { class: 'almanac__month', dataset: { now: i + 1 === now ? 'yes' : undefined, empty: people.length ? undefined : 'yes' } },
      h('h3', null, people.length > 0 && h('i', { class: 'almanac__dot', 'aria-hidden': 'true' }), capitalize(name),
        i + 1 === now && h('small', null, 'Este mes')),
      people.length
        ? h('ul', null, people.map((m) => h('li', null, h('a', { href: `#/lista/${m.id}` }, h('b', null, m.birth_day), h('span', null, m.is_me ? `${m.label} (tú)` : m.label)))))
        : h('p', null, 'Sin cumpleaños'));
  }));
}
