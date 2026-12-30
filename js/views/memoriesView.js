// Recuerdos: la historia de cada cumpleaños y las cartas que esperan su día.
// Vive aparte de las listas para no mezclar festejos pasados con regalos por comprar.

import { h } from '../security.js';
import { icon, monthSeal, ornament } from '../icons.js';
import {
  button, chapter, confirmSheet, emptyState, field, form, giftImage, linkButton, openPhoto, openSheet, photoFallback, sectionState, tabs, toast
} from '../ui.js';
import { AppError, translateError } from '../supabaseClient.js';
import { compressImage } from '../imageCompressor.js';
import {
  deleteBirthdayLetter, deleteBirthdayMemory, getBirthdayHistory, getDeliveredLetters, getDirectory, getMySentLetters, optional,
  saveBirthdayLetter, saveBirthdayMemory
} from '../api.js';
import { birthdayText, bytesText, longDate } from '../utils.js';
import { seasonOrnament } from '../seasons.js';
import { turnPage } from '../motion.js';
import { play } from '../sound.js';
import { saved } from './secretTools.js';

let currentTab = 'history';

export async function render(ctx, personId) {
  const { members } = await getDirectory();
  return personId ? personPage(ctx, members, personId) : indexPage(ctx, members);
}

/* ------------------------------ Portada ----------------------------- */

async function indexPage(ctx, members) {
  const [mine, sent] = await Promise.all([optional(getDeliveredLetters()), optional(getMySentLetters())]);
  const panel = h('div', { class: 'memories__panel', role: 'tabpanel', 'aria-label': 'Recuerdos' });
  const draw = () => panel.replaceChildren(currentTab === 'history' ? peopleIndex(members) : lettersPage(ctx, members, mine, sent));
  draw();

  return h('div', { class: 'memories' },
    h('header', { class: 'view-head' }, chapter('05', 'Recuerdos'), seasonOrnament(),
      h('h1', null, 'Recuerdos'),
      h('p', null, 'Lo que vivieron en cada cumpleaños y las cartas que esperan su día.')),
    tabs({
      label: 'Secciones de recuerdos', selected: currentTab,
      items: [{ id: 'history', text: 'Cumpleaños pasados' }, { id: 'letters', text: 'Cartas selladas' }],
      onSelect: (id) => { currentTab = id; draw(); turnPage(panel); }
    }),
    panel);
}

const peopleIndex = (members) => h('div', null,
  h('p', { class: 'muted' }, 'Elige a alguien para ver su historia o agregar un recuerdo.'),
  h('ul', { class: 'dates' }, members.map((m) => h('li', null, h('a', { class: 'dates__row', href: `#/recuerdos/${m.id}` },
    h('span', { class: 'dates__when' }, monthSeal(m.birth_month)),
    h('span', { class: 'dates__name' }, h('span', null, m.is_me ? `${m.label} (tú)` : m.label), h('small', null, birthdayText(m.birth_month, m.birth_day))),
    icon('forward'))))));

/* -------------------------- Historia de alguien --------------------- */

async function personPage(ctx, members, personId) {
  const person = members.find((m) => m.id === personId);
  if (!person) throw new AppError('No encontramos a esa persona.', 'not_found');
  const history = await optional(getBirthdayHistory(personId));
  const add = () => openMemoryForm(ctx, person);

  return h('div', { class: 'memories' },
    h('div', { class: 'list-bar' }, h('a', { class: 'back-link', href: '#/recuerdos' }, icon('back'), 'Recuerdos'),
      h('a', { class: 'back-link', href: `#/lista/${person.id}` }, icon('gift'), person.is_me ? 'Mi lista' : 'Su lista')),
    h('header', { class: 'view-head' }, chapter('05', 'Recuerdos'),
      h('h1', null, `Cumpleaños de ${person.label}`),
      h('p', null, birthdayText(person.birth_month, person.birth_day)),
      history.data && button('Agregar recuerdo', { variant: 'primary', iconName: 'memory', onClick: add })),
    sectionState(history, (memories) => (memories.length ? timeline(ctx, person, memories) : emptyState({
      art: 'notebook', title: 'Esta historia está por escribirse',
      text: 'Agrega una foto, una anécdota o lo que comieron ese día. Lo verá toda la familia.',
      action: button('Agregar el primer recuerdo', { variant: 'primary', iconName: 'memory', onClick: add })
    }))));
}

function timeline(ctx, person, memories) {
  const years = new Map();
  for (const memory of memories) years.set(memory.year, [...(years.get(memory.year) ?? []), memory]);
  return h('ol', { class: 'timeline' }, [...years].map(([year, list]) => h('li', { class: 'timeline__year' },
    h('h2', { class: 'num' }, year),
    h('div', { class: 'timeline__list' }, list.map((memory) => memoryCard(ctx, person, memory))))));
}

function memoryCard(ctx, person, memory) {
  const photo = memory.image_path && h('div', { class: 'memory__photo' });
  if (photo) {
    photo.append(h('button', { type: 'button', class: 'gift__zoom', 'aria-label': `Ampliar la foto de ${memory.title}`, onClick: () => openPhoto({ ...memory, description: memory.body }) },
      giftImage(memory, { onFail: () => photo.replaceChildren(photoFallback(memory)) })));
  }
  return h('article', { class: 'memory' }, photo,
    h('div', { class: 'memory__text' },
      h('h3', null, memory.title),
      memory.body && h('p', null, memory.body),
      h('p', { class: 'small muted' }, `Lo escribió ${memory.author_label}`),
      memory.can_edit && h('div', { class: 'form__actions' },
        button('Editar', { variant: 'quiet', iconName: 'edit', 'aria-label': `Editar ${memory.title}`, onClick: () => openMemoryForm(ctx, person, memory) }),
        button('Borrar', { variant: 'quiet', iconName: 'trash', 'aria-label': `Borrar ${memory.title}`, onClick: () => confirmSheet({
          title: 'Borrar este recuerdo', text: `"${memory.title}" y su foto dejarán de verse para toda la familia. No se puede deshacer.`,
          confirmLabel: 'Borrar recuerdo', danger: true,
          onConfirm: async () => { await deleteBirthdayMemory(memory.id); toast('Recuerdo borrado'); await ctx.refresh(); }
        }) }))));
}

function openMemoryForm(ctx, person, memory = {}) {
  let picked = null;
  let working = null;
  let kept = memory.image_path ?? null;
  let url = null;
  const release = () => { if (url) URL.revokeObjectURL(url); url = null; };
  const picker = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', tabindex: -1, 'aria-hidden': 'true', onChange: () => picker.files[0] && usePhoto(picker.files[0]) });
  const slot = h('div', { class: 'field' });

  async function usePhoto(file) {
    el.dataset.dirty = 'yes';
    const job = compressImage(file);
    working = job;
    draw();
    try {
      const result = await job;
      if (working === job) picked = result;
    } catch (error) {
      if (working === job) toast(translateError(error).message, 'error');
    } finally {
      if (working === job) { working = null; picker.value = ''; draw(); }
    }
  }

  function draw() {
    release();
    let image = null;
    if (picked) {
      url = URL.createObjectURL(picked.blob);
      image = h('span', { class: 'photo-develop' }, h('img', { class: 'photo-preview', src: url, alt: 'Vista previa de la foto' }));
    } else if (kept) image = giftImage({ image_path: kept, title: memory.title }, { className: 'photo-preview', eager: true, onFail: (img) => img.replaceWith(photoFallback({})) });
    slot.replaceChildren(h('span', { class: 'field__label' }, 'Foto', h('span', { class: 'field__optional' }, ' (opcional)')), working ? '' : image ?? '',
      h('p', { class: 'field__hint', role: 'status' }, working ? 'Preparando la foto...' : picked ? `Lista para subir · ~${bytesText(picked.blob.size)}` : ''),
      h('div', { class: 'form__actions' },
        button(image || working ? 'Cambiar foto' : 'Subir una foto', { iconName: 'camera', onClick: () => picker.click() }),
        (image || working) && button('Quitar foto', { variant: 'quiet', iconName: 'trash', onClick: () => { picked = null; working = null; kept = null; draw(); } })), picker);
  }

  const lastYear = Number(person.next_date.slice(0, 4)) - (person.days_until === 0 ? 0 : 1);
  const el = form({
    submitLabel: memory.id ? 'Guardar cambios' : 'Guardar recuerdo',
    onSubmit: async (data) => {
      if (working) await working;
      const year = Number(data.get('year'));
      const title = String(data.get('title') ?? '').trim();
      if (!Number.isInteger(year) || year < 1900 || year > lastYear) throw new AppError(`Escribe un año entre 1900 y ${lastYear}.`, 'year');
      if (!title) throw new AppError('Ponle un título al recuerdo.', 'title');
      await saveBirthdayMemory({
        id: memory.id, year, title, body: String(data.get('body') ?? '').trim(), image_path: kept,
        author_id: ctx.session.profile.id
      }, person.id, picked);
      saved(memory.id ? 'Cambios guardados' : 'Recuerdo guardado', el);
      sheet.close();
      await ctx.refresh();
    }
  },
    field({ label: '¿De qué año es?', name: 'year', value: memory.year ?? lastYear, inputmode: 'numeric', maxlength: 4 }),
    field({ label: 'Título', name: 'title', value: memory.title, maxlength: 160, placeholder: 'La comida en casa de la abuela' }),
    field({ label: '¿Qué pasó?', name: 'body', value: memory.body, multiline: true, pencil: true, optional: true, maxlength: 2000 }), slot);
  draw();
  const sheet = openSheet({ title: memory.id ? 'Editar recuerdo' : 'Agregar recuerdo', onClose: release },
    h('p', { class: 'muted' }, 'Lo verá toda la familia, también quien cumplió años.'), el);
}

/* ------------------------------- Cartas ----------------------------- */

function lettersPage(ctx, members, mine, sent) {
  if (sent.missing) return sectionState(sent, () => null);
  const others = members.filter((m) => !m.is_me);
  return h('div', { class: 'letters' },
    h('section', null,
      h('div', { class: 'section__head' }, h('h2', null, 'Cartas para ti')),
      sectionState(mine, (letters) => (letters.length ? letterEnvelopes(letters)
        : h('p', { class: 'muted' }, 'Aquí aparecerán tus cartas el día de tu cumpleaños.')))),
    h('section', null,
      h('div', { class: 'section__head' }, h('h2', null, 'Cartas que escribiste')),
      h('p', { class: 'muted' }, 'Cada carta queda sellada hasta el cumpleaños de esa persona. Antes de ese día no puede leerla ni saber que existe.'),
      others.length > 0 && button('Escribir una carta', { variant: 'primary', iconName: 'letter', onClick: () => openLetterForm(ctx, others) }),
      sectionState(sent, (letters) => h('div', { class: 'letters__sent' }, letters.map((letter) => h('article', { class: 'letter-row' },
        ornament('envelope'),
        h('div', null,
          h('h3', null, letter.title || `Carta para ${letter.target_label}`),
          h('p', { class: 'small muted' }, letter.is_sealed ? `Para ${letter.target_label}. Se abre el ${longDate(letter.delivery_date)}` : `Para ${letter.target_label}. Entregada el ${longDate(letter.delivery_date)}`),
          letter.is_sealed && h('div', { class: 'form__actions' },
            button('Editar', { variant: 'quiet', iconName: 'edit', 'aria-label': `Editar la carta para ${letter.target_label}`, onClick: () => openLetterForm(ctx, others, letter) }),
            button('Borrar', { variant: 'quiet', iconName: 'trash', 'aria-label': `Borrar la carta para ${letter.target_label}`, onClick: () => confirmSheet({
              title: 'Borrar esta carta', text: `${letter.target_label} ya no la recibirá en su cumpleaños. No se puede deshacer.`, confirmLabel: 'Borrar carta', danger: true,
              onConfirm: async () => { await deleteBirthdayLetter(letter.id); toast('Carta borrada'); await ctx.refresh(); }
            }) })))))))));
}

export function openLetterForm(ctx, others, letter = {}) {
  const el = form({
    submitLabel: letter.id ? 'Guardar cambios' : 'Sellar carta',
    onSubmit: async (data) => {
      const targetId = letter.target_id ?? String(data.get('target') ?? '');
      const body = String(data.get('body') ?? '').trim();
      if (!targetId) throw new AppError('Elige para quién es la carta.', 'target');
      if (!body) throw new AppError('Escribe la carta antes de sellarla.', 'body');
      await saveBirthdayLetter({ id: letter.id, targetId, title: String(data.get('title') ?? '').trim(), body });
      saved(letter.id ? 'Carta actualizada' : 'Carta sellada', el);
      sheet.close();
      await ctx.refresh();
    }
  },
    !letter.id && field({ label: 'Para', name: 'target', value: others.length === 1 ? others[0].id : '', options: [['', 'Elige a alguien'], ...others.map((m) => [m.id, `${m.label}, ${birthdayText(m.birth_month, m.birth_day)}`])] }),
    field({ label: 'Título', name: 'title', value: letter.title, optional: true, maxlength: 160 }),
    field({ label: 'Tu carta', name: 'body', value: letter.body, multiline: true, pencil: true, rows: 9, maxlength: 4000 }));
  const sheet = openSheet({ title: letter.id ? 'Editar carta' : 'Escribir una carta' },
    h('p', { class: 'muted' }, 'Se abre sola el día de su cumpleaños. Si hoy es el día, la recibe de inmediato.'), el);
}

/** Sobres numerados. Se usan aquí y en Inicio el día del cumpleaños. */
export function letterEnvelopes(letters) {
  return h('div', { class: 'envelopes' }, letters.map((letter, i) => {
    const toggle = h('button', {
      type: 'button', class: 'envelope', 'aria-expanded': 'false',
      onClick: () => {
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', String(open));
        sheet.hidden = !open;
        if (open) play('paper');
      }
    }, h('span', { class: 'envelope__flap', 'aria-hidden': 'true' }), h('span', { class: 'envelope__num num' }, i + 1),
      h('span', { class: 'envelope__text' }, h('span', { class: 'hand' }, `De: ${letter.author_label}`), h('small', null, letter.year)));
    const sheet = h('div', { class: 'envelope__letter tx-ruled', hidden: true },
      letter.title && h('h3', null, letter.title), h('p', null, letter.body), h('p', { class: 'hand' }, letter.author_label));
    return h('div', { class: 'envelopes__item' }, toggle, sheet);
  }));
}

export const memoriesLink = (person) => linkButton(person.is_me ? 'Mis recuerdos' : 'Ver sus recuerdos', `#/recuerdos/${person.id}`, { variant: 'quiet', iconName: 'memory' });
