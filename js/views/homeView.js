import { h } from '../security.js';
import { icon, monthSeal, ornament, windowShade } from '../icons.js';
import { button, chapter, confirmSheet, countdownSeal, emptyState, linkButton, refreshButton, runBusy, sectionState, toast } from '../ui.js';
import { claimFirstAdmin, getBirthdayTasks, getDeliveredLetters, getDirectory, markAllNotificationsRead, markNotificationRead, optional } from '../api.js';
import { birthdayAmbientShower, stampSeal } from '../confetti.js';
import { seasonOrnament } from '../seasons.js';
import { letterEnvelopes } from './memoriesView.js';
import { taskList } from './secretTools.js';
import { MONTHS_SHORT, birthdayText, capitalize, countdown, longDate, ownCountdown, plural, shortDate, todayParts } from '../utils.js';

export async function render(ctx) {
  const { members } = await getDirectory();
  const me = members.find((m) => m.is_me);
  const others = members.filter((m) => !m.is_me);
  const soon = others.filter((m) => m.is_within_month);
  const later = others.filter((m) => !m.is_within_month).slice(0, 6);
  const today = todayParts();
  const isMyDay = me?.days_until === 0;
  const isPartyDay = members.some((m) => m.days_until === 0);
  const [tasks, letters] = await Promise.all([optional(getBirthdayTasks()), isMyDay ? optional(getDeliveredLetters()) : null]);
  const todayLetters = letters?.data?.filter((l) => l.year === today.year) ?? [];
  if (isPartyDay) setTimeout(birthdayAmbientShower, 700);

  return h('div', { class: `home${isPartyDay ? ' home--edition' : ''}` },
    windowShade('day'), windowShade('night'),
    h('div', { class: 'home__side' },
      chapter('01', 'Inicio'),
      h('section', { class: 'leaf', dataset: { festive: '' } },
        h('div', { class: 'grosgrain grosgrain--wax', 'aria-hidden': 'true' }),
        h('p', { class: 'leaf__month tx-kraft' }, monthSeal(today.monthNumber), h('span', null, capitalize(today.month)), h('span', { class: 'num' }, today.year)),
        h('div', { class: 'leaf__main' },
          h('p', { class: 'leaf__day' }, today.day),
          h('div', { class: 'leaf__text' },
            h('h1', null, `${capitalize(today.weekday)}, ${ctx.session.profile.label}`),
            ctx.config.welcome_message && h('p', { dataset: { ink: '' } }, ctx.config.welcome_message))),
        seasonOrnament('leaf__season')),
      claimAdminCard(ctx),
      !ctx.session.profile.has_pin && h('p', { class: 'tip' },
        'Todavía no tienes PIN. Sin él no podrás recuperar tu lista si cambias de celular. ',
        h('a', { href: '#/perfil' }, 'Crear mi PIN'))),
    h('div', { class: 'home__main' },
      quickActions(ctx),
      me?.is_within_month && ownBirthday(me, todayLetters),
      soon.length > 0 && h('section', { class: 'invites', 'aria-label': 'Cumpleaños de este mes' }, soon.map(invitation)),
      tasks.data?.length > 0 && upcomingTasks(ctx, tasks.data),
      later.length > 0 && h('section', null,
        h('div', { class: 'section__head' }, h('h2', null, soon.length ? 'Después siguen' : 'Próximos cumpleaños'), h('a', { href: '#/familia' }, 'Ver a toda la familia')),
        datesList(later)),
      others.length === 0 && emptyState({
        art: 'envelope', title: 'Por ahora solo estás tú',
        text: 'Comparte el enlace de esta página con tu familia. Mientras llegan, puedes empezar tu lista.',
        action: linkButton('Ir a mi lista', `#/lista/${ctx.session.profile.id}`, { variant: 'primary', iconName: 'gift' })
      })));
}

/** Las dos cosas que casi todos vienen a hacer, dichas con sus palabras. */
function quickActions(ctx) {
  const row = (href, iconName, title, text) => h('li', null, h('a', { class: 'todo__row', href },
    icon(iconName), h('span', null, h('strong', null, title), h('small', null, text)), icon('forward')));
  return h('section', { class: 'todo' },
    h('div', { class: 'section__head' }, h('h2', null, '¿Qué quieres hacer?'), refreshButton(ctx)),
    h('ul', null,
      row('#/familia', 'gift', 'Regalarle algo a alguien', 'Elige a la persona y mira qué le gustaría'),
      row(`#/lista/${ctx.session.profile.id}`, 'edit', 'Apuntar lo que yo quiero', 'Con una foto, un enlace o dos palabras')));
}

function invitation(member) {
  const isToday = member.days_until === 0;
  return h('article', { class: `invite tx-wrap${isToday ? ' invite--edition' : ''}`, dataset: { festive: '' } },
    h('div', { class: 'invite__paper' },
      h('div', { class: 'invite__top' },
        h('div', null,
          isToday && ornament('edition', 'edition-mark'),
          h('span', { class: 'hand' }, isToday ? 'Edición especial' : 'Se acerca el día de'),
          h('h2', null, isToday ? `Hoy celebramos a ${member.label}` : member.label),
          h('p', { class: 'invite__date', dataset: { ink: '' } }, monthSeal(member.birth_month),
            isToday ? 'Hoy es su cumpleaños' : `${capitalize(longDate(member.next_date))}. ${countdown(member.days_until)}`,
            member.turning_age ? `. Cumple ${member.turning_age}` : '')),
        h('span', { class: 'tilt', dataset: { tilt: '' } }, countdownSeal(member.days_until))),
      h('div', { class: 'invite__actions' },
        linkButton('Ver su lista', `#/lista/${member.id}`, { variant: 'primary', iconName: 'gift' }),
        h('span', { class: 'small muted' }, member.gift_count
          ? [h('b', { class: 'num', dataset: { odometer: '' } }, member.gift_count), member.gift_count === 1 ? ' regalo apuntado' : ' regalos apuntados']
          : 'Aún no apunta regalos'))));
}

/** Lo que falta por preparar. El servidor nunca manda los pendientes de mi propio cumpleaños. */
function upcomingTasks(ctx, tasks) {
  const groups = new Map();
  for (const task of tasks) groups.set(task.owner_id, [...(groups.get(task.owner_id) ?? []), task]);
  return h('section', { class: 'prep' },
    h('div', { class: 'section__head' }, h('h2', null, 'Por preparar')),
    [...groups.values()].map((list) => h('div', { class: 'prep__group' },
      h('h3', null, h('a', { href: `#/lista/${list[0].owner_id}` }, `Para ${list[0].owner_label}`)), taskList(ctx, list))));
}

function ownBirthday(me, letters) {
  const isToday = me.days_until === 0;
  return h('section', { class: `own-birthday${isToday ? ' own-birthday--edition' : ''}`, dataset: { festive: '' } },
    ornament(isToday ? 'edition' : 'bow', isToday ? 'edition-mark' : ''),
    h('div', null,
      isToday && h('span', { class: 'hand' }, 'Edición especial'),
      h('h2', null, isToday ? `Hoy celebramos a ${me.label}` : ownCountdown(me.days_until)),
      h('p', { dataset: { ink: '' } }, me.days_until === 0 ? 'Que pases un día muy bonito. ' : 'Buen momento para darle una repasada a tu lista. ',
        h('a', { href: `#/lista/${me.id}` }, 'Ver mi lista')),
      letters.length > 0 && h('div', { class: 'own-birthday__letters' }, h('h3', null, 'Te escribieron'), letterEnvelopes(letters))));
}

/** Renglones de cumpleaños. Se usa también en el directorio familiar. */
export function datesList(members) {
  return h('ul', { class: 'dates' }, members.map((m) => h('li', null,
    h('a', { class: `dates__row${m.is_within_month ? ' dates__row--soon' : ''}`, href: `#/lista/${m.id}`, vars: { '--near': Math.max(0.02, 1 - m.days_until / 365).toFixed(3) } },
      h('span', { class: 'dates__when' }, h('b', null, m.birth_day), h('small', null, MONTHS_SHORT[m.birth_month - 1])),
      h('span', { class: 'dates__name' },
        h('span', null, m.label, m.is_within_month && monthSeal(m.birth_month)),
        h('small', null, m.is_me ? 'Tu perfil' : [
          `${m.first_name} ${m.last_name}`,
          m.turning_age ? `cumple ${m.turning_age}` : ''].filter(Boolean).join(', '))),
      h('span', { class: `dates__left${m.is_within_month ? ' dates__left--soon' : ''}` },
        m.is_me && m.days_until === 0 ? 'Hoy es tu cumpleaños' : countdown(m.days_until)),
      h('i', { class: 'dates__near', 'aria-hidden': 'true' })))));
}

/** Solo existe mientras nadie haya reclamado la cuenta. Después devuelve null. */
export function claimAdminCard(ctx) {
  if (ctx.session.admin_claimed || ctx.config.admin_claimed) return null;
  return h('section', { class: 'claim' },
    h('h2', null, 'Falta quien cuide la libreta'),
    h('p', null, 'Una sola persona puede administrarla: ayudar con los PIN olvidados, corregir datos y hacer respaldos.'),
    button('Reclamar cuenta de administrador', { variant: 'line', iconName: 'key', onClick: () => confirmClaim(ctx) }));
}

function confirmClaim(ctx) {
  confirmSheet({
    title: 'Reclamar la administración',
    text: 'Serás la única cuenta de administrador de la página. En cuanto confirmes, este botón desaparecerá para todos los demás y nadie más podrá crear otra cuenta de administrador.',
    confirmLabel: 'Sí, yo administro',
    onConfirm: async () => {
      try {
        await claimFirstAdmin();
        stampSeal('Ahora administras la libreta');
      } catch (error) {
        if (error.kind !== 'admin_claimed') throw error;
        toast(error.message, 'error');
      }
      await ctx.restart();
    }
  });
}

/* ------------------------------ Campana ----------------------------- */

const NOTIFY_FLAG = 'libreta:avisos';
const NOTIFY_LAST = 'libreta:avisos-ultimo';

export function noticesPanel(members, onChange, notices, ctx) {
  const alerts = members.filter((m) => m.is_within_month);
  return h('div', null,
    notices && newsList(notices, onChange, ctx),
    notices && h('h3', { class: 'notices__title' }, 'Próximos cumpleaños'),
    alerts.length
      ? alerts.map((m) => h('a', { class: 'notice', href: `#/lista/${m.id}`, onClick: onChange },
        countdownSeal(m.days_until),
        h('span', null,
          h('strong', null, m.is_me ? ownCountdown(m.days_until) : m.label),
          h('span', { class: 'small' }, m.is_me ? 'Puedes actualizar tu lista' : `${countdown(m.days_until)}, el ${birthdayText(m.birth_month, m.birth_day)}`))))
      : h('p', { class: 'muted' }, 'No hay cumpleaños en los próximos 31 días.'),
    notifyToggle());
}

/** Avisos que arma el servidor. Ninguno habla de compras, notas ni cooperachas. */
function newsList(result, onChange, ctx) {
  return h('section', { class: 'news' }, sectionState(result, ({ items, unread }) => (items.length ? [
    h('ul', null, items.map((item) => h('li', null, h('a', {
      class: `news__row${item.is_read ? '' : ' news__row--new'}`, href: item.kind === 'letters_ready' ? '#/recuerdos' : `#/lista/${item.subject_id}`,
      onClick: () => { if (!item.is_read) markNotificationRead(item.id).catch(() => {}); onChange(); }
    }, icon(item.kind === 'letters_ready' ? 'letter' : item.kind === 'list_news' ? 'gift' : 'calendar'),
      h('span', null, item.message, h('small', null, `${item.is_read ? '' : 'Nuevo, '}${shortDate(item.created_at)}`)))))),
    unread > 0 && button('Marcar todo como leído', {
      variant: 'quiet', iconName: 'check',
      onClick: (event) => runBusy(event.currentTarget, async () => { await markAllNotificationsRead(); onChange(); await ctx.refresh(); })
    })].filter(Boolean) : h('p', { class: 'muted' }, 'No tienes avisos nuevos.'))));
}

function notifyToggle() {
  if (!('Notification' in window)) return null;
  const isOn = () => localStorage.getItem(NOTIFY_FLAG) === 'si' && Notification.permission === 'granted';
  const holder = h('div', { class: 'form__actions' });
  const draw = () => holder.replaceChildren(
    isOn()
      ? button('Apagar avisos en este navegador', { variant: 'quiet', iconName: 'bell', onClick: () => { localStorage.removeItem(NOTIFY_FLAG); draw(); } })
      : button('Activar avisos en este navegador', { variant: 'quiet', iconName: 'bell', onClick: enable }));
  const enable = async () => {
    if (await Notification.requestPermission() !== 'granted') {
      toast('El navegador tiene bloqueados los avisos. Puedes permitirlos en sus ajustes.', 'error');
      return;
    }
    if (!showNotification('Avisos activados', 'Al abrir la libreta te recordaremos los cumpleaños cercanos.')) {
      toast('Este navegador no permite avisos de páginas web.', 'error');
      return;
    }
    localStorage.setItem(NOTIFY_FLAG, 'si');
    draw();
  };
  draw();
  return holder;
}

// Chrome en Android ofrece la API pero lanza un error al usarla sin service worker.
function showNotification(title, body) {
  try {
    new Notification(title, { body, icon: './assets/favicon.svg', tag: 'libreta-cumpleanos' });
    return true;
  } catch {
    return false;
  }
}

/** Un solo aviso local al día, al abrir la libreta. */
export function notifyUpcoming(members) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || localStorage.getItem(NOTIFY_FLAG) !== 'si') return;
  const today = new Date().toDateString();
  const next = members.filter((m) => m.is_within_month && !m.is_me);
  if (!next.length || localStorage.getItem(NOTIFY_LAST) === today) return;
  const extra = next.length > 1 ? ` Y ${plural(next.length - 1, 'cumpleaños más', 'cumpleaños más')} este mes.` : '';
  if (showNotification(`Cumpleaños de ${next[0].label}`, `${countdown(next[0].days_until)}.${extra}`)) localStorage.setItem(NOTIFY_LAST, today);
}

export function bellButton(count, onClick, { ring = false, isNews = false } = {}) {
  const what = isNews ? plural(count, 'sin leer', 'sin leer') : plural(count, 'cumpleaños cercano', 'cumpleaños cercanos');
  return h('button', { type: 'button', class: `icon-btn bell${ring ? ' bell--ring' : ''}`, dataset: { label: 'Avisos' }, 'aria-label': count ? `Avisos: ${what}` : 'Avisos', onClick },
    icon('bell'), count > 0 && h('span', { class: 'bell__count num', 'aria-hidden': 'true' }, count));
}
