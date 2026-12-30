import { h, csvCell } from '../security.js';
import {
  button, chapter, checkbox, confirmSheet, copyText, downloadFile, emptyState, errorState, field, form, openSheet, personFields,
  preferenceFields, readPerson, runBusy, skeleton, tabs, toast
} from '../ui.js';
import * as api from '../api.js';
import { translateError } from '../supabaseClient.js';
import { birthdayText, bytesText, familyLink, giftLabel, plural, searchable, shortDate } from '../utils.js';
import { openGiftForm } from './wishlistView.js';

const SECTIONS = [
  { id: 'members', text: 'Familiares' },
  { id: 'gifts', text: 'Regalos' },
  { id: 'purchases', text: 'Compras' },
  { id: 'notes', text: 'Notas' },
  { id: 'settings', text: 'Ajustes' },
  { id: 'care', text: 'Respaldo' }
];
import { sparkleBurst } from '../confetti.js';
import { turnPage } from '../motion.js';

let section = 'members';
let giftFilter = { query: '', archived: false };

export async function render(ctx) {
  let overview = await api.adminGetOverview();
  const panel = h('div', { class: 'admin__panel', role: 'tabpanel', 'aria-label': 'Sección del escritorio' });

  // El modo revisión vive solo mientras esta vista está abierta: al salir se apaga.
  const review = { on: false, own: false };
  let ticket = 0;

  async function draw() {
    const mine = ++ticket;
    const slow = setTimeout(() => panel.replaceChildren(skeleton()), 150);
    let content;
    try {
      content = await PANELS[section]({ ctx, overview, review, draw, reload });
    } catch (error) {
      content = errorState(translateError(error), draw);
    }
    clearTimeout(slow);
    if (mine === ticket) panel.replaceChildren(content);
  }
  async function reload() {
    overview = await api.adminGetOverview();
    await draw();
  }
  await draw();

  return h('div', { class: 'admin' },
    h('header', { class: 'view-head' }, chapter('07', 'Administración'),
      h('h1', null, 'Escritorio'),
      h('p', null, 'Solo tú ves esta página. Las compras y notas de tu propia lista quedan ocultas mientras no pidas verlas.')),
    tabs({ label: 'Secciones del escritorio', items: SECTIONS, selected: section, onSelect: (id) => { section = id; draw().then(() => turnPage(panel)); } }),
    panel);
}

const PANELS = { members: membersPanel, gifts: giftsPanel, purchases: purchasesPanel, notes: notesPanel, settings: settingsPanel, care: carePanel };

/* ----------------------------- Familiares --------------------------- */

function membersPanel({ overview, ctx, reload }) {
  return h('div', null, overview.members.map((m) => {
    const fullName = `${m.first_name} ${m.last_name}`;
    const status = [!m.is_approved && 'Espera aprobación', !m.is_active && 'Desactivado'].filter(Boolean).join(', ');
    const toggle = (approved, active, message) => (event) => runBusy(event.currentTarget, async () => {
      await api.adminToggleApproval(m.id, approved, active);
      toast(message);
      await reload();
    });
    return h('article', { class: 'register__row' },
      h('div', null,
        h('h3', null, fullName),
        h('p', null,
          status && [h('strong', null, status), '. '],
          [birthdayText(m.birth_month, m.birth_day), m.birth_year].filter(Boolean).join(' de '), '. ',
          plural(m.gift_count, 'regalo', 'regalos'), '. ',
          m.has_pin ? '' : 'Sin PIN. ',
          m.last_seen_at ? `Última visita el ${shortDate(m.last_seen_at)}` : 'Sin sesión abierta')),
      h('div', { class: 'register__actions' },
        !m.is_approved && button('Aprobar', { variant: 'primary', iconName: 'check', onClick: toggle(true, true, 'Perfil aprobado') }),
        button('Editar', { variant: 'quiet', 'aria-label': `Editar a ${fullName}`, onClick: () => editMember(ctx, m, reload) }),
        !m.is_admin && [
          button('Nuevo PIN', { variant: 'quiet', 'aria-label': `Dar un PIN nuevo a ${fullName}`, onClick: () => resetPin(m, fullName, reload) }),
          m.is_approved && (m.is_active
            ? button('Desactivar', { variant: 'quiet', 'aria-label': `Desactivar a ${fullName}`, onClick: () => deactivate(m, fullName, reload) })
            : button('Activar', { variant: 'quiet', 'aria-label': `Activar a ${fullName}`, onClick: toggle(true, true, 'Perfil activado') })),
          button('Eliminar', { class: 'btn btn--quiet btn--warn', 'aria-label': `Eliminar a ${fullName}`, onClick: () => deleteMember(m, fullName, reload) })
        ]));
  }));
}

function editMember(ctx, member, reload) {
  const sheet = openSheet({ title: `Editar a ${member.first_name}` }, form({
    submitLabel: 'Guardar cambios',
    onSubmit: async (data) => {
      await api.adminUpdateMember(member.id, readPerson(data));
      sheet.close();
      toast('Cambios guardados');
      if (member.is_admin) await ctx.reloadSession();
      else await reload();
    }
  }, personFields(member), h('h3', null, 'Tallas y gustos'), preferenceFields(member.preferences)));
}

function resetPin(member, fullName, reload) {
  confirmSheet({
    title: 'Dar un PIN nuevo',
    text: `El PIN actual de ${fullName} dejará de servir. Verás el nuevo una sola vez.`,
    confirmLabel: 'Generar PIN',
    onConfirm: async () => {
      const { pin } = await api.adminResetMemberPin(member.id);
      openSheet({ title: `PIN de ${member.first_name}`, small: true, onClose: reload },
        h('div', { class: 'code-slip' }, h('output', { class: 'code-slip__pin' }, pin)),
        h('p', { class: 'muted' }, 'Pásaselo en privado y dile que lo cambie desde Mi perfil.'),
        button('Copiar PIN', { iconName: 'copy', onClick: () => copyText(pin) }));
    }
  });
}

function deactivate(member, fullName, reload) {
  confirmSheet({
    title: `Desactivar a ${member.first_name}`,
    text: `Este familiar dejará de tener acceso a la libreta y la lista de ${fullName} dejará de verse. No se borra nada y puedes activarlo cuando quieras.`,
    confirmLabel: 'Desactivar', danger: true,
    onConfirm: async () => { await api.adminToggleApproval(member.id, member.is_approved, false); toast('Perfil desactivado'); await reload(); }
  });
}

function deleteMember(member, fullName, reload) {
  confirmSheet({
    title: `Eliminar a ${member.first_name}`,
    text: `Se borran para siempre el perfil de ${fullName}, su lista, sus fotos y sus notas. Lo que marcó como comprado queda libre. Si solo quieres que no entre, usa Desactivar.`,
    confirmLabel: 'Eliminar para siempre', danger: true,
    onConfirm: async () => { await api.adminDeleteMember(member.id); toast('Perfil eliminado'); await reload(); }
  });
}

/* ------------------------------- Regalos ---------------------------- */

function giftsPanel({ overview, reload }) {
  const list = h('div');
  const draw = () => {
    const query = searchable(giftFilter.query);
    const found = overview.gifts.filter((g) => g.is_archived === giftFilter.archived
      && searchable(`${giftLabel(g)} ${g.owner_label} ${g.store_name ?? ''}`).includes(query));
    list.replaceChildren(...(found.length ? found.map((g) => giftRow(g, reload)) : [emptyState({
      art: 'box', title: 'Nada por aquí',
      text: giftFilter.archived ? 'No hay regalos retirados.' : 'Ningún regalo coincide con la búsqueda.'
    })]));
  };
  const archivedBox = checkbox({ label: 'Ver los retirados', name: 'archived', checked: giftFilter.archived });
  archivedBox.addEventListener('change', (event) => { giftFilter.archived = event.target.checked; draw(); });
  draw();

  return h('div', null,
    h('div', { class: 'admin__toolbar' },
      field({ label: 'Buscar regalo o persona', name: 'query', type: 'search', value: giftFilter.query, onInput: (event) => { giftFilter.query = event.target.value; draw(); } }),
      archivedBox,
      button('Agregar regalo para alguien', { variant: 'primary', iconName: 'plus', onClick: () => openGiftForm({ members: overview.members, asAdmin: true, onSaved: reload }) })),
    list);
}

function giftRow(gift, reload) {
  const label = giftLabel(gift);
  const act = (action, message) => (event) => runBusy(event.currentTarget, async () => {
    await api.adminRestoreOrDeleteGift(gift.id, action);
    toast(message);
    await reload();
  });
  return h('article', { class: 'register__row' },
    h('div', null,
      h('h3', null, label),
      h('p', null, ['Para ' + gift.owner_label, gift.store_name, gift.price_range, gift.received_at && 'Recibido'].filter(Boolean).join(', '))),
    h('div', { class: 'register__actions' },
      button('Editar', { variant: 'quiet', 'aria-label': `Editar ${label}`, onClick: () => openGiftForm({ gift, ownerId: gift.owner_profile_id, asAdmin: true, onSaved: reload }) }),
      gift.is_archived
        ? button('Devolver a la lista', { variant: 'quiet', onClick: act('restore', 'Regalo restaurado') })
        : button('Retirar', { variant: 'quiet', 'aria-label': `Retirar ${label}`, onClick: act('archive', 'Regalo retirado') }),
      button('Eliminar', {
        class: 'btn btn--quiet btn--warn', 'aria-label': `Eliminar ${label}`, onClick: () => confirmSheet({
          title: 'Eliminar regalo', text: `"${label}" y su foto se borran para siempre. Si alguien llegara a haberlo comprado, conservará su registro con un aviso.`,
          confirmLabel: 'Eliminar para siempre', danger: true,
          onConfirm: async () => { await api.adminRestoreOrDeleteGift(gift.id, 'delete'); toast('Regalo eliminado'); await reload(); }
        })
      })));
}

/* --------------------------- Compras y notas ------------------------ */

/** Interruptor compartido. Nada se pide al servidor hasta que se activa. */
function reviewGuard(review, draw, what) {
  const box = checkbox({
    label: 'Modo revisión total (puede mostrar quién compró regalos)', name: 'review', checked: review.on,
    hint: review.own ? 'Se está mostrando todo, también lo de tu propia lista.' : 'Úsalo solo para resolver un problema. Tu propia lista sigue oculta.'
  });
  box.addEventListener('change', (event) => {
    if (!event.target.checked) {
      review.on = false;
      review.own = false;
      draw();
      return;
    }
    event.target.checked = false;
    confirmSheet({
      title: 'Activar modo revisión',
      text: `Verás ${what} de toda la familia, menos lo que tiene que ver con tu cumpleaños.`,
      confirmLabel: 'Activar',
      onConfirm: async () => { review.on = true; await draw(); }
    });
  });
  return h('div', { class: 'guard tx-kraft' }, box,
    review.on && !review.own && button('Ver incluso los de mi lista', {
      class: 'btn btn--quiet btn--warn', iconName: 'alert', onClick: () => confirmSheet({
        title: 'Esto arruina tu sorpresa',
        text: 'Vas a ver qué te compraron y quién. No hay forma de volver a no saberlo.',
        confirmLabel: 'Ver de todos modos', cancelLabel: 'Mejor no', danger: true,
        onConfirm: async () => { review.own = true; await draw(); }
      })
    }));
}

async function purchasesPanel({ review, draw }) {
  const guard = reviewGuard(review, draw, 'las compras');
  if (!review.on) {
    return h('div', null, guard, h('p', { class: 'section muted' }, 'Aquí puedes liberar una marca de "Ya lo compré" atorada, por ejemplo si alguien perdió su celular.'));
  }
  const purchases = await api.adminGetPurchasesAudit(review.own);
  return h('div', null, guard, purchases.length
    ? purchases.map((p) => h('article', { class: 'register__row' },
      h('div', null,
        h('h3', null, p.gift_label),
        h('details', { class: 'spoiler' },
          h('summary', { class: 'btn btn--quiet' }, h('span', { class: 'btn__label' }, `Para ${p.owner_label}. Ver quién lo compró`)),
          h('p', null, `${p.buyer_label}, el ${shortDate(p.created_at)}. Cumpleaños ${p.cycle_year}`))),
      h('div', { class: 'register__actions' }, button('Liberar marca', {
        variant: 'quiet', iconName: 'undo', 'aria-label': `Liberar la marca de ${p.gift_label}`, onClick: () => confirmSheet({
          title: 'Liberar marca', text: `"${p.gift_label}" volverá a aparecer como disponible y saldrá de la libreta de quien lo marcó. Confirma antes que de verdad no se compró.`,
          confirmLabel: 'Liberar', danger: true,
          onConfirm: async () => { await api.adminForceReleasePurchase(p.id); toast('Marca liberada'); await draw(); }
        })
      }))))
    : emptyState({ art: 'notebook', title: 'No hay compras apuntadas' }));
}

async function notesPanel({ review, draw }) {
  const guard = reviewGuard(review, draw, 'las notas secretas y las compras');
  if (!review.on) return h('div', null, guard, h('p', { class: 'section muted' }, 'Las notas pueden mencionar regalos, así que se muestran solo en modo revisión.'));
  const notes = await api.adminGetAllNotes(review.own);
  return h('div', null, guard, notes.length
    ? notes.map((n) => h('article', { class: 'register__row' },
      h('div', null, h('p', { class: 'gift__desc' }, n.body),
        h('p', null, `${n.author_label}, en la lista de ${n.target_label}, ${shortDate(n.created_at)}${n.note_type === 'cooperacha' ? '. Cooperacha' : ''}`)),
      h('div', { class: 'register__actions' }, button('Borrar nota', {
        class: 'btn btn--quiet btn--warn', iconName: 'trash', onClick: () => confirmSheet({
          title: 'Borrar nota', text: `Se borra la nota de ${n.author_label}. No se puede deshacer.`, confirmLabel: 'Borrar nota', danger: true,
          onConfirm: async () => { await api.adminDeleteNote(n.id); toast('Nota borrada'); await draw(); }
        })
      }))))
    : emptyState({ art: 'notebook', title: 'No hay notas' }));
}

/* ------------------------------- Ajustes ---------------------------- */

function settingsPanel({ overview, ctx, reload }) {
  const s = overview.settings;
  const save = form({
    submitLabel: 'Guardar ajustes',
    onSubmit: async (data) => {
      await api.adminUpdateSettings({
        site_title: String(data.get('site_title')).trim(), welcome_message: String(data.get('welcome_message')).trim(),
        require_manual_approval: data.has('require_manual_approval'), require_family_code: s.require_family_code
      });
      toast('Ajustes guardados');
      await ctx.reloadSession();
    }
  },
    field({ label: 'Título de la libreta', name: 'site_title', value: s.site_title, maxlength: 60, required: true }),
    field({ label: 'Mensaje de bienvenida', name: 'welcome_message', value: s.welcome_message, multiline: true, pencil: true, maxlength: 300 }),
    checkbox({ label: 'Aprobar a mano a quien se registre', name: 'require_manual_approval', checked: s.require_manual_approval, hint: 'Cada persona nueva espera a que la apruebes en Familiares.' }));

  const rotate = async () => {
    const { code } = await api.adminRotateFamilyCode();
    const link = familyLink(code);
    openSheet({ title: 'Enlace para la familia', onClose: reload },
      h('p', null, 'Compártelo por WhatsApp. Quien lo abra entra sin escribir ningún código.'),
      h('div', { class: 'code-slip' }, h('output', null, link)),
      h('div', { class: 'form__actions' }, button('Copiar enlace', { variant: 'primary', iconName: 'copy', onClick: async (event) => { const origin = event.currentTarget; if (await copyText(link)) sparkleBurst(origin); } })),
      h('p', { class: 'small muted' }, 'Cópialo ahora: la llave se guarda cifrada y no se puede volver a mostrar. Si lo pierdes, genera otra.'));
  };

  return h('div', { class: 'profile' },
    h('section', { class: 'panel' }, h('h2', null, 'La libreta'), save),
    h('section', { class: 'panel' },
      h('h2', null, 'Llave familiar'),
      h('p', { class: 'muted' }, s.require_family_code
        ? 'Activa. Solo se pueden registrar quienes abran el enlace con llave. Quienes ya tienen perfil siguen entrando igual.'
        : 'Apagada. Cualquiera que abra el enlace de la página puede registrarse.'),
      h('div', { class: 'form__actions' },
        s.require_family_code
          ? [
            button('Generar otra llave', { iconName: 'refresh', onClick: () => confirmSheet({ title: 'Generar otra llave', text: 'El enlace anterior dejará de servir para registrarse. Quienes ya entraron no pierden su acceso.', confirmLabel: 'Generar', onConfirm: rotate }) }),
            button('Apagar la llave', { variant: 'quiet', onClick: (event) => runBusy(event.currentTarget, async () => { await api.adminRotateFamilyCode(true); toast('Llave apagada'); await reload(); }) })]
          : button('Activar y crear enlace', { iconName: 'key', onClick: (event) => runBusy(event.currentTarget, rotate) }))));
}

/* ------------------------------ Respaldo ---------------------------- */

const LOG_TEXT = {
  admin_reclamado: 'Reclamo de administración', perfil_creado: 'Perfil nuevo', perfil_editado: 'Perfil editado',
  perfil_activado: 'Perfil activado', perfil_desactivado: 'Perfil desactivado', perfil_eliminado: 'Perfil eliminado',
  cuenta_eliminada: 'Cuenta eliminada', pin_restablecido: 'PIN nuevo', regalo_agregado: 'Regalo agregado',
  regalo_editado: 'Regalo editado', regalo_archivado: 'Regalo retirado', regalo_restaurado: 'Regalo restaurado',
  regalo_eliminado: 'Regalo eliminado', marca_liberada: 'Marca liberada', nota_eliminada: 'Nota eliminada',
  ajustes_guardados: 'Ajustes guardados', llave_renovada: 'Llave renovada', llave_desactivada: 'Llave apagada',
  ciclo_cerrado: 'Ciclo cerrado', respaldo_descargado: 'Respaldo descargado'
};

async function carePanel({ overview, reload }) {
  const log = await api.adminGetAuditLog();
  const lastYear = new Date().getFullYear() - 1;
  return h('div', { class: 'profile' },
    h('section', { class: 'panel' },
      h('h2', null, 'Bitácora'),
      log.length ? h('div', null, log.map((e) => h('article', { class: 'register__row' },
        h('div', null, h('span', null, LOG_TEXT[e.action] ?? e.action),
          h('p', null, [e.detail?.replace(/\.$/, ''), e.actor_label && `Por ${e.actor_label}`, shortDate(e.created_at)].filter(Boolean).join('. ')))))) : h('p', null, 'Sin movimientos.')),
    h('section', { class: 'panel' },
      h('h2', null, 'Mantenimiento'),
      h('div', { class: 'setting' },
        h('h3', null, 'Respaldo completo'),
        h('p', null, 'Descarga un archivo JSON para restaurar y un CSV para abrir en Excel. No incluye las fotos ni los PIN. Los archivos sí contienen las compras de tu lista: si no quieres enterarte, guárdalos sin abrirlos.'),
        button('Descargar respaldo (JSON y CSV)', { iconName: 'download', onClick: (event) => runBusy(event.currentTarget, downloadBackup) })),
      h('div', { class: 'setting' },
        h('h3', null, 'Cerrar un año'),
        h('p', null, 'Guarda en el archivo las compras y notas de cumpleaños anteriores para que ya no aparezcan. No borra nada.'),
        button('Cerrar años anteriores', {
          iconName: 'archive', onClick: () => confirmSheet({
            title: 'Cerrar años anteriores', text: 'Las compras, notas, ideas, cooperachas y pendientes de esos cumpleaños dejarán de verse en la libreta de todos. Siguen en el respaldo.',
            confirmLabel: 'Cerrar',
            extra: field({ label: 'Hasta el año', name: 'year', value: lastYear, inputmode: 'numeric', maxlength: 4 }),
            onConfirm: async (data) => { await api.adminArchiveOldCycle(Number(data.get('year')) || null); toast('Años cerrados'); await reload(); }
          })
        })),
      h('div', { class: 'setting' },
        h('h3', null, 'Espacio usado'),
        meter('Base de datos', overview.usage.database_bytes, 500 * 1048576, '500 MB'),
        meter('Fotos', overview.usage.image_bytes, 1024 * 1048576, '1 GB'),
        h('p', null, 'Límites del plan gratuito de Supabase.'))));
}

function meter(label, bytes, max, maxText) {
  const id = `uso-${label.length}`;
  return h('div', { class: 'meter', vars: { width: '100%' } },
    h('label', { for: id }, `${label}: ${bytesText(bytes)} de ${maxText}`),
    h('progress', { id, max, value: bytes ?? 0 }));
}

async function downloadBackup() {
  const backup = await api.adminExportBackup();
  const day = new Date().toISOString().slice(0, 10);
  downloadFile(`respaldo-libreta-${day}.json`, JSON.stringify(backup, null, 2), 'application/json');
  // Algunos navegadores ignoran dos descargas en el mismo instante.
  await new Promise((resolve) => setTimeout(resolve, 600));
  downloadFile(`respaldo-libreta-${day}.csv`, toCsv(backup), 'text/csv;charset=utf-8');
  toast('Respaldo descargado');
}

/** Una sola hoja: la primera columna dice de qué tabla viene cada renglón. */
function toCsv(backup) {
  const rows = Object.entries(backup).flatMap(([table, value]) => {
    if (Array.isArray(value)) return value.map((row) => ({ tabla: table, ...row }));
    return value && typeof value === 'object' ? [{ tabla: table, ...value }] : [];
  });
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [columns, ...rows.map((row) => columns.map((c) => row[c]))].map((cells) => cells.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}`; // La marca inicial hace que Excel respete los acentos
}
