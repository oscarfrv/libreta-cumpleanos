import { h } from './security.js';
import { icon, ornament } from './icons.js';
import { closeAllSheets, button, errorState, openSheet, runBusy, skeleton, toast } from './ui.js';
import { translateError } from './supabaseClient.js';
import { getDirectory, getMySession, getNotifications, getPublicConfig, optional, recheckExpansion } from './api.js';
import { captureFamilyKey, timeAgo } from './utils.js';
import { clearCache, expireAll, forgetStaleCopies, staleSince, usedStaleCopy } from './cache.js';
import { cleanupMotion, enhanceView, slideBookmark, startMotion } from './motion.js';
import { applyCalendar } from './seasons.js';
import { play } from './sound.js';
import * as onboarding from './views/onboardingView.js';
import * as home from './views/homeView.js';
import * as family from './views/familyView.js';
import * as wishlist from './views/wishlistView.js';
import * as purchases from './views/myPurchasesView.js';
import * as memories from './views/memoriesView.js';
import * as profile from './views/profileView.js';
import * as admin from './views/adminView.js';

const main = document.getElementById('contenido');
const header = document.getElementById('site-header');
const tabBar = document.getElementById('tab-bar');
const offline = document.getElementById('offline-banner');

const ctx = { config: null, session: null, refresh, restart, reloadSession, sync };
let renderTicket = 0;
let refreshFailed = false;
let lastGoodAt = 0; // Cuándo se dibujó por última vez con datos recién traídos
let lastRoute = null;
let bellRang = false;

/* ------------------------------- Rutas ------------------------------ */

function currentRoute() {
  const [path] = location.hash.replace(/^#/, '').split('?');
  const [name = '', param] = path.split('/').filter(Boolean);
  switch (name) {
    case '': return { id: 'home', view: home };
    case 'familia': return { id: 'family', view: family };
    case 'mis-compras': return { id: 'purchases', view: purchases };
    case 'recuerdos':
      if (!param || /^[0-9a-f-]{36}$/i.test(param)) return { id: 'memories', view: memories, param };
      break;
    case 'perfil': return { id: 'profile', view: profile };
    case 'lista':
      if (/^[0-9a-f-]{36}$/i.test(param ?? '')) {
        return { id: param === ctx.session.profile.id ? 'mine' : 'family', view: wishlist, param, loading: 'cards' };
      }
      break;
    case 'admin':
      if (ctx.session.is_admin) return { id: 'admin', view: admin };
      break;
  }
  return null;
}

function navItems() {
  const items = [
    { id: 'home', href: '#/', text: 'Inicio', iconName: 'home' },
    { id: 'family', href: '#/familia', text: 'Familia', iconName: 'family' },
    { id: 'mine', href: `#/lista/${ctx.session.profile.id}`, text: 'Mi lista', iconName: 'gift' },
    { id: 'purchases', href: '#/mis-compras', text: 'Mis compras', iconName: 'bag' },
    { id: 'profile', href: '#/perfil', text: 'Perfil', iconName: 'user' }
  ];
  return items;
}

/* ------------------------------ Dibujar ----------------------------- */

function showChrome(visible) {
  header.hidden = !visible;
  tabBar.hidden = !visible;
}

function drawNavigation(activeId, members) {
  const link = ({ id, href, text, iconName }, withIcon) =>
    h('a', { href, 'aria-current': id === activeId ? 'page' : null }, withIcon && icon(iconName), h('span', null, text));
  const alerts = members.filter((m) => m.is_within_month);
  let notices = null;
  const openBell = () => {
    const sheet = openSheet({ title: 'Avisos', small: true }, home.noticesPanel(members, () => sheet.close(), notices, ctx));
  };
  const all = navItems();
  const top = [...all.slice(0, 4), { id: 'memories', href: '#/recuerdos', text: 'Recuerdos' }, all[4],
    ...(ctx.session.is_admin ? [{ id: 'admin', href: '#/admin', text: 'Escritorio' }] : [])];
  const ring = alerts.length > 0 && !bellRang;
  bellRang ||= ring;
  let bell = home.bellButton(alerts.length, openBell, { ring });
  header.replaceChildren(h('div', { class: 'site-header__inner' },
    h('a', { class: 'brand', href: '#/' }, ornament('bowSmall'), h('span', null, ctx.config.site_title)),
    h('nav', { class: 'top-nav', 'aria-label': 'Navegación' }, top.map((item) => link(item, false))),
    bell), h('div', { id: 'scroll-gold', class: 'scroll-gold-progress', 'aria-hidden': 'true' }));
  // En celular el escritorio se abre desde Perfil: cinco pestañas es el máximo cómodo.
  tabBar.replaceChildren(...navItems().map((item) => link(item.id === 'profile' && ['admin', 'memories'].includes(activeId) ? { ...item, id: activeId } : item, true)));
  slideBookmark('barra', tabBar.querySelector('[aria-current]'), '::before');

  // Los avisos llegan después: la página no espera por ellos.
  if (!members.length) return;
  optional(getNotifications()).then((result) => {
    notices = result;
    if (!result.data || !bell.isConnected) return;
    const next = home.bellButton(result.data.unread, openBell, { isNews: true });
    bell.replaceWith(next);
    bell = next;
  }, () => {});
}

function setTitle() {
  const heading = main.querySelector('h1')?.textContent;
  document.title = heading && document.body.dataset.view !== 'onboarding' && heading !== ctx.config.site_title
    ? `${heading} · ${ctx.config.site_title}` : ctx.config.site_title;
}

/** Dibuja la ruta actual. Con quiet = true conserva el sitio donde estaba la persona. */
async function renderRoute({ quiet = false } = {}) {
  const ticket = ++renderTicket;

  if (!ctx.session.has_profile || !ctx.session.is_approved || !ctx.session.is_active) {
    showChrome(false);
    document.body.dataset.view = 'onboarding';
    main.replaceChildren(ctx.session.has_profile ? onboarding.renderWaiting(ctx) : onboarding.render(ctx));
    enhanceView(main.firstElementChild);
    setTitle();
    return;
  }

  const route = currentRoute();
  if (!route) {
    location.replace('#/');
    return;
  }
  document.body.dataset.view = route.id;
  applyCalendar();
  showChrome(true);
  forgetStaleCopies();
  const waiting = quiet ? null : setTimeout(() => {
    if (ticket !== renderTicket) return; // Ya se pidió otra página: no tapar lo que dibujó
    main.replaceChildren(skeleton(route.loading));
    scrollTo(0, 0);
  }, 120);
  if (!header.hasChildNodes()) drawNavigation(route.id, []);

  try {
    const [content, directory] = await Promise.all([route.view.render(ctx, route.param), getDirectory()]);
    if (ticket !== renderTicket) return;
    clearTimeout(waiting);
    refreshFailed = false;
    if (!usedStaleCopy()) lastGoodAt = Date.now();
    const scroll = scrollY;
    const path = location.hash;
    main.replaceChildren(content);
    drawNavigation(route.id, directory.members);
    setTitle();
    if (quiet) {
      scrollTo(0, scroll);
    } else {
      if (lastRoute !== null && lastRoute !== path) play('paper');
      scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
    lastRoute = path;
    enhanceView(content, { entering: !quiet });
  } catch (raw) {
    if (ticket !== renderTicket) return;
    clearTimeout(waiting);
    const error = translateError(raw);
    if (error.kind === 'session') {
      await restart();
      return;
    }
    if (error.kind === 'forbidden') {
      clearCache();
      location.replace('#/');
      return;
    }
    if (quiet && error.kind === 'network') { // Mejor lo que ya estaba que una página vacía
      refreshFailed = true;
      return;
    }
    refreshFailed = false;
    drawNavigation(route.id, []);
    cleanupMotion();
    main.replaceChildren(errorState(error, () => renderRoute()));
  } finally {
    if (ticket === renderTicket) updateConnection();
  }
}

/* ------------------------------ Contexto ---------------------------- */

function refresh() {
  return renderRoute({ quiet: true });
}

const isBusy = () => Boolean(document.querySelector('dialog[open], form[data-dirty]'));
const isWriting = () => Boolean(main.querySelector('form[data-dirty]'));

/** Botón "Actualizar": pide todo de nuevo y dice qué pasó. */
async function sync() {
  if (isWriting()) {
    toast('Guarda o borra lo que estás escribiendo antes de actualizar.', 'error');
    return;
  }
  expireAll();
  recheckExpansion();
  [ctx.config, ctx.session] = await Promise.all([getPublicConfig(), getMySession()]);
  await renderRoute({ quiet: true });
  if (refreshFailed || usedStaleCopy()) toast('Todavía no hay conexión. Sigues viendo la última copia.', 'error');
  else toast('Todo está al día');
}

/** Vuelve a leer sesión y ajustes sin mover a la persona de donde está. */
async function reloadSession() {
  [ctx.config, ctx.session] = await Promise.all([getPublicConfig(), getMySession()]);
  await renderRoute({ quiet: true });
}

/** Tras entrar, salir o cambiar de rol: empieza de nuevo desde Inicio. */
async function restart() {
  clearCache();
  closeAllSheets();
  header.replaceChildren();
  [ctx.config, ctx.session] = await Promise.all([getPublicConfig(), getMySession()]);
  history.replaceState(null, '', '#/');
  await renderRoute();
}

async function boot() {
  captureFamilyKey();
  try {
    [ctx.config, ctx.session] = await Promise.all([getPublicConfig(), getMySession()]);
  } catch (raw) {
    showChrome(false);
    // Si no cargó la librería, solo una recarga completa vuelve a pedirla.
    main.replaceChildren(errorState(translateError(raw), () => location.reload()));
    return;
  }
  await renderRoute();
  if (ctx.session.has_profile && ctx.session.is_approved && ctx.session.is_active) {
    getDirectory().then(({ members }) => home.notifyUpcoming(members), () => {});
  }
}

/* ------------------------------- Eventos ---------------------------- */

function updateConnection() {
  const online = navigator.onLine;
  const isCopy = refreshFailed || usedStaleCopy();
  const since = isCopy && (staleSince() ?? lastGoodAt);
  const age = since ? ` Última actualización: ${timeAgo(since)}.` : '';
  const text = online
    ? isCopy && `Mostrando la última copia guardada.${age}`
    : isCopy ? `Mostrando datos guardados sin conexión.${age}` : 'Sin conexión. Por ahora no se pueden guardar cambios.';
  offline.hidden = !text;
  if (!text) {
    offline.replaceChildren();
  } else if (offline.firstElementChild?.textContent !== text) {
    offline.replaceChildren(h('p', null, text), ctx.session?.has_profile
      ? button('Actualizar', { variant: 'quiet', iconName: 'refresh', onClick: (event) => runBusy(event.currentTarget, sync) }) : '');
  }
}

addEventListener('hashchange', () => {
  closeAllSheets();
  if (location.hash.includes('llave=')) captureFamilyKey();
  if (ctx.session) renderRoute();
});
addEventListener('offline', updateConnection);
addEventListener('online', () => {
  updateConnection();
  if (!ctx.session) boot();
  else if (ctx.session.has_profile && !isBusy()) { expireAll(); refresh(); }
});

// Al volver a la pestaña después de un rato, las listas se actualizan solas.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 60000 && ctx.session?.has_profile && !isBusy()) refresh();
});

// Mantiene al día el "hace 8 minutos" mientras se ve una copia guardada.
setInterval(() => { if (!document.hidden && !offline.hidden) updateConnection(); }, 30000);

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault(); // El # de la dirección pertenece a las rutas
  main.focus();
});

startMotion();
applyCalendar();
updateConnection();
boot();
