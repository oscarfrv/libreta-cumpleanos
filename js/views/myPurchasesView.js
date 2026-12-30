import { h, externalLink } from '../security.js';
import { icon, monthSeal } from '../icons.js';
import { button, chapter, confirmSheet, countdownSeal, dismissCard, emptyState, field, form, giftImage, linkButton, openSheet, photoFallback, refreshButton, syncFold, toast } from '../ui.js';
import { getMyPurchases, unmarkGiftPurchased, updatePurchaseNote } from '../api.js';
import { saved } from './secretTools.js';
import { birthdayText, countdown, giftLabel, shortDate } from '../utils.js';

export async function render(ctx) {
  const purchases = await getMyPurchases();
  const current = purchases.filter((p) => p.is_current);
  const past = purchases.filter((p) => !p.is_current);

  return h('div', null,
    h('header', { class: 'view-head' }, chapter('04', 'Mis compras'),
      h('h1', null, 'Mis compras'),
      h('p', null, 'Tu libreta privada. Quien cumple años nunca se entera de lo que apuntas.'),
      current.length > 0 && refreshButton(ctx)),
    current.length
      ? h('div', { class: 'purchases' }, byBirthday(current).map((group) => birthdayGroup(ctx, group)))
      : emptyState({
        art: 'notebook', title: 'Todavía no apuntas nada',
        text: 'Cuando marques "Ya lo compré" en la lista de alguien, aparecerá aquí.',
        action: linkButton('Ver a la familia', '#/familia', { variant: 'primary', iconName: 'family' })
      }),
    past.length > 0 && syncFold(h('details', { class: 'fold section' },
      h('summary', null, h('span', null, `Cumpleaños anteriores (${past.length})`), icon('down')),
      h('div', { class: 'fold__body' }, h('div', { class: 'ledger' }, past.map((p) => row(ctx, p)))))));
}

/** Un grupo por persona, primero el cumpleaños más próximo. */
function byBirthday(purchases) {
  const groups = new Map();
  for (const purchase of purchases) {
    if (!groups.has(purchase.owner_id)) groups.set(purchase.owner_id, []);
    groups.get(purchase.owner_id).push(purchase);
  }
  return [...groups.values()].sort((a, b) => a[0].days_until - b[0].days_until || a[0].owner_label.localeCompare(b[0].owner_label, 'es'));
}

function birthdayGroup(ctx, group) {
  const [{ owner_id: id, owner_label: name, birth_month: month, birth_day: day, days_until: days }] = group;
  return h('section', { class: 'purchases__group' },
    h('header', { class: 'purchases__head' },
      days <= 31 && countdownSeal(days),
      h('div', { class: 'purchases__who' },
        h('h2', null, name),
        h('p', null, monthSeal(month), `${countdown(days)}${days ? `, el ${birthdayText(month, day)}` : ''}`)),
      linkButton('Ver su lista', `#/lista/${id}`, { iconName: 'gift' })),
    h('div', { class: 'ledger' }, group.map((p) => row(ctx, p))));
}

function row(ctx, purchase) {
  const { gift } = purchase;
  const name = gift ? giftLabel(gift) : purchase.gift_label;
  const hasPhoto = gift && (gift.image_path || gift.image_url);
  const meta = [
    !purchase.is_current && `Para ${purchase.owner_label}, cumpleaños ${purchase.cycle_year}`,
    gift?.store_name, gift?.price_range,
    `Apuntado el ${shortDate(purchase.created_at)}`].filter(Boolean).join('. ');

  const el = h('article', { class: `ledger__row${hasPhoto ? ' ledger__row--photo' : ''}` },
    hasPhoto && giftImage(gift, { className: 'ledger__thumb', onFail: (img) => img.replaceWith(photoFallback(gift, { small: true })) }),
    h('div', { class: 'gift__body' },
      h('div', null,
        h('h3', null, name),
        h('p', { class: 'ledger__meta' }, meta)),
      purchase.owner_removed_alert && alertLine('removed', 'Ya no está en su lista',
        `${purchase.owner_label} quitó este regalo después de que lo compraste. Quizá quieras preguntarle a alguien cercano antes de entregarlo.`),
      purchase.owner_edited_alert && !purchase.owner_removed_alert && alertLine('edited', 'Cambió algo del regalo',
        `${purchase.owner_label} modificó los datos después de que lo compraste. Revisa que siga siendo el correcto.`),
      gift?.title && gift.description && h('p', { class: 'ledger__note' }, gift.description),
      purchase.private_note && h('p', { class: 'gift__aside' }, purchase.private_note),
      h('div', { class: 'ledger__actions' },
        purchase.is_current && button('Quitar "Ya lo compré"', { variant: 'line', iconName: 'undo', 'aria-label': `Quitar "Ya lo compré" de ${name}`, onClick: () => confirmUndo(ctx, purchase, name, el) }),
        button(purchase.private_note ? 'Editar nota' : 'Agregar nota', { variant: 'quiet', iconName: 'note', onClick: () => editNote(ctx, purchase) }),
        gift?.product_url && externalLink(gift.product_url, { class: 'btn btn--quiet' }, icon('open'), h('span', { class: 'btn__label' }, 'Abrir enlace')))));
  return el;
}

// Cambia el dibujo, el trazo del borde y el título: no depende solo del color.
const alertLine = (kind, title, text) => h('div', { class: `alert-line alert-line--${kind}` },
  icon(kind === 'removed' ? 'alert' : 'edit'), h('p', null, h('strong', null, title), text));

function editNote(ctx, purchase) {
  const sheet = openSheet({ title: 'Nota para ti', small: true }, form({
    submitLabel: 'Guardar nota',
    onSubmit: async (data, formEl) => {
      await updatePurchaseNote(purchase.id, String(data.get('note') ?? '').trim());
      saved('Nota guardada', formEl);
      sheet.close();
      await ctx.refresh();
    }
  }, field({ label: 'Solo tú la verás', name: 'note', value: purchase.private_note, multiline: true, pencil: true, maxlength: 500 })));
}

function confirmUndo(ctx, purchase, name, el) {
  confirmSheet({
    title: `¿Quitar "Ya lo compré"?`,
    text: purchase.owner_removed_alert
      ? `"${name}" saldrá de tu libreta. Como ya no está en la lista, no volverá a aparecer para nadie.`
      : `"${name}" volverá a estar disponible para toda la familia.`,
    confirmLabel: 'Quitar la marca', danger: true, cancelLabel: 'Conservarla',
    onConfirm: async () => { await unmarkGiftPurchased(purchase.id); toast('Marca quitada'); await dismissCard(el, 'up'); await ctx.refresh(); }
  });
}
