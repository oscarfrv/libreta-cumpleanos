import { h } from '../security.js';
import { icon, ornament } from '../icons.js';
import { button, field, form, birthdayFields, readPerson, readPin, seal, tabs } from '../ui.js';
import { AppError } from '../supabaseClient.js';
import { registerFamilyMember, loginExistingMember, logoutCurrentSession } from '../api.js';
import { storedFamilyKey, forgetFamilyKey } from '../utils.js';

import { turnPage, unwrapRibbon } from '../motion.js';

export function render(ctx) {
  const panel = h('div', { role: 'tabpanel', 'aria-label': 'Entrar a la libreta' });
  const show = (id) => panel.replaceChildren(id === 'new' ? newMemberForm(ctx) : returningForm(ctx));
  show('new');
  unwrapRibbon('bienvenida');

  return h('div', { class: 'entry tx-wrap' },
    h('div', { class: 'entry__card' },
      h('div', { class: 'entry__cover tx-wrap--pine on-pine', dataset: { festive: '' } },
        h('div', null,
          h('span', { class: 'bow-glint' }, ornament('bow'), ornament('star', 'bow-glint__star')),
          h('h1', null, ctx.config.site_title),
          ctx.config.welcome_message && h('p', { dataset: { ink: '' } }, ctx.config.welcome_message)),
        ornament('box')),
      h('div', { class: 'entry__band grosgrain grosgrain--wax', 'aria-hidden': 'true' }, seal({ iconName: 'gift' })),
      h('div', { class: 'entry__form' },
        tabs({
          label: 'Forma de entrar', selected: 'new', onSelect: (id) => { show(id); turnPage(panel); },
          items: [{ id: 'new', text: 'Soy nuevo' }, { id: 'back', text: 'Ya tengo perfil' }]
        }),
        panel,
        h('p', { class: 'entry__privacy' }, 'Sin correo ni contraseña. Tus datos solo los ve tu familia.'))));
}

function newMemberForm(ctx) {
  const keySlot = h('div', { hidden: true });
  const askForKey = () => {
    if (!keySlot.hidden) return;
    keySlot.append(field({ label: 'Llave familiar', name: 'family_code', autocomplete: 'off', autocapitalize: 'characters', hint: 'Viene en el enlace que comparte quien administra la libreta.' }));
    keySlot.hidden = false;
  };
  // Con un enlace que ya trae la llave no se pregunta nada.
  if (ctx.config.require_family_code && !storedFamilyKey()) askForKey();

  return form({
    submitLabel: 'Entrar a la libreta',
    onSubmit: async (data) => {
      const person = readPerson(data);
      const pin = readPin(data, 'pin');
      const code = String(data.get('family_code') ?? '').trim() || storedFamilyKey();
      try {
        await registerFamilyMember(person, pin, code);
      } catch (error) {
        if (error.kind === 'family_code') {
          forgetFamilyKey();
          askForKey();
        }
        throw error;
      }
      forgetFamilyKey();
      await ctx.restart();
    }
  },
    h('div', { class: 'form__row' },
      field({ label: 'Nombre(s)', name: 'first_name', maxlength: 60, required: true, autocomplete: 'given-name' }),
      field({ label: 'Apellidos', name: 'last_name', maxlength: 80, required: true, autocomplete: 'family-name' })),
    birthdayFields(),
    field({ label: 'Apodo corto', name: 'display_name', maxlength: 40, optional: true, autocomplete: 'nickname', hint: 'Como te dicen en casa.' }),
    field({ label: 'PIN de 4 números', name: 'pin', pin: true, optional: true, hint: 'Sirve para recuperar tu lista y tus compras si cambias de celular.' }),
    keySlot);
}

function returningForm(ctx) {
  return form({
    submitLabel: 'Abrir mi perfil',
    onSubmit: async (data) => {
      const first = String(data.get('first_name') ?? '').trim();
      const last = String(data.get('last_name') ?? '').trim();
      if (!first) throw new AppError('Escribe tu nombre.', 'first_name');
      if (!last) throw new AppError('Escribe tus apellidos.', 'last_name');
      await loginExistingMember(first, last, readPin(data, 'pin', { required: true }));
      await ctx.restart();
    }
  },
    h('p', { class: 'muted' }, 'Escribe tu nombre igual que cuando te registraste. No importan las mayúsculas ni los acentos.'),
    h('div', { class: 'form__row' },
      field({ label: 'Nombre(s)', name: 'first_name', maxlength: 60, required: true, autocomplete: 'given-name' }),
      field({ label: 'Apellidos', name: 'last_name', maxlength: 80, required: true, autocomplete: 'family-name' })),
    field({ label: 'PIN de 4 números', name: 'pin', pin: true, required: true, hint: 'Si no lo recuerdas, quien administra la libreta puede darte uno nuevo.' }));
}

/** Perfil creado pero en espera de aprobación, o desactivado. */
export function renderWaiting(ctx) {
  const active = ctx.session.is_active;
  return h('div', { class: 'waiting' },
    ornament(active ? 'envelope' : 'emptyBox'),
    h('h1', null, active ? 'Tu perfil está en espera' : 'Tu perfil está desactivado'),
    h('p', null, active
      ? 'Quien administra la libreta tiene que aprobar tu entrada. Avísale que ya te registraste y vuelve a revisar.'
      : 'Habla con quien administra la libreta para volver a activarlo.'),
    h('div', { class: 'form__actions' },
      button('Revisar de nuevo', { variant: 'primary', iconName: 'refresh', onClick: () => ctx.restart() }),
      h('button', { type: 'button', class: 'btn btn--line', onClick: async () => { await logoutCurrentSession(); await ctx.restart(); } },
        icon('logout'), h('span', { class: 'btn__label' }, 'Usar otro perfil'))));
}
