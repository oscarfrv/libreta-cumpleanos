import { h, externalLink } from './security.js';
import { icon, ornament, waxBlob } from './icons.js';
import { AppError, translateError } from './supabaseClient.js';
import { MONTHS, PREFERENCES, PRIORITIES, capitalize, domainOf, giftLabel, isRealDate } from './utils.js';
import { EXPANSION_NOTICE, getImageUrl } from './api.js';
import { seasonOrnament } from './seasons.js';
import { motionAllowed, slideBookmark } from './motion.js';
import { play } from './sound.js';

const reducedMotion = () => !motionAllowed();
let nextId = 0;
const uid = (name) => `${name}-${++nextId}`;

/* ------------------------------ Botones ----------------------------- */

export function button(label, { variant = 'line', iconName, onClick, type = 'button', ...rest } = {}) {
  return h('button', { type, class: `btn btn--${variant}`, onClick, ...rest },
    iconName && icon(iconName), h('span', { class: 'btn__label' }, label));
}

export function linkButton(label, href, { variant = 'line', iconName } = {}) {
  return h('a', { class: `btn btn--${variant}`, href }, iconName && icon(iconName), h('span', { class: 'btn__label' }, label));
}

/** Ejecuta una acción, muestra que está en curso e informa si falla. */
export async function runBusy(btn, action) {
  if (btn.getAttribute('aria-busy') === 'true') return;
  btn.setAttribute('aria-busy', 'true');
  try {
    await action();
  } catch (error) {
    toast(translateError(error).message, 'error');
  } finally {
    btn.removeAttribute('aria-busy');
  }
}

/** Vuelve a pedir los datos a Supabase en ese momento. */
export function refreshButton(ctx) {
  return button('Actualizar', { variant: 'quiet', iconName: 'refresh', onClick: (event) => runBusy(event.currentTarget, () => ctx.sync()) });
}

/** Pareja de opciones excluyentes, en texto y sin cápsulas. */
export function choice({ label, items, selected, onSelect }) {
  const group = h('div', { class: 'choice', role: 'group', 'aria-label': label }, items.map(({ id, text }) =>
    h('button', {
      type: 'button', 'aria-pressed': String(id === selected),
      onClick: (event) => {
        for (const other of group.children) other.setAttribute('aria-pressed', String(other === event.currentTarget));
        onSelect(id);
      }
    }, text)));
  return group;
}

/* ---------------------------- Formularios --------------------------- */

export function field({ label, name, value, hint, optional, type = 'text', options, multiline, pin, pencil, ...attrs }) {
  const id = uid(name);
  const hintId = hint ? `${id}-hint` : null;
  const common = { id, name, class: `field__input${pin ? ' field__input--pin' : ''}`, 'aria-describedby': hintId, ...attrs };
  let control;
  if (options) {
    control = h('select', common, options.map(([v, text]) => h('option', { value: v }, text)));
    control.value = value ?? '';
  } else if (multiline) {
    control = h('textarea', { rows: 3, ...common, dataset: { pencil: pencil ? '' : undefined }, value: value ?? '' });
  } else if (pin) {
    control = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 4, pattern: '[0-9]*', ...common });
  } else {
    control = h('input', { type, ...common, value: value ?? '' });
  }
  return h('div', { class: 'field' },
    h('label', { class: 'field__label', for: id }, label, optional && h('span', { class: 'field__optional' }, ' (opcional)')),
    pin ? h('div', { class: 'pin' }, control, pinToggle(control)) : control,
    hint && h('p', { class: 'field__hint', id: hintId }, hint));
}

function pinToggle(input) {
  const toggle = h('button', { type: 'button', class: 'icon-btn pin__toggle' });
  const draw = () => {
    const hidden = input.type === 'password';
    toggle.setAttribute('aria-label', hidden ? 'Mostrar el PIN' : 'Ocultar el PIN');
    toggle.replaceChildren(icon(hidden ? 'eye' : 'eyeOff'));
  };
  toggle.addEventListener('click', () => { input.type = input.type === 'password' ? 'text' : 'password'; draw(); });
  draw();
  return toggle;
}

export function checkbox({ label, name, checked, hint }) {
  return h('label', { class: 'check' },
    h('input', { type: 'checkbox', name, checked }),
    h('span', { class: 'check__text' }, label, hint && h('small', null, hint)));
}

export function birthdayFields(person = {}) {
  return h('fieldset', { class: 'field' },
    h('legend', { class: 'field__label' }, 'Fecha de nacimiento'),
    h('div', { class: 'form__row form__row--date' },
      field({ label: 'Día', name: 'birth_day', value: person.birth_day, inputmode: 'numeric', maxlength: 2, autocomplete: 'bday-day', required: true }),
      field({ label: 'Mes', name: 'birth_month', value: person.birth_month, required: true, autocomplete: 'bday-month', options: [['', 'Elige'], ...MONTHS.map((m, i) => [i + 1, capitalize(m)])] }),
      field({ label: 'Año', name: 'birth_year', value: person.birth_year, inputmode: 'numeric', maxlength: 4, autocomplete: 'bday-year', placeholder: 'Opcional' })));
}

export function personFields(person) {
  return [
    h('div', { class: 'form__row' },
      field({ label: 'Nombre(s)', name: 'first_name', value: person.first_name, maxlength: 60, required: true, autocomplete: 'given-name' }),
      field({ label: 'Apellidos', name: 'last_name', value: person.last_name, maxlength: 80, required: true, autocomplete: 'family-name' })),
    field({ label: 'Apodo corto', name: 'display_name', value: person.display_name, maxlength: 40, optional: true, autocomplete: 'nickname' }),
    birthdayFields(person),
    checkbox({ label: 'Mostrar el año a la familia', name: 'show_birth_year', checked: person.show_birth_year, hint: 'Así verán también cuántos años cumples.' })
  ];
}

export function preferenceFields(preferences = {}) {
  const make = ({ key, label, wide }) => field({ label, name: `pref_${key}`, value: preferences[key], maxlength: 500, multiline: wide });
  return [
    h('div', { class: 'form__row' }, PREFERENCES.slice(0, 2).map(make)),
    h('div', { class: 'form__row' }, PREFERENCES.slice(2, 4).map(make)),
    ...PREFERENCES.slice(4).map(make)
  ];
}

/** Lee y revisa los datos de una persona desde un FormData. */
export function readPerson(data) {
  const text = (name) => String(data.get(name) ?? '').trim();
  const number = (name) => (text(name) === '' ? null : Number(text(name)));
  const person = {
    first_name: text('first_name'), last_name: text('last_name'), display_name: text('display_name') || null,
    birth_day: number('birth_day'), birth_month: number('birth_month'), birth_year: number('birth_year'),
    show_birth_year: data.has('show_birth_year'),
    preferences: Object.fromEntries(PREFERENCES.map(({ key }) => [key, text(`pref_${key}`)]).filter(([, v]) => v))
  };
  if (!person.first_name) throw new AppError('Escribe tu nombre.', 'first_name');
  if (!person.last_name) throw new AppError('Escribe tus apellidos.', 'last_name');
  if (!person.birth_day) throw new AppError('Escribe el día del cumpleaños.', 'birth_day');
  if (!person.birth_month) throw new AppError('Elige el mes del cumpleaños.', 'birth_month');
  if (person.birth_year !== null && !(person.birth_year >= 1900 && person.birth_year <= new Date().getFullYear())) {
    throw new AppError('Escribe el año con cuatro números, por ejemplo 1985.', 'birth_year');
  }
  if (!isRealDate(person.birth_day, person.birth_month, person.birth_year)) {
    throw new AppError('Esa fecha no existe. Revisa el día y el mes.', 'birth_day');
  }
  return person;
}

export function readPin(data, name, { required = false } = {}) {
  const pin = String(data.get(name) ?? '').trim();
  if (!pin && !required) return null;
  if (!/^[0-9]{4}$/.test(pin)) throw new AppError('El PIN debe tener 4 números.', name);
  return pin;
}

/**
 * Formulario con aviso de error arriba. Conserva lo escrito cuando algo falla y
 * señala el campo si el error trae su nombre en `kind`.
 */
export function form({ submitLabel, onSubmit, secondary, submitVariant = 'primary' }, ...children) {
  const alert = h('div', { class: 'form__alert', role: 'alert', tabindex: -1, hidden: true });
  const submit = button(submitLabel, { variant: submitVariant, type: 'submit' });
  const el = h('form', { class: 'form', novalidate: true, onInput: () => { el.dataset.dirty = 'yes'; } },
    alert, children, h('div', { class: 'form__actions' }, submit, secondary));

  el.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.getAttribute('aria-busy') === 'true') return;
    alert.hidden = true;
    el.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
    submit.setAttribute('aria-busy', 'true');
    try {
      await onSubmit(new FormData(el), el);
      delete el.dataset.dirty;
    } catch (raw) {
      const error = translateError(raw);
      alert.textContent = error.message;
      alert.hidden = false;
      const control = /^[a-z_]+$/.test(error.kind) ? el.elements.namedItem(error.kind) : null;
      if (control instanceof HTMLElement) {
        control.setAttribute('aria-invalid', 'true');
        control.focus();
      } else {
        alert.focus();
      }
      alert.scrollIntoView({ block: 'nearest' });
    } finally {
      submit.removeAttribute('aria-busy');
    }
  });
  return el;
}

/* ------------------------------- Hojas ------------------------------ */

const openSheets = new Set();
let quietClose = false; // Al cambiar de página, las hojas se cierran sin sonido

/** Modal en escritorio, hoja inferior en celular. <dialog> atiende foco y Escape. */
export function openSheet({ title, small, onClose }, ...content) {
  const titleId = uid('hoja');
  const body = h('div', { class: 'sheet__body' }, content);
  const head = h('header', { class: 'sheet__head' },
    h('h2', { id: titleId }, title),
    h('button', { type: 'button', class: 'icon-btn', dataset: { label: 'Cerrar' }, 'aria-label': 'Cerrar', onClick: () => dialog.close() }, icon('close')));
  const dialog = h('dialog', { class: `sheet${small ? ' sheet--small' : ''}`, 'aria-labelledby': titleId }, head, body);
  const isDirty = () => Boolean(dialog.querySelector('form[data-dirty]'));

  // Tocar fuera cierra, salvo que se vaya a perder algo escrito.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && !isDirty()) dialog.close();
  });
  dialog.addEventListener('close', () => {
    openSheets.delete(dialog);
    if (!quietClose) play('sheet');
    onClose?.();
    setTimeout(() => dialog.remove(), reducedMotion() ? 0 : 360);
  });
  enableDragToClose(dialog, head, isDirty);

  document.body.append(dialog);
  openSheets.add(dialog);
  dialog.showModal();
  return { dialog, body, close: () => dialog.close() };
}

export function closeAllSheets() {
  quietClose = true;
  for (const dialog of [...openSheets]) dialog.close();
  setTimeout(() => { quietClose = false; }, 50); // `close` se avisa un instante después
}

/** Foto en grande sobre la lista. Se cierra con Escape, con el botón o tocando fuera. */
export function openPhoto(gift) {
  const label = giftLabel(gift);
  const dialog = h('dialog', { class: 'lightbox', 'aria-label': `Foto de ${label}` });
  const figure = h('figure', { class: 'lightbox__figure' },
    h('div', { class: 'lightbox__mount' },
      h('span', { class: 'lightbox__board', 'aria-hidden': 'true' }),
      giftImage(gift, { className: 'lightbox__photo', eager: true, onFail: (img) => img.replaceWith(photoFallback(gift)) })),
    (gift.title || gift.description) && h('figcaption', null,
      gift.title && h('strong', null, gift.title),
      gift.description && h('p', null, gift.description)));
  dialog.append(
    h('button', { type: 'button', class: 'lightbox__close', 'aria-label': 'Cerrar la foto', onClick: () => dialog.close() }, icon('close'), h('span', null, 'Cerrar')),
    figure);
  dialog.addEventListener('click', (event) => { if (!event.target.closest('.lightbox__figure')) dialog.close(); });
  dialog.addEventListener('close', () => {
    openSheets.delete(dialog);
    setTimeout(() => dialog.remove(), reducedMotion() ? 0 : 240);
  });
  document.body.append(dialog);
  openSheets.add(dialog);
  dialog.showModal();
}

function enableDragToClose(dialog, handle, isDirty) {
  let startY = 0;
  let startTime = 0;
  let offset = 0;
  let active = false;

  handle.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button') || !matchMedia('(max-width: 43.99rem)').matches) return;
    active = true;
    startY = event.clientY;
    startTime = event.timeStamp;
    offset = 0;
    handle.setPointerCapture(event.pointerId);
    dialog.dataset.dragging = 'yes';
  });
  handle.addEventListener('pointermove', (event) => {
    if (!active) return;
    const delta = event.clientY - startY;
    // Hacia arriba, o con algo escrito, la hoja opone resistencia.
    offset = delta < 0 || isDirty() ? Math.sign(delta) * Math.sqrt(Math.abs(delta)) * 2 : delta;
    dialog.style.transform = `translateY(${offset}px)`;
  });
  const release = (event) => {
    if (!active) return;
    active = false;
    delete dialog.dataset.dragging;
    const speed = offset / Math.max(1, event.timeStamp - startTime);
    const shouldClose = event.type === 'pointerup' && !isDirty() && (offset > 130 || (offset > 24 && speed > 0.45));
    dialog.style.transform = '';
    if (shouldClose) dialog.close();
  };
  handle.addEventListener('pointerup', release);
  handle.addEventListener('pointercancel', release);
}

/** Confirmación. onConfirm se ejecuta con la hoja abierta; si falla, muestra el motivo. */
export function confirmSheet({ title, text, confirmLabel, danger, cancelLabel = 'Cancelar', lead, extra, onConfirm }) {
  const sheet = openSheet({ title, small: true },
    lead,
    [text].flat().map((t) => h('p', { class: 'muted' }, t)),
    form({
      submitLabel: confirmLabel,
      submitVariant: danger ? 'danger' : 'primary',
      secondary: button(cancelLabel, { variant: 'line', onClick: () => sheet.close() }),
      onSubmit: async (data) => {
        await onConfirm(data);
        sheet.close();
      }
    }, extra));
  return sheet;
}

/* ------------------------------ Avisos ------------------------------ */

export function toast(message, kind = 'ok') {
  const region = document.getElementById('toasts');
  const time = kind === 'error' ? 6000 : 3200;
  const item = h('div', { class: `toast toast--${kind}`, vars: { '--toast-time': `${time}ms` } },
    icon(kind === 'error' ? 'alert' : 'check'), h('span', null, message), h('i', { class: 'toast__time', 'aria-hidden': 'true' }));
  while (region.children.length >= 3) region.firstElementChild.remove();
  region.append(item);
  setTimeout(() => {
    item.dataset.leaving = 'yes';
    setTimeout(() => item.remove(), 260);
  }, time);
}

/** `gold` le pone el filo dorado de los cumpleaños cercanos y de las compras. */
export function seal({ num, unit, iconName, gold = false }) {
  return h('span', { class: `seal${gold ? ' seal--gold' : ''}`, 'aria-hidden': 'true' }, waxBlob(),
    h('span', { class: 'seal__text' },
      iconName ? icon(iconName) : [h('span', { class: 'seal__num', dataset: { odometer: '' } }, num), h('span', { class: 'seal__unit' }, unit)]));
}

export function countdownSeal(days) {
  return days === 0 ? seal({ iconName: 'gift', gold: true }) : seal({ num: days, gold: days <= 31, unit: days === 1 ? 'día' : 'días' });
}

/* ------------------------- Vacíos y esperas ------------------------- */

export function emptyState({ art = 'emptyBox', title, text, action }) {
  return h('div', { class: 'empty' }, seasonOrnament('empty__season'), ornament(art), h('h2', { dataset: { ink: '' } }, title), text && h('p', null, text), action);
}

/** Lugar de una sección que todavía no existe en la base de datos. */
export const expansionNotice = () => h('p', { class: 'later-note' }, icon('key'), h('span', null, `${EXPANSION_NOTICE}.`));

/** Dibuja una sección secundaria según cómo respondió: lista, por activar o con falla. */
export function sectionState(result, draw) {
  if (result.missing) return expansionNotice();
  if (result.error) return h('p', { class: 'later-note' }, icon('alert'), h('span', null, result.error.message));
  return draw(result.data);
}

/** Panel que se abre con su sujetador de latón. */
export function foldPanel({ title, note, open = false, flag, className = '', onToggle }, ...content) {
  const panel = h('details', { class: `fold fold--brass ${className}`.trim(), open },
    h('summary', null, fastener(), h('span', { class: 'fold__title' }, title, note && h('small', null, note)), flag, icon('down')),
    h('div', { class: 'fold__body' }, content));
  if (onToggle) panel.addEventListener('toggle', () => onToggle(panel.open));
  return syncFold(panel);
}

export const fastener = () => ornament('fastener', 'brass-fastener');

/** El estado abierto se anuncia también con aria-expanded, que mueve el sujetador. */
export function syncFold(panel) {
  const summary = panel.querySelector('summary');
  const sync = () => summary.setAttribute('aria-expanded', String(panel.open));
  panel.addEventListener('toggle', sync);
  sync();
  return panel;
}

/** Número de capítulo de cada página. */
export const chapter = (num, name) => h('p', { class: 'editorial-chapter-num' }, h('span', { class: 'num' }, num), ` · ${name}`);

export function errorState(error, onRetry) {
  return h('div', { class: 'empty', role: 'alert' },
    ornament('emptyBox'),
    h('h2', null, error.kind === 'network' ? 'Se cortó la conexión' : 'No pudimos abrir esta página'),
    h('p', null, error.message),
    button('Reintentar', { variant: 'primary', iconName: 'refresh', onClick: onRetry }));
}

export function skeleton(kind = 'lines') {
  const bars = kind === 'cards'
    ? h('div', { class: 'skeleton__cards' }, Array.from({ length: 6 }, () => h('span')))
    : Array.from({ length: 5 }, (_, i) => h('span', { class: `skeleton__line${i % 2 ? ' skeleton__line--short' : ''}` }));
  return h('div', { class: 'skeleton', role: 'status' },
    h('p', { class: 'visually-hidden' }, 'Cargando'), h('span', { class: 'skeleton__title' }), bars);
}

/** Pestañas accesibles: flechas para moverse, un solo tabulador para entrar. */
export function tabs({ label, items, selected, onSelect }) {
  const mark = (animate) => slideBookmark(`tabs:${label}`, animate ? list.querySelector('[aria-selected="true"]') : null, '::after');
  const list = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label });
  const select = (id, focus) => {
    mark(true); // Guarda desde dónde sale el separador
    for (const tab of list.children) {
      const on = tab.dataset.id === id;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    }
    mark(true);
    onSelect(id);
  };
  items.forEach(({ id, text }) => list.append(h('button', {
    type: 'button', role: 'tab', dataset: { id }, 'aria-selected': String(id === selected),
    tabindex: id === selected ? 0 : -1, onClick: () => select(id)
  }, text)));
  list.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const all = [...list.children];
    const index = all.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    select(all[(index + step + all.length) % all.length].dataset.id, true);
  });
  return list;
}

/* ----------------------------- Imágenes ----------------------------- */

/** <img> que resuelve fotos privadas o externas y avisa si no se pueden cargar. */
export function giftImage(gift, { className, onFail, eager = false } = {}) {
  const img = h('img', { class: className, alt: gift.title ? `Foto de ${gift.title}` : 'Foto del regalo', loading: eager ? 'eager' : 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', dataset: { loading: 'yes' } });
  img.addEventListener('load', () => delete img.dataset.loading);
  // Si falla la foto subida se intenta con la externa, y si no hay, el dibujo.
  let external = gift.image_path ? gift.image_url : null;
  const fail = () => {
    if (external) {
      const url = external;
      external = null;
      setSource(img, url, fail);
    } else onFail?.(img);
  };
  img.addEventListener('error', fail);
  if (gift.image_path) getImageUrl(gift.image_path).then((url) => (url ? setSource(img, url, fail) : fail()), fail);
  else setSource(img, gift.image_url, fail);
  return img;
}

/** Lo que se ve cuando una foto no carga: nunca el ícono roto del navegador. */
export function photoFallback(gift, { small = false } = {}) {
  if (small) return h('span', { class: 'photo-fallback photo-fallback--small', role: 'img', 'aria-label': 'Sin foto disponible' }, icon('gift'));
  return h('div', { class: 'photo-fallback' }, icon('gift'), h('span', null, 'No se pudo cargar la imagen'),
    gift.image_url && externalLink(gift.image_url, { class: 'btn btn--quiet' }, icon('open'), h('span', { class: 'btn__label' }, 'Ver la imagen original')));
}

function setSource(img, url, fail) {
  if (/^https?:\/\//i.test(url ?? '')) img.src = url;
  else fail();
}

/* ------------------------- Tarjetas de regalo ----------------------- */

/** El papel depende de lo que traiga el regalo. */
export function giftKind(gift) {
  if (gift.image_path || gift.image_url) return 'polaroid';
  if (gift.title || gift.store_name || gift.price_range) return 'tag';
  if (gift.product_url && !gift.description) return 'receipt';
  if (gift.description && !gift.product_url) return 'note';
  return 'tag';
}

// Un número estable por regalo: la misma tarjeta siempre queda igual.
function variation(id) {
  let sum = 0;
  for (const c of String(id)) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
  return sum;
}

export function giftCard(gift, { actions = [], aside, index = 0 } = {}) {
  const kind = giftKind(gift);
  const seed = variation(gift.id);
  const label = giftLabel(gift);
  const meta = [gift.store_name, gift.price_range].filter(Boolean).join(', ');
  const hasText = gift.title || gift.description || meta;
  const link = gift.product_url && externalLink(gift.product_url, { class: 'btn btn--quiet', 'aria-label': `Abrir enlace de ${label} en otra pestaña` },
    icon('open'), h('span', { class: 'btn__label' }, 'Abrir enlace'));

  const body = h('div', { class: 'gift__body' },
    kind === 'receipt' ? h('h3', { class: 'gift__domain' }, domainOf(gift.product_url))
      : gift.title ? h('h3', { class: 'gift__title' }, gift.title)
        : h('h3', { class: 'visually-hidden' }, label),
    gift.priority && h('p', { class: 'gift__priority' }, ornament('star'), PRIORITIES[gift.priority]),
    meta && h('p', { class: 'gift__meta' }, meta),
    gift.description && h('p', { class: 'gift__desc' }, gift.description),
    link && gift.product_url && kind !== 'receipt' && !gift.store_name && h('p', { class: 'gift__meta' }, domainOf(gift.product_url)),
    aside && h('p', { class: 'gift__aside' }, aside),
    (link || actions.length > 0) && h('div', { class: 'gift__actions' }, actions, link));

  // Tres capas: .gift entra y sale, .gift__sway se inclina o se mece, .gift__card responde al toque.
  const inner = h('div', { class: 'gift__card' });
  const card = h('article', {
    class: `gift gift--${kind}${kind === 'polaroid' && !hasText ? ' gift--photo-only' : ''}${gift.priority === 'imprescindible' ? ' gift--must' : ''}`,
    dataset: { id: gift.id, tone: ['plain', 'kraft', 'pine'][seed % 3] },
    // Los retrasos se acortan: la lista entra como una ola, no como una fila.
    vars: { '--tilt': `${((seed % 17) / 10 - 0.8).toFixed(1)}deg`, '--delay': `${Math.round(150 * (1 - 0.7 ** Math.min(index, 8)))}ms` }
  }, h('div', { class: 'gift__sway', dataset: { tilt: kind === 'polaroid' ? '' : undefined } }, inner));

  if (kind === 'polaroid') {
    const photo = h('div', { class: 'gift__photo' });
    photo.append(h('button', { type: 'button', class: 'gift__zoom', 'aria-label': `Ampliar la foto de ${label}`, onClick: () => openPhoto(gift) },
      giftImage(gift, { onFail: () => photo.replaceChildren(photoFallback(gift)) }),
      h('span', { class: 'gift__zoom-mark', 'aria-hidden': 'true' }, icon('expand'))));
    inner.append(
      h('span', { class: 'gift__board', 'aria-hidden': 'true' }),
      h('span', { class: `gift__tape washi washi--${['pine', 'wax', 'slate', 'brass'][seed % 4]}`, 'aria-hidden': 'true' }),
      h('div', { class: 'gift__sheet' }, photo, body));
  } else {
    const sheet = h('div', { class: `gift__sheet${kind === 'note' ? ' tx-ruled' : ''}` }, body);
    if (kind === 'tag') inner.append(ornament('cord', 'gift__cord'));
    inner.append(sheet);
  }
  return card;
}

/** Retira una tarjeta: 'fold' se dobla (compra), 'up' sale hacia arriba (deshacer). */
export function dismissCard(card, way = 'fold') {
  return new Promise((resolve) => {
    card.dataset.leaving = way;
    setTimeout(() => { card.remove(); resolve(); }, reducedMotion() ? 0 : 320);
  });
}

/* ------------------------- Portapapeles y archivos ------------------ */

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copiado');
    return true;
  } catch {
    toast('No se pudo copiar. Mantén presionado el texto para copiarlo a mano.', 'error');
    return false;
  }
}

export function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
