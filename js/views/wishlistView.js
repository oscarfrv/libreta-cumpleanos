import { h, safeHttpUrl } from '../security.js';
import { icon } from '../icons.js';
import {
  button, checkbox, confirmSheet, countdownSeal, dismissCard, emptyState, field, form, giftCard, giftImage,
  openSheet, photoFallback, refreshButton, runBusy, stampSeal, toast
} from '../ui.js';
import { AppError, translateError } from '../supabaseClient.js';
import { compressImage } from '../imageCompressor.js';
import {
  addSecretNote, archiveGift, deleteSecretNote, getSecretNotes, getWishlist, markGiftPurchased, markGiftReceived, saveGift
} from '../api.js';
import { PREFERENCES, PRIORITIES, birthdayText, bytesText, countdown, giftLabel, ownCountdown, priceNumber, shortDate } from '../utils.js';
import { paperConfetti } from '../confetti.js';

// Lo que cada quien dejó abierto o elegido, para no perderlo cuando la lista se actualiza.
const views = new Map();
const viewOf = (ownerId, defaults) => {
  if (!views.has(ownerId)) views.set(ownerId, { filter: 'all', ...defaults });
  return views.get(ownerId);
};

export async function render(ctx, ownerId) {
  const isMine = ownerId === ctx.session.profile.id;
  const [list, notes] = await Promise.all([getWishlist(ownerId), isMine ? null : getSecretNotes(ownerId)]);
  return list.is_mine ? myList(ctx, list) : theirList(ctx, list, notes ?? []);
}

/* ------------------------------ Mi lista ---------------------------- */

function myList(ctx, { owner, gifts }) {
  const active = gifts.filter((g) => !g.is_archived);
  const archived = gifts.filter((g) => g.is_archived);
  const add = () => openGiftForm({ ownerId: owner.id, onSaved: () => ctx.refresh() });

  return h('div', null,
    h('header', { class: 'list-head' },
      h('div', { class: 'list-head__name' },
        h('div', null,
          h('span', { class: 'hand' }, `Para: ${owner.label}`),
          h('h1', null, 'Mi lista'),
          h('p', { class: 'list-head__when' }, `${ownCountdown(owner.days_until)}.`)),
        owner.is_within_month && countdownSeal(owner.days_until)),
      h('p', { class: 'hint' }, 'Tu familia ve esta lista. Si alguien ya te compró algo, aquí no se nota: así sigue siendo sorpresa.'),
      h('div', { class: 'form__actions' }, button('Agregar regalo', { variant: 'primary', iconName: 'plus', onClick: add }), refreshButton(ctx))),
    active.length
      ? giftBoard(viewOf(owner.id, { sort: 'recent' }), active, (gift, index) => giftCard(gift, {
        index,
        aside: gift.allow_multiple && 'Se puede repetir',
        actions: [
          button('Editar', { variant: 'quiet', iconName: 'edit', 'aria-label': `Editar ${giftLabel(gift)}`, onClick: () => openGiftForm({ gift, ownerId: owner.id, onSaved: () => ctx.refresh() }) }),
          button('Ya lo recibí', { variant: 'quiet', iconName: 'archive', 'aria-label': `Ya recibí ${giftLabel(gift)}`, onClick: () => confirmReceived(ctx, gift) }),
          button('Quitar', { variant: 'quiet', iconName: 'trash', 'aria-label': `Quitar ${giftLabel(gift)}`, onClick: () => confirmRemove(ctx, gift) })
        ]
      }))
      : emptyState({
        art: 'box', title: 'Tu lista está en blanco',
        text: 'Una foto, un enlace o dos palabras bastan. Puedes agregar y quitar cosas todo el año.',
        action: button('Agregar mi primer regalo', { variant: 'primary', iconName: 'plus', onClick: add })
      }),
    archived.length > 0 && archivedList(ctx, archived));
}

/* ------------------------- Filtros y orden -------------------------- */

const FILTERS = [
  ['all', 'Todos', () => true],
  ['must', 'Imprescindibles', (g) => g.priority === 'imprescindible'],
  ['link', 'Con enlace', (g) => Boolean(g.product_url)],
  ['repeat', 'Repetibles', (g) => g.allow_multiple]
];

const PRIORITY_ORDER = Object.keys(PRIORITIES);
const rank = (gift) => (PRIORITY_ORDER.indexOf(gift.priority) + PRIORITY_ORDER.length + 1) % (PRIORITY_ORDER.length + 1);
const newest = (a, b) => String(b.created_at).localeCompare(String(a.created_at));
const SORTS = {
  priority: ['Prioridad', (a, b) => rank(a) - rank(b) || newest(a, b)],
  recent: ['Más recientes', newest],
  // Los que no tienen precio van al final.
  price: ['Menor precio', (a, b) => (priceNumber(a.price_range) ?? Infinity) - (priceNumber(b.price_range) ?? Infinity) || newest(a, b)]
};

/** Tablero de regalos con sus controles. Las tarjetas se crean una vez y solo cambian de lugar. */
function giftBoard(view, gifts, makeCard) {
  const cards = new Map();
  const grid = h('div', { class: 'gifts' });
  const count = h('p', { class: 'gift-tools__count', role: 'status' });
  const filters = FILTERS.map(([id, text, test]) => ({ id, text, test, total: gifts.filter(test).length }))
    .filter(({ id, total }) => id !== 'repeat' || total > 0);
  if (!filters.some((f) => f.id === view.filter && f.total)) view.filter = 'all';

  const draw = () => {
    const shown = gifts.filter(filters.find((f) => f.id === view.filter).test).sort(SORTS[view.sort][1]);
    shown.forEach((gift, index) => { if (!cards.has(gift.id)) cards.set(gift.id, makeCard(gift, index)); });
    grid.replaceChildren(...shown.map((gift) => cards.get(gift.id)));
    count.textContent = shown.length < gifts.length ? `Viendo ${shown.length} de ${gifts.length}` : '';
  };
  draw();
  if (gifts.length < 2) return grid;

  const pick = (key) => (event) => {
    view[key] = event.target.value;
    grid.classList.add('gifts--still'); // Reordenar no repite la animación de entrada
    draw();
  };
  const filter = field({ label: 'Mostrar', name: 'filter', options: filters.map((f) => [f.id, f.id === 'all' ? f.text : `${f.text} (${f.total})`]), value: view.filter, onChange: pick('filter') });
  filters.forEach((f, i) => { filter.querySelector('select').options[i].disabled = !f.total; });
  return h('div', null,
    h('div', { class: 'gift-tools' }, filter,
      field({ label: 'Ordenar por', name: 'sort', options: Object.entries(SORTS).map(([id, [text]]) => [id, text]), value: view.sort, onChange: pick('sort') }),
      count),
    grid);
}

function archivedList(ctx, gifts) {
  return h('details', { class: 'fold archive' },
    h('summary', null, h('span', null, `Recibidos y quitados (${gifts.length})`), icon('down')),
    h('div', { class: 'fold__body' }, gifts.map((gift) => h('div', { class: 'archive__row' },
      h('div', null, giftLabel(gift),
        h('p', { class: 'small muted' }, gift.received_at ? `Recibido el ${shortDate(gift.received_at)}` : `Quitado el ${shortDate(gift.archived_at)}`)),
      button('Devolver a la lista', {
        variant: 'quiet', iconName: 'undo', 'aria-label': `Devolver ${giftLabel(gift)} a la lista`,
        onClick: (event) => runBusy(event.currentTarget, async () => { await archiveGift(gift.id, true); await ctx.refresh(); })
      })))));
}

function confirmReceived(ctx, gift) {
  confirmSheet({
    title: '¿Ya lo recibiste?',
    text: `"${giftLabel(gift)}" saldrá de tu lista y quedará guardado en Recibidos.`,
    confirmLabel: 'Sí, ya lo tengo',
    onConfirm: async () => { await markGiftReceived(gift.id); toast('Guardado en Recibidos'); await ctx.refresh(); }
  });
}

function confirmRemove(ctx, gift) {
  confirmSheet({
    title: 'Quitar de tu lista',
    text: `Tu familia dejará de ver "${giftLabel(gift)}". Si cambias de opinión, puedes devolverlo desde el final de tu lista.`,
    confirmLabel: 'Quitar regalo', danger: true,
    onConfirm: async () => { await archiveGift(gift.id); toast('Regalo quitado'); await ctx.refresh(); }
  });
}

/* ----------------------- La lista de otra persona ------------------- */

function theirList(ctx, { owner, gifts }, notes) {
  const view = viewOf(owner.id, { sort: 'priority', tastesOpen: null });
  const empty = () => emptyState({
    art: 'box', title: 'No quedan regalos por elegir',
    text: `Puede que ${owner.label} no haya apuntado nada todavía, o que la familia ya se encargó de todo. Sus gustos pueden darte una idea.`
  });

  return h('div', null,
    h('div', { class: 'list-bar' },
      h('a', { class: 'back-link', href: '#/familia' }, icon('back'), 'Familia'),
      refreshButton(ctx)),
    h('header', { class: 'list-head' },
      h('div', { class: 'list-head__name' },
        h('div', null,
          h('span', { class: 'hand' }, 'Lista de'),
          h('h1', null, owner.label),
          h('p', { class: 'list-head__when' },
            `${countdown(owner.days_until)}${owner.days_until ? `, el ${birthdayText(owner.birth_month, owner.birth_day)}` : ''}`,
            owner.turning_age ? `. Cumple ${owner.turning_age}` : '')),
        owner.is_within_month && countdownSeal(owner.days_until)),
      tastesCard(owner, view, gifts.length === 0),
      gifts.length > 0 && h('p', { class: 'hint' }, `Cuando compres algo, toca "Ya lo compré" para que nadie lo repita. ${owner.label} no se entera.`)),
    gifts.length ? giftBoard(view, gifts, (gift, index) => shopperCard(ctx, owner, gift, index)) : empty(),
    whispers(ctx, owner, gifts, notes));
}

/** Ficha plegable. Cerrada si ya hay regalos que ver; recuerda si la persona la abrió. */
function tastesCard(owner, view, openByDefault) {
  const filled = PREFERENCES.filter(({ key }) => owner.preferences?.[key]);
  if (!filled.length) return null;
  const isShort = ({ key }) => (key.startsWith('size_') || key === 'colors') && owner.preferences[key].length <= 60;
  const card = h('details', { class: 'tastes tx-kraft', open: view.tastesOpen ?? openByDefault },
    h('summary', { onClick: () => { view.tastesOpen = !card.open; } },
      h('h2', null, 'Tallas y gustos'),
      h('span', { class: 'tastes__cue' },
        h('span', { class: 'tastes__show' }, 'Ver tallas y gustos'), h('span', { class: 'tastes__hide' }, 'Ocultar'), icon('down')),
      owner.preferences.avoid && h('span', { class: 'tastes__flag' }, icon('alert'), 'Incluye notas de alergias o preferencias')),
    h('dl', null, filled.map((pref) => h('div', { class: `${isShort(pref) ? '' : 'tastes__wide'}${pref.key === 'avoid' ? ' tastes__avoid' : ''}`.trim() || null },
      h('dt', null, pref.label.replace(' que me gustan', '')),
      h('dd', null, owner.preferences[pref.key])))));
  return card;
}

function shopperCard(ctx, owner, gift, index) {
  let aside = null;
  if (gift.chosen_by_me) aside = 'Ya lo tienes en Mis compras';
  else if (gift.chosen_by_other) aside = 'Alguien más también lo eligió (se puede repetir)';
  const card = giftCard(gift, {
    index, aside,
    actions: gift.chosen_by_me ? [] : [
      button('Ya lo compré', { variant: 'primary', iconName: 'check', 'aria-label': `Ya compré ${giftLabel(gift)}`, onClick: () => confirmPurchase(ctx, owner, gift, card) })
    ]
  });
  return card;
}

/** Persona y regalo en grande, para no marcar el equivocado. */
function purchaseSummary(owner, gift) {
  const meta = [gift.store_name, gift.price_range].filter(Boolean).join(', ');
  return h('div', { class: 'purchase' },
    h('p', { class: 'purchase__for' }, 'Para: ', h('strong', null, owner.label)),
    h('div', { class: 'purchase__gift' },
      (gift.image_path || gift.image_url) && giftImage(gift, { className: 'purchase__photo', eager: true, onFail: (img) => img.replaceWith(photoFallback(gift, { small: true })) }),
      h('div', null,
        h('h3', null, giftLabel(gift)),
        gift.title && gift.description && h('p', { class: 'purchase__desc' }, gift.description),
        meta && h('p', { class: 'gift__meta' }, meta))));
}

function confirmPurchase(ctx, owner, gift, card) {
  confirmSheet({
    title: '¿Ya compraste este regalo?',
    lead: purchaseSummary(owner, gift),
    text: gift.allow_multiple
      ? 'Quedará apuntado en Mis compras. Como se puede repetir, los demás lo seguirán viendo.'
      : 'Desaparecerá de la lista para que nadie más lo compre. Si te equivocas, puedes quitar la marca en Mis compras.',
    confirmLabel: 'Sí, ya lo compré', cancelLabel: 'Todavía no',
    extra: field({ label: 'Nota para ti', name: 'note', optional: true, multiline: true, maxlength: 500, placeholder: 'Dónde lo guardaste, cuánto costó' }),
    onConfirm: async (data) => {
      try {
        await markGiftPurchased(gift.id, String(data.get('note') ?? '').trim());
      } catch (error) {
        if (error.kind !== 'taken') throw error;
        toast(error.message, 'error');
        await ctx.refresh();
        return;
      }
      stampSeal('Apuntado en Mis compras');
      paperConfetti();
      if (!gift.allow_multiple) await dismissCard(card);
      await ctx.refresh();
    }
  });
}

/* ------------------------ Notas y cooperacha ------------------------ */

function whispers(ctx, owner, gifts, notes) {
  const iCooperate = notes.some((n) => n.note_type === 'cooperacha' && n.is_mine);
  const about = [['', 'En general'], ...gifts.map((g) => [g.id, giftLabel(g).slice(0, 60)])];

  const noteForm = form({
    submitLabel: 'Dejar nota',
    secondary: !iCooperate && button('Quiero cooperar', {
      variant: 'line', iconName: 'coop',
      onClick: () => confirmSheet({
        title: 'Quiero cooperar',
        text: `La familia verá que te apuntas para un regalo en grupo. ${owner.label} no se entera.`,
        confirmLabel: 'Apuntarme',
        extra: field({ label: 'Detalle', name: 'body', optional: true, maxlength: 600, placeholder: 'Hasta cuánto, para qué regalo' }),
        onConfirm: async (data) => { await addSecretNote(owner.id, String(data.get('body') ?? '').trim(), 'cooperacha'); toast('Te apuntaste para cooperar'); await ctx.refresh(); }
      })
    }),
    onSubmit: async (data) => {
      const body = String(data.get('body') ?? '').trim();
      if (!body) throw new AppError('Escribe algo antes de dejar la nota.', 'body');
      await addSecretNote(owner.id, body, 'comment', data.get('gift_id') || null);
      toast('Nota guardada');
      await ctx.refresh();
    }
  },
    field({ label: 'Tu nota', name: 'body', multiline: true, maxlength: 600 }),
    gifts.length > 0 && field({ label: 'Sobre', name: 'gift_id', options: about }));

  return h('section', { class: 'whispers' },
    h('div', { class: 'whispers__intro' },
      h('h2', null, 'Notas secretas'),
      h('p', null, `${owner.label} no puede ver estas notas. Úsenlas para ponerse de acuerdo o juntarse para un regalo grande.`)),
    h('div', null,
      notes.length > 0 && h('div', { class: 'whispers__list' }, notes.map((note) => whisper(ctx, note))),
      h('div', { class: 'section__head' }), noteForm));
}

function whisper(ctx, note) {
  const coop = note.note_type === 'cooperacha';
  const plain = coop && note.body === 'Quiero cooperar';
  return h('article', { class: `whisper${coop ? ' whisper--coop' : ''}` },
    h('div', null,
      h('p', null, plain ? `${note.author_label} quiere cooperar` : note.body),
      h('footer', null, [
        !plain && (coop ? `${note.author_label} coopera` : note.author_label),
        note.gift_label && `sobre ${note.gift_label}`,
        shortDate(note.created_at)].filter(Boolean).join(', '))),
    note.is_mine && h('button', {
      type: 'button', class: 'icon-btn', 'aria-label': 'Borrar mi nota',
      onClick: (event) => runBusy(event.currentTarget, async () => { await deleteSecretNote(note.id); toast('Nota borrada'); await ctx.refresh(); })
    }, icon('trash')));
}

/* ----------------------- Formulario de regalo ----------------------- */

/**
 * Agregar o editar. `members` solo llega desde administración, para elegir de
 * quién es la lista al crear un regalo a nombre de alguien.
 */
export function openGiftForm({ gift = {}, ownerId, members, asAdmin = false, onSaved }) {
  const isNew = !gift.id;
  let picked = null; // Foto nueva ya comprimida: { blob, extension }
  let working = null; // Compresión en curso
  let keptPath = gift.image_path ?? null;
  let external = gift.image_url ?? '';
  let previewUrl = null;

  const picker = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', tabindex: -1, 'aria-hidden': 'true', onChange: () => { if (picker.files[0]) usePhoto(picker.files[0]); } });
  const photo = h('div', { class: 'field' });
  const releasePreview = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = null; };

  /** Comprime en el momento: lo que se ve es exactamente lo que se va a subir. */
  async function usePhoto(file) {
    giftFormEl.dataset.dirty = 'yes';
    const job = compressImage(file);
    working = job;
    drawPhoto();
    try {
      const result = await job;
      if (working !== job) return; // Ya eligió otra foto o la quitó
      picked = result;
    } catch (error) {
      if (working === job) toast(translateError(error).message, 'error');
    } finally {
      if (working === job) {
        working = null;
        picker.value = '';
        drawPhoto();
      }
    }
  }

  function removePhoto() {
    picked = null;
    working = null;
    keptPath = null;
    external = '';
    picker.value = '';
    giftFormEl.elements.namedItem('image_url').value = '';
    giftFormEl.dataset.dirty = 'yes';
    drawPhoto();
    photo.querySelector('button').focus();
  }

  function drawPhoto() {
    releasePreview();
    let image = null;
    if (picked) {
      previewUrl = URL.createObjectURL(picked.blob);
      image = h('img', { class: 'photo-preview', src: previewUrl, alt: 'Vista previa de la foto' });
    } else if (keptPath || safeHttpUrl(external)) {
      const source = { image_path: keptPath, image_url: external, title: gift.title };
      image = giftImage(source, { className: 'photo-preview', eager: true, onFail: (img) => img.replaceWith(photoFallback(source)) });
    }
    photo.replaceChildren(
      h('span', { class: 'field__label' }, 'Foto'),
      working ? '' : image ?? '',
      h('p', { class: 'field__hint', role: 'status' },
        working ? 'Preparando la foto...' : picked ? `Lista para subir · ~${bytesText(picked.blob.size)}` : ''),
      h('div', { class: 'form__actions' },
        button(image || working ? 'Cambiar foto' : 'Subir una foto', { variant: 'line', iconName: 'camera', onClick: () => picker.click() }),
        (image || working) && button('Quitar foto', { variant: 'quiet', iconName: 'trash', onClick: removePhoto })),
      matchMedia('(hover: hover) and (pointer: fine)').matches ? h('p', { class: 'field__hint' }, 'También puedes pegar una captura con Ctrl+V o Cmd+V.') : '',
      picker);
  }

  // Un texto copiado junto con su imagen se pega como texto dentro de los campos.
  const onPaste = (event) => {
    const image = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
    if (!image) return;
    const typing = event.target instanceof Element && event.target.closest('input, textarea');
    if (typing && event.clipboardData.getData('text/plain').trim()) return;
    event.preventDefault();
    usePhoto(image);
  };

  const giftFormEl = form({
    submitLabel: isNew ? 'Agregar regalo' : 'Guardar cambios',
    onSubmit: async (data) => {
      if (working) await working; // Si la foto falla, el aviso sale aquí y no se guarda sin ella
      const text = (name) => String(data.get(name) ?? '').trim();
      const next = {
        id: gift.id, title: text('title'), description: text('description'),
        product_url: withProtocol(text('product_url')), image_url: withProtocol(text('image_url')), image_path: keptPath,
        store_name: text('store_name'), price_range: text('price_range'), priority: text('priority'),
        allow_multiple: data.has('allow_multiple')
      };
      if (next.product_url && !safeHttpUrl(next.product_url)) throw new AppError('Ese enlace no parece válido. Copia la dirección completa de la tienda.', 'product_url');
      if (next.image_url && !safeHttpUrl(next.image_url)) throw new AppError('El enlace de la foto no parece válido.', 'image_url');
      if (!next.title && !next.description && !next.product_url && !next.image_url && !next.image_path && !picked) {
        throw new AppError('Llena al menos un dato: nombre, descripción, enlace o foto.', 'title');
      }
      const target = members ? text('owner_id') : ownerId;
      if (!target) throw new AppError('Elige para quién es el regalo.', 'owner_id');
      await saveGift({ gift: next, ownerId: target, photo: picked, previousPath: gift.image_path, asAdmin });
      sheet.close();
      toast(isNew ? 'Regalo agregado' : 'Cambios guardados');
      await onSaved();
    }
  },
    members && field({ label: 'Para', name: 'owner_id', options: [['', 'Elige a alguien'], ...members.map((m) => [m.id, `${m.first_name} ${m.last_name}`])] }),
    field({ label: 'Nombre del regalo', name: 'title', value: gift.title, maxlength: 160 }),
    field({ label: 'Enlace a la tienda', name: 'product_url', value: gift.product_url, type: 'url', inputmode: 'url', autocapitalize: 'none', maxlength: 2000, placeholder: 'https://' }),
    photo,
    field({ label: 'Descripción, talla, color o notas', name: 'description', value: gift.description, multiline: true, maxlength: 1500 }),
    h('details', { class: 'fold', open: Boolean(gift.store_name || gift.price_range || gift.priority || gift.allow_multiple || gift.image_url) },
      h('summary', null, h('span', null, 'Más detalles'), icon('down')),
      h('div', { class: 'fold__body form' },
        h('div', { class: 'form__row' },
          field({ label: 'Tienda sugerida', name: 'store_name', value: gift.store_name, maxlength: 120 }),
          field({ label: 'Precio aproximado', name: 'price_range', value: gift.price_range, maxlength: 80, placeholder: '$300 a $450' })),
        field({ label: 'Qué tanto lo quieres', name: 'priority', value: gift.priority, options: [['', 'Sin especificar'], ...Object.entries(PRIORITIES)] }),
        field({ label: 'Enlace de una foto', name: 'image_url', value: gift.image_url, type: 'url', inputmode: 'url', autocapitalize: 'none', maxlength: 2000, onChange: (event) => { external = withProtocol(event.target.value.trim()); drawPhoto(); }, hint: 'Si la encontraste en internet. Algunas páginas no dejan mostrar sus fotos en otro sitio.' }),
        checkbox({ label: 'Se puede repetir este regalo', name: 'allow_multiple', checked: gift.allow_multiple, hint: 'Por ejemplo calcetines, libros o tarjetas de regalo.' }))));

  drawPhoto();
  document.addEventListener('paste', onPaste);
  const sheet = openSheet({
    title: isNew ? 'Agregar regalo' : 'Editar regalo',
    onClose: () => { document.removeEventListener('paste', onPaste); releasePreview(); }
  },
    isNew && h('p', { class: 'muted' }, 'Nada es obligatorio. Con un solo dato es suficiente.'), giftFormEl);
}

// "tienda.com/algo" es un enlace válido para la gente: se completa por ellos.
function withProtocol(text) {
  if (!text || /^[a-z][a-z0-9+.-]*:/i.test(text)) return text;
  return /^[^\s/]+\.[^\s]+$/.test(text) ? `https://${text}` : text;
}
