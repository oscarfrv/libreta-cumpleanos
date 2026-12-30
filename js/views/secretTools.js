// Lo que la familia organiza sin que se entere la persona del cumpleaños:
// pendientes, ideas y cooperacha. El servidor rechaza estas consultas a su dueño.

import { h } from '../security.js';
import { icon } from '../icons.js';
import { button, confirmSheet, field, foldPanel, form, openSheet, runBusy, sectionState, toast } from '../ui.js';
import { AppError } from '../supabaseClient.js';
import {
  checkSimilarGifts, confirmContribution, createBirthdayTask, createGiftIdea, createGroupFund, deleteBirthdayTask, deleteGiftIdea,
  hasExpansion, registerContribution, removeContribution, updateBirthdayTask, updateGiftIdeaStatus, updateGroupFundStatus
} from '../api.js';
import { moneyText, plural, shortDate } from '../utils.js';
import { sparkleBurst } from '../confetti.js';
import { play } from '../sound.js';

const textOf = (data, name) => String(data.get(name) ?? '').trim();

// Qué paneles dejó abiertos cada quien, para no cerrarlos al refrescar.
const opened = new Map();
const remember = (key) => ({ open: opened.get(key) ?? false, onToggle: (open) => opened.set(key, open) });

/* ---------------------------- Pendientes ---------------------------- */

const TASK_HINTS = ['Elegir el regalo', 'Comprar la tarjeta', 'Organizar la cooperacha'];

export function taskList(ctx, tasks) {
  return h('ul', { class: 'tasks' }, tasks.map((task) => h('li', { class: 'tasks__row' },
    h('label', { class: 'check' },
      h('input', {
        type: 'checkbox', checked: task.is_done,
        onChange: async (event) => {
          const box = event.currentTarget;
          box.disabled = true;
          try {
            await updateBirthdayTask(task.id, box.checked);
            await ctx.refresh();
          } catch (error) {
            box.checked = !box.checked;
            box.disabled = false;
            toast(error.message, 'error');
          }
        }
      }),
      h('span', { class: 'check__text' }, h('span', { class: 'tasks__title' }, task.title), task.is_done && task.done_by_label && h('small', null, `Listo, por ${task.done_by_label}`))),
    task.can_delete && h('button', {
      type: 'button', class: 'icon-btn', dataset: { label: 'Borrar' }, 'aria-label': `Borrar el pendiente ${task.title}`,
      onClick: (event) => runBusy(event.currentTarget, async () => { await deleteBirthdayTask(task.id); toast('Pendiente borrado'); await ctx.refresh(); })
    }, icon('trash')))));
}

export function tasksPanel(ctx, owner, result) {
  const pending = result.data?.filter((t) => !t.is_done).length ?? 0;
  return foldPanel({ title: 'Pendientes del cumpleaños', note: result.data?.length ? (pending ? plural(pending, 'por hacer', 'por hacer') : 'Todo listo') : 'Repártanse lo que falta', ...remember(`tasks:${owner.id}`) },
    sectionState(result, (tasks) => {
      const add = form({
        submitLabel: 'Agregar pendiente', submitVariant: 'line',
        onSubmit: async (data) => {
          const title = textOf(data, 'title');
          if (!title) throw new AppError('Escribe qué falta por hacer.', 'title');
          await createBirthdayTask(owner.id, title);
          toast('Pendiente agregado');
          delete add.dataset.dirty;
          await ctx.refresh();
        }
      }, field({ label: '¿Qué falta?', name: 'title', maxlength: 160, placeholder: TASK_HINTS[tasks.length % TASK_HINTS.length] }));
      return [h('p', { class: 'small muted' }, `${owner.label} no puede ver esta sección.`), tasks.length > 0 && taskList(ctx, tasks), add].filter(Boolean);
    }));
}

/* ------------------------------- Ideas ------------------------------ */

const IDEA_STATUS = { open: 'Por decidir', accepted: 'Nos gusta', rejected: 'Descartada' };

export function ideasPanel(ctx, owner, result) {
  const count = result.data?.length ?? 0;
  return foldPanel({ title: 'Ideas de la familia', note: count ? plural(count, 'idea', 'ideas') : 'Propón algo que no esté en la lista', ...remember(`ideas:${owner.id}`) },
    sectionState(result, (ideas) => [
      h('p', { class: 'small muted' }, `${owner.label} no puede ver estas ideas. Aceptar una no la agrega a su lista.`),
      ideas.length > 0 && h('div', { class: 'ideas' }, ideas.map((idea) => ideaRow(ctx, idea))),
      ideaForm(ctx, owner)
    ].filter(Boolean)));
}

function ideaRow(ctx, idea) {
  const change = (status) => (event) => runBusy(event.currentTarget, async () => { await updateGiftIdeaStatus(idea.id, status); await ctx.refresh(); });
  return h('article', { class: `idea idea--${idea.status}` },
    h('div', null,
      h('h3', null, idea.title),
      idea.description && h('p', null, idea.description),
      h('p', { class: 'idea__meta' }, h('strong', null, IDEA_STATUS[idea.status]), ` La propuso ${idea.is_mine ? 'tu perfil' : idea.author_label}, ${shortDate(idea.created_at)}`)),
    h('div', { class: 'idea__actions' },
      idea.status !== 'accepted' && button('Nos gusta', { variant: 'quiet', iconName: 'check', 'aria-label': `Marcar que nos gusta ${idea.title}`, onClick: change('accepted') }),
      idea.status !== 'rejected' && button('Descartar', { variant: 'quiet', iconName: 'close', 'aria-label': `Descartar ${idea.title}`, onClick: change('rejected') }),
      idea.status !== 'open' && button('Volver a decidir', { variant: 'quiet', iconName: 'undo', onClick: change('open') }),
      idea.can_delete && button('Borrar', { variant: 'quiet', iconName: 'trash', 'aria-label': `Borrar la idea ${idea.title}`, onClick: () => confirmSheet({
        title: 'Borrar esta idea', text: `"${idea.title}" dejará de aparecer para toda la familia.`, confirmLabel: 'Borrar idea', danger: true,
        onConfirm: async () => { await deleteGiftIdea(idea.id); toast('Idea borrada'); await ctx.refresh(); }
      }) })));
}

function ideaForm(ctx, owner) {
  const hint = h('div', { role: 'status' });
  const el = form({
    submitLabel: 'Proponer idea', submitVariant: 'line',
    onSubmit: async (data) => {
      const title = textOf(data, 'title');
      if (!title) throw new AppError('Escribe tu idea.', 'title');
      await createGiftIdea(owner.id, title, textOf(data, 'description'));
      saved('Idea guardada', el);
      await ctx.refresh();
    }
  },
    field({ label: 'Tu idea', name: 'title', maxlength: 160 }), hint,
    field({ label: 'Detalles', name: 'description', multiline: true, pencil: true, optional: true, maxlength: 600 }));
  watchSimilar(el, hint, { ownerId: owner.id });
  return el;
}

/** Aviso y destellos comunes al guardar algo. */
export function saved(message, formEl) {
  if (formEl) delete formEl.dataset.dirty;
  play('pen');
  sparkleBurst(formEl?.querySelector('[type="submit"]'));
  toast(message);
}

/**
 * Detector de regalos parecidos. Solo avisa: nunca impide guardar, y si la
 * función todavía no existe en la base simplemente no aparece.
 */
export function watchSimilar(formEl, slot, { ownerId, excludeId }) {
  let timer = 0;
  let ticket = 0;
  let lastAsked = '';
  const value = (name) => String(formEl.elements.namedItem(name)?.value ?? '').trim();
  formEl.addEventListener('input', (event) => {
    if (!['title', 'store_name', 'product_url', 'owner_id'].includes(event.target.name)) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const query = { title: value('title'), store_name: value('store_name'), product_url: value('product_url'), excludeId };
      const owner = ownerId ?? value('owner_id');
      const asked = JSON.stringify([owner, query]);
      if (!hasExpansion() || !owner || asked === lastAsked) return;
      lastAsked = asked;
      if (query.title.length < 3 && !query.product_url) { slot.replaceChildren(); return; }
      const mine = ++ticket;
      try {
        const found = await checkSimilarGifts(owner, query);
        if (mine !== ticket || !slot.isConnected) return;
        slot.replaceChildren(found.length ? similarNote(found) : '');
      } catch { /* es una ayuda: si falla, se sigue escribiendo igual */ }
    }, 500);
  });
}

function similarNote(found) {
  const names = found.map((x) => `"${x.label}"${x.source === 'idea' ? ' (idea)' : x.is_draft ? ' (borrador)' : ''}`);
  return h('p', { class: 'similar' }, icon('alert'), h('span', null,
    h('strong', null, 'Se parece a algo que ya está: '), `${names.join(', ')}. Si es otra cosa, puedes guardarlo igual.`));
}

/* ----------------------------- Cooperacha --------------------------- */

const readAmount = (data, name) => {
  const amount = Number(textOf(data, name).replace(/[$\s,]/g, ''));
  if (!Number.isFinite(amount) || amount < 0.01) throw new AppError('Escribe una cantidad mayor que cero, por ejemplo 250.', name);
  return Math.round(amount * 100) / 100;
};

export function fundsSection(ctx, owner, result) {
  return h('section', { class: 'funds' },
    h('h3', { class: 'funds__title' }, 'Cooperacha'),
    sectionState(result, (funds) => [
      h('p', { class: 'small muted' }, 'Aquí solo se lleva la cuenta. El dinero se entrega en persona o como ustedes acuerden.'),
      funds.map((fund) => fundCard(ctx, fund)),
      button('Abrir una cooperacha', { iconName: 'coop', onClick: () => newFund(ctx, owner) })
    ]));
}

function fundCard(ctx, fund) {
  const isOpen = fund.status === 'open';
  const promised = Math.min(100, ((Number(fund.confirmed_amount) + Number(fund.committed_amount)) / fund.goal_amount) * 100);
  const state = { open: null, completed: 'Terminada', cancelled: 'Cancelada' }[fund.status];
  return h('article', { class: `fund fund--${fund.status}` },
    h('header', null, h('h4', null, fund.title), state && h('span', { class: 'fund__state' }, state)),
    h('p', { class: 'fund__sum num' }, h('strong', null, moneyText(fund.confirmed_amount)), ` reunidos de ${moneyText(fund.goal_amount)}`),
    h('div', {
      class: 'fund__bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': fund.percent,
      'aria-label': `Avance de ${fund.title}`, 'aria-valuetext': `${fund.percent}% confirmado`,
      vars: { '--done': fund.percent / 100, '--promised': promised / 100 }
    }, h('i', { class: 'fund__promised' }), h('i', { class: 'fund__done' })),
    h('p', { class: 'fund__facts num' },
      h('span', null, `${fund.percent}% confirmado`),
      h('span', null, Number(fund.remaining_amount) ? `Faltan ${moneyText(fund.remaining_amount)}` : 'Meta cumplida'),
      Number(fund.committed_amount) > 0 && h('span', null, `${moneyText(fund.committed_amount)} por confirmar`),
      fund.deadline && h('span', null, `Fecha límite: ${shortDate(`${fund.deadline}T12:00:00`)}`)),
    fund.contributions.length > 0 && h('ul', { class: 'fund__people' }, fund.contributions.map((c) => h('li', null,
      h('div', null,
        h('span', null, c.is_mine ? 'Tú' : c.person_label, ', ', h('b', { class: 'num' }, moneyText(c.amount))),
        h('small', null, c.is_confirmed ? 'Confirmado' : 'Comprometido, falta entregarlo', c.note ? `. ${c.note}` : '')),
      h('div', { class: 'fund__acts' },
        !c.is_confirmed && fund.can_manage && button('Ya lo recibí', {
          variant: 'quiet', iconName: 'check', 'aria-label': `Confirmar que recibí la aportación de ${c.person_label}`,
          onClick: (event) => runBusy(event.currentTarget, async () => { await confirmContribution(c.id); toast('Aportación confirmada'); await ctx.refresh(); })
        }),
        (fund.can_manage || (c.is_mine && !c.is_confirmed)) && button('Quitar', {
          variant: 'quiet', iconName: 'trash', 'aria-label': `Quitar la aportación de ${c.person_label}`,
          onClick: () => confirmSheet({
            title: 'Quitar esta aportación', confirmLabel: 'Quitar aportación', danger: true,
            text: `Los ${moneyText(c.amount)} de ${c.is_mine ? 'tu parte' : c.person_label} dejarán de contar para "${fund.title}".`,
            onConfirm: async () => { await removeContribution(c.id); toast('Aportación quitada'); await ctx.refresh(); }
          })
        }))))),
    h('div', { class: 'form__actions' },
      isOpen && button('Aportar', { variant: 'primary', iconName: 'coop', 'aria-label': `Aportar a ${fund.title}`, onClick: () => contribute(ctx, fund) }),
      fund.can_manage && (isOpen
        ? button('Cerrar cooperacha', { variant: 'quiet', onClick: () => closeFund(ctx, fund) })
        : button('Volver a abrir', { variant: 'quiet', iconName: 'undo', onClick: (event) => runBusy(event.currentTarget, async () => { await updateGroupFundStatus(fund.id, 'open'); await ctx.refresh(); }) }))));
}

function newFund(ctx, owner) {
  const sheet = openSheet({ title: 'Abrir una cooperacha', small: true },
    h('p', { class: 'muted' }, `${owner.label} no se entera. Tú confirmas cada aportación cuando recibas el dinero.`),
    form({
      submitLabel: 'Abrir cooperacha',
      onSubmit: async (data, el) => {
        const title = textOf(data, 'title');
        if (!title) throw new AppError('Escribe para qué es la cooperacha.', 'title');
        await createGroupFund(owner.id, { title, goal: readAmount(data, 'goal'), deadline: textOf(data, 'deadline') });
        saved('Cooperacha abierta', el);
        sheet.close();
        await ctx.refresh();
      }
    },
      field({ label: '¿Para qué regalo es?', name: 'title', maxlength: 160 }),
      field({ label: 'Meta en pesos', name: 'goal', inputmode: 'decimal', maxlength: 12, placeholder: '1500' }),
      field({ label: 'Fecha límite', name: 'deadline', type: 'date', optional: true })));
}

function contribute(ctx, fund) {
  const sheet = openSheet({ title: 'Aportar', small: true },
    h('p', { class: 'muted' }, `Para "${fund.title}". Quedará como comprometido hasta que ${fund.can_manage ? 'confirmes' : `${fund.creator_label} confirme`} que recibió el dinero.`),
    form({
      submitLabel: 'Comprometer mi parte',
      onSubmit: async (data, el) => {
        await registerContribution(fund.id, readAmount(data, 'amount'), textOf(data, 'note'));
        saved('Tu parte quedó apuntada', el);
        sheet.close();
        await ctx.refresh();
      }
    },
      field({ label: 'Cantidad en pesos', name: 'amount', inputmode: 'decimal', maxlength: 12, placeholder: '200' }),
      field({ label: 'Nota', name: 'note', optional: true, maxlength: 200, placeholder: 'Te lo doy el viernes' })));
}

function closeFund(ctx, fund) {
  let status = 'completed';
  confirmSheet({
    title: 'Cerrar la cooperacha',
    text: 'Nadie más podrá aportar. Las aportaciones se quedan guardadas y puedes volver a abrirla.',
    confirmLabel: 'Cerrar cooperacha', cancelLabel: 'Seguir juntando',
    extra: field({ label: '¿Cómo terminó?', name: 'status', options: [['completed', 'Ya se juntó o ya se compró'], ['cancelled', 'Se canceló']], value: status, onChange: (event) => { status = event.target.value; } }),
    onConfirm: async () => { await updateGroupFundStatus(fund.id, status); toast('Cooperacha cerrada'); await ctx.refresh(); }
  });
}
