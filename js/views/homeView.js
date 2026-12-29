import { h } from '../security.js';
import { icon, ornament } from '../icons.js';
import { button, confirmSheet, countdownSeal, emptyState, linkButton, refreshButton, toast } from '../ui.js';
import { claimFirstAdmin, getDirectory } from '../api.js';
import { MONTHS_SHORT, birthdayText, capitalize, countdown, longDate, ownCountdown, plural, todayParts } from '../utils.js';

export async function render(ctx) {
  const { members } = await getDirectory();
  const me = members.find((m) => m.is_me);
  const others = members.filter((m) => !m.is_me);
  const soon = others.filter((m) => m.is_within_month);
  const later = others.filter((m) => !m.is_within_month).slice(0, 6);
  const today = todayParts();

  return h('div', { class: 'home' },
    h('div', { class: 'home__side' },
      h('section', { class: 'leaf' },
        h('div', { class: 'grosgrain grosgrain--wax', 'aria-hidden': 'true' }),
        h('p', { class: 'leaf__month tx-kraft' }, h('span', null, capitalize(today.month)), h('span', { class: 'num' }, today.year)),
        h('div', { class: 'leaf__main' },
          h('p', { class: 'leaf__day' }, today.day),
          h('div', { class: 'leaf__text' },
            h('h1', null, `${capitalize(today.weekday)}, ${ctx.session.profile.label}`),
            ctx.config.welcome_message && h('p', null, ctx.config.welcome_message)))),
      claimAdminCard(ctx),
      !ctx.session.profile.has_pin && h('p', { class: 'tip' },
        'Todavía no tienes PIN. Sin él no podrás recuperar tu lista si cambias de celular. ',
        h('a', { href: '#/perfil' }, 'Crear mi PIN'))),
    h('div', { class: 'home__main' },
      quickActions(ctx),
      me?.is_within_month && ownBirthday(me),
      soon.length > 0 && h('section', { class: 'invites', 'aria-label': 'Cumpleaños de este mes' }, soon.map(invitation)),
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
  return h('article', { class: 'invite tx-wrap' },
    h('div', { class: 'invite__paper' },
      h('div', { class: 'invite__top' },
        h('div', null,
          h('span', { class: 'hand' }, isToday ? 'Hoy festejamos a' : 'Se acerca el día de'),
          h('h2', null, member.label),
          h('p', { class: 'invite__date' },
            isToday ? 'Hoy es su cumpleaños' : `${capitalize(longDate(member.next_date))}. ${countdown(member.days_until)}`,
            member.turning_age ? `. Cumple ${member.turning_age}` : '')),
        countdownSeal(member.days_until)),
      h('div', { class: 'invite__actions' },
        linkButton('Ver su lista', `#/lista/${member.id}`, { variant: 'primary', iconName: 'gift' }),
        h('span', { class: 'small muted' }, member.gift_count ? plural(member.gift_count, 'regalo apuntado', 'regalos apuntados') : 'Aún no apunta regalos'))));
}

function ownBirthday(me) {
  return h('section', { class: 'own-birthday' },
    ornament('bow'),
    h('div', null,
      h('h2', null, ownCountdown(me.days_until)),
      h('p', null, me.days_until === 0 ? 'Que pases un día muy bonito. ' : 'Buen momento para darle una repasada a tu lista. ',
        h('a', { href: `#/lista/${me.id}` }, 'Ver mi lista'))));
}

/** Renglones de cumpleaños. Se usa también en el directorio familiar. */
export function datesList(members) {
  return h('ul', { class: 'dates' }, members.map((m) => h('li', null,
    h('a', { class: 'dates__row', href: `#/lista/${m.id}` },
      h('span', { class: 'dates__when' }, h('b', null, m.birth_day), h('small', null, MONTHS_SHORT[m.birth_month - 1])),
      h('span', { class: 'dates__name' },
        h('span', null, m.label),
        h('small', null, m.is_me ? 'Tu perfil' : [
          `${m.first_name} ${m.last_name}`,
          m.turning_age ? `cumple ${m.turning_age}` : ''].filter(Boolean).join(', '))),
      h('span', { class: `dates__left${m.is_within_month ? ' dates__left--soon' : ''}` },
        m.is_me && m.days_until === 0 ? 'Hoy es tu cumpleaños' : countdown(m.days_until))))));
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
        toast('Listo. Ahora administras la libreta.');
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

export function noticesPanel(members, onChange) {
  const alerts = members.filter((m) => m.is_within_month);
  return h('div', null,
    alerts.length
      ? alerts.map((m) => h('a', { class: 'notice', href: `#/lista/${m.id}`, onClick: onChange },
        countdownSeal(m.days_until),
        h('span', null,
          h('strong', null, m.is_me ? ownCountdown(m.days_until) : m.label),
          h('span', { class: 'small' }, m.is_me ? 'Puedes actualizar tu lista' : `${countdown(m.days_until)}, el ${birthdayText(m.birth_month, m.birth_day)}`))))
      : h('p', { class: 'muted' }, 'No hay cumpleaños en los próximos 31 días.'),
    notifyToggle());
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

export function bellButton(count, onClick) {
  return h('button', { type: 'button', class: 'icon-btn bell', 'aria-label': count ? `Avisos: ${plural(count, 'cumpleaños cercano', 'cumpleaños cercanos')}` : 'Avisos', onClick },
    icon('bell'), count > 0 && h('span', { class: 'bell__count num', 'aria-hidden': 'true' }, count));
}
