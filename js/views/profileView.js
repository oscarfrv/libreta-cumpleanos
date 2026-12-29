import { h } from '../security.js';
import { button, confirmSheet, field, form, linkButton, openSheet, personFields, preferenceFields, readPerson, readPin, toast } from '../ui.js';
import { AppError } from '../supabaseClient.js';
import { changeMyPin, deleteMyAccount, logoutCurrentSession, updateMyProfile } from '../api.js';
import { claimAdminCard } from './homeView.js';

export async function render(ctx) {
  const { profile, is_admin: isAdmin } = ctx.session;

  const details = form({
    submitLabel: 'Guardar cambios',
    onSubmit: async (data) => {
      await updateMyProfile(readPerson(data));
      toast('Perfil guardado');
      await ctx.reloadSession();
    }
  },
    personFields(profile),
    h('h2', null, 'Tallas y gustos'),
    h('p', { class: 'muted' }, 'La familia los ve en tu lista. Llena solo lo que quieras.'),
    preferenceFields(profile.preferences));

  return h('div', null,
    h('header', { class: 'view-head' }, h('h1', null, 'Mi perfil')),
    h('section', { class: 'switch tx-kraft', 'aria-label': 'Cambiar de persona' },
      h('div', null,
        h('p', { class: 'switch__who' }, 'Estás usando la libreta como ', h('strong', null, `${profile.first_name} ${profile.last_name}`)),
        h('p', { class: 'small' }, '¿Comparten este celular o tableta? Al cambiar de persona no se borra tu lista ni tus compras.')),
      button('Cambiar de persona', { iconName: 'family', onClick: () => logoutSheet(ctx) })),
    h('div', { class: 'profile' },
      h('section', { class: 'panel' }, h('h2', null, 'Mis datos'), details),
      h('section', { class: 'panel' },
        h('h2', null, 'Mi cuenta'),
        isAdmin && h('div', { class: 'setting' },
          h('h3', null, 'Administración'),
          h('p', null, 'Eres la única persona que administra esta libreta.'),
          linkButton('Abrir el escritorio', '#/admin', { iconName: 'desk' })),
        claimAdminCard(ctx),
        h('div', { class: 'setting' },
          h('h3', null, 'PIN'),
          h('p', null, profile.has_pin
            ? 'Con tu nombre y este PIN puedes abrir tu perfil en otro celular.'
            : 'No tienes PIN. Sin él no podrás recuperar tu lista ni tus compras si cambias de celular.'),
          button(profile.has_pin ? 'Cambiar mi PIN' : 'Crear mi PIN', { iconName: 'key', onClick: () => pinSheet(ctx) })),
        h('div', { class: 'setting' },
          h('h3', null, 'Eliminar mi cuenta'),
          isAdmin
            ? h('p', null, 'La cuenta de administrador no se puede borrar desde aquí, porque la libreta se quedaría sin quien la cuide. El archivo QUERIES_UTILES_ADMIN.sql explica cómo pasarla a otra persona.')
            : [h('p', null, 'Borra tu perfil, tu lista, tus fotos y tus notas.'),
              button('Eliminar mi cuenta', { variant: 'quiet', class: 'btn btn--quiet btn--warn', iconName: 'trash', onClick: () => deleteSheet(ctx) })]))));
}

function pinSheet(ctx) {
  const hasPin = ctx.session.profile.has_pin;
  const sheet = openSheet({ title: hasPin ? 'Cambiar mi PIN' : 'Crear mi PIN', small: true }, form({
    submitLabel: 'Guardar PIN',
    onSubmit: async (data) => {
      const current = hasPin ? readPin(data, 'current_pin', { required: true }) : null;
      const next = readPin(data, 'new_pin', { required: true });
      if (next !== readPin(data, 'repeat_pin', { required: true })) throw new AppError('Los dos PIN no son iguales.', 'repeat_pin');
      await changeMyPin(current, next);
      sheet.close();
      toast('PIN guardado');
      await ctx.reloadSession();
    }
  },
    hasPin && field({ label: 'PIN actual', name: 'current_pin', pin: true }),
    field({ label: 'PIN nuevo', name: 'new_pin', pin: true, hint: 'Cuatro números que no sean tu fecha de cumpleaños.' }),
    field({ label: 'Repite el PIN nuevo', name: 'repeat_pin', pin: true })));
}

function logoutSheet(ctx) {
  const hasPin = ctx.session.profile.has_pin;
  confirmSheet({
    title: 'Cambiar de persona',
    text: hasPin
      ? 'Se cierra tu sesión solo en este dispositivo. Tu lista y tus compras se quedan guardadas. Para volver necesitarás tu nombre, tus apellidos y tu PIN.'
      : 'Todavía no tienes PIN. Si sales ahora, tu lista y tus compras se quedan guardadas, pero no podrás volver a entrar hasta que quien administra te dé uno. Mejor crea tu PIN primero, más abajo en esta página.',
    confirmLabel: hasPin ? 'Salir y cambiar' : 'Salir sin PIN', danger: !hasPin,
    onConfirm: async () => { await logoutCurrentSession(); await ctx.restart(); }
  });
}

function deleteSheet(ctx) {
  confirmSheet({
    title: 'Eliminar mi cuenta',
    text: 'Esto no se puede deshacer. Se borran tu perfil, tu lista y tus fotos. Los regalos que marcaste como comprados quedan libres para los demás.',
    confirmLabel: 'Eliminar para siempre', danger: true,
    extra: field({ label: 'Escribe ELIMINAR para confirmar', name: 'word', autocomplete: 'off', autocapitalize: 'characters' }),
    onConfirm: async (data) => {
      if (String(data.get('word') ?? '').trim().toUpperCase() !== 'ELIMINAR') throw new AppError('Escribe la palabra ELIMINAR para continuar.', 'word');
      await deleteMyAccount();
      await ctx.restart();
    }
  });
}
