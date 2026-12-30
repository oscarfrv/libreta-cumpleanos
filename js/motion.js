// Movimiento físico de la libreta: Web Animations, CSS y nada más.
//
// Regla de la casa: cada efecto tiene su propio nodo. La capa de fuera entra o se
// desplaza, la de en medio se inclina o se mece y la de dentro responde al toque.
// Todo lo que se conecta en una vista se suelta en cleanupMotion() al cambiarla.

import { ornament, icon } from './icons.js';

/* ---------------------------- Preferencias -------------------------- */

const PREFS = {
  motion: { key: 'libreta:movimiento', initial: true },
  sound: { key: 'libreta:sonidos', initial: false },
  senior: { key: 'libreta:mayor', initial: false }
};

export function getPref(name) {
  const { key, initial } = PREFS[name];
  let saved = null;
  try { saved = localStorage.getItem(key); } catch { /* modo privado */ }
  return saved === null ? initial : saved === 'si';
}

export function setPref(name, on) {
  try { localStorage.setItem(PREFS[name].key, on ? 'si' : 'no'); } catch { /* modo privado */ }
  applyPrefs();
}

export function applyPrefs() {
  const root = document.documentElement.classList;
  root.toggle('no-motion', !getPref('motion'));
  root.toggle('senior-mode', getPref('senior'));
  if (!getPref('motion')) {
    cleanupMotion();
    document.querySelectorAll('.gold-dust, .margin-pencil').forEach((el) => el.remove());
    document.dispatchEvent(new Event('libreta:quieta'));
  }
}

export const motionAllowed = () =>
  !document.documentElement.classList.contains('no-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches;

const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const clamp = (min, max, value) => Math.min(max, Math.max(min, value));

/* ----------------------- Vida de cada vista ------------------------- */

let life = null; // AbortController de la vista actual
let observer = null;
let frame = 0;

export function cleanupMotion() {
  life?.abort();
  life = null;
  observer?.disconnect();
  observer = null;
  cancelAnimationFrame(frame);
  frame = 0;
  document.getElementById('scroll-gold')?.style.removeProperty('transform');
}

/** Prepara la vista recién dibujada. `entering` es falso cuando solo se refrescan datos. */
export function enhanceView(root, { entering = true } = {}) {
  cleanupMotion();
  if (!root || !motionAllowed()) return;
  life = new AbortController();
  const { signal } = life;

  watchVisible(root, entering);
  scrollGold(root, signal);
  goldDust(root, signal);
  if (finePointer()) tiltFoil(root, signal);
  if (!entering) return;

  root.classList.add('view-enter');
  setTimeout(() => root.classList.remove('view-enter'), 900);
  root.querySelectorAll('[data-odometer]').forEach((el) => odometer(el));
  root.querySelectorAll('[data-ink]').forEach((el, i) => inkAbsorb(el, i * 60));
}

/* --------------------- Al desplazarse por la página ----------------- */

/** scroll-gold-progress: línea dorada bajo la cabecera y paralaje mínimo del nombre. */
function scrollGold(root, signal) {
  const line = document.getElementById('scroll-gold');
  const title = root.querySelector('[data-parallax]');
  const draw = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (line) line.style.transform = `scaleX(${max > 40 ? clamp(0, 1, scrollY / max) : 0})`;
    if (title && scrollY < 600) title.style.transform = `translateY(${clamp(0, 12, scrollY * 0.06).toFixed(1)}px)`;
  };
  const ask = () => { frame ||= requestAnimationFrame(draw); };
  addEventListener('scroll', ask, { passive: true, signal });
  addEventListener('resize', ask, { passive: true, signal });
  ask();
}

/** gold-thread-border solo corre a la vista; envelope-letter-unfold se abre una vez al llegar. */
function watchVisible(root, entering) {
  const targets = root.querySelectorAll(entering ? '.gift--must, [data-unfold]' : '.gift--must');
  if (!targets.length) return;
  observer = new IntersectionObserver((entries, self) => {
    for (const { target, isIntersecting } of entries) {
      if (target.classList.contains('gift--must')) target.classList.toggle('is-visible', isIntersecting);
      else if (isIntersecting) { target.classList.add('unfolding'); self.unobserve(target); }
    }
  }, { rootMargin: '-40px' });
  targets.forEach((target) => observer.observe(target));
}

/* --------------------------- Con el puntero ------------------------- */

/** gold-dust-trail: de dos a cuatro motas sobre las zonas de fiesta. */
function goldDust(root, signal) {
  let last = 0;
  const sprinkle = (event, count) => {
    if (!event.target.closest?.('[data-festive]') || document.querySelectorAll('.gold-dust').length > 12) return;
    for (let i = 0; i < count; i++) {
      const mote = document.createElement('span');
      mote.className = 'gold-dust';
      mote.setAttribute('aria-hidden', 'true');
      mote.style.left = `${event.clientX + (Math.random() - 0.5) * 18}px`;
      mote.style.top = `${event.clientY + (Math.random() - 0.5) * 12}px`;
      document.body.append(mote);
      mote.animate([
        { opacity: 0.9, transform: `scale(${0.5 + Math.random() * 0.6})` },
        { opacity: 0, transform: `translate(${(Math.random() - 0.5) * 22}px, ${14 + Math.random() * 18}px) scale(0.3)` }
      ], { duration: 650 + Math.random() * 250, easing: 'ease-out' }).finished.then(() => mote.remove(), () => mote.remove());
    }
  };
  if (finePointer()) {
    root.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || event.timeStamp - last < 110) return;
      last = event.timeStamp;
      sprinkle(event, 2);
    }, { passive: true, signal });
  }
  root.addEventListener('pointerdown', (event) => sprinkle(event, 4), { passive: true, signal });
}

/** tilt-foil-parallax: inclinación de hasta 3 grados y reflejo que sigue al puntero. */
function tiltFoil(root, signal) {
  let active = null;
  const rest = () => {
    if (!active) return;
    active.style.removeProperty('transform');
    active.style.removeProperty('--glint-x');
    delete active.dataset.tilting;
    active = null;
  };
  root.addEventListener('pointermove', (event) => {
    const target = event.target.closest?.('[data-tilt]') ?? null;
    if (target !== active) rest();
    if (!target || event.pointerType !== 'mouse') return;
    active = target;
    const box = target.getBoundingClientRect();
    const x = clamp(0, 1, (event.clientX - box.left) / box.width);
    const y = clamp(0, 1, (event.clientY - box.top) / box.height);
    target.dataset.tilting = 'yes';
    target.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 6).toFixed(2)}deg) rotateY(${((x - 0.5) * 6).toFixed(2)}deg)`;
    target.style.setProperty('--glint-x', `${Math.round(x * 100)}%`);
  }, { passive: true, signal });
  root.addEventListener('pointerleave', rest, { signal });
}

/* --------------------------- Texto y números ------------------------ */

/** odometer-countdown: rodillos por cifra. Al terminar vuelve a ser texto normal. */
export function odometer(el, duration = 500) {
  const text = el.textContent;
  if (!motionAllowed() || !/^\d{1,4}$/.test(text)) return;
  el.classList.add('odometer');
  el.setAttribute('aria-label', text);
  el.replaceChildren(...[...text].map((digit, i) => {
    const slot = document.createElement('span');
    const reel = document.createElement('span');
    slot.className = 'odometer__slot';
    reel.className = 'odometer__reel';
    slot.setAttribute('aria-hidden', 'true');
    const steps = Number(digit) || 10; // El cero da la vuelta completa
    for (let n = 0; n <= steps; n++) {
      const row = document.createElement('span');
      row.textContent = String(n % 10);
      reel.append(row);
    }
    slot.append(reel);
    reel.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${steps}em)` }],
      { duration, delay: i * 50, easing: EASE, fill: 'both' });
    return slot;
  }));
  setTimeout(() => {
    el.textContent = text;
    el.classList.remove('odometer');
    el.removeAttribute('aria-label');
  }, duration + text.length * 50 + 40);
}

/** ink-absorb: la tinta se asienta en frases cortas, nunca en párrafos. */
export function inkAbsorb(el, delay = 0) {
  if (!motionAllowed() || el.textContent.length > 160) return;
  el.animate([
    { opacity: 0.25, filter: 'blur(0.7px)', color: '#7C7163' },
    { opacity: 0.85, filter: 'blur(0.2px)', offset: 0.55 },
    { opacity: 1, filter: 'blur(0)' }
  ], { duration: 640, delay, easing: 'ease-out', fill: 'backwards' });
}

/* ----------------------------- Papelería ---------------------------- */

/** page-corner-layer: asoma la hoja de abajo mientras cambia la sección. */
export function turnPage(el) {
  if (!el || !motionAllowed()) return;
  el.classList.remove('page-turn');
  void el.offsetWidth; // Reinicia la animación si se cambia dos veces seguidas
  el.classList.add('page-turn');
  setTimeout(() => el.classList.remove('page-turn'), 420);
}

/** bookmark-tab-slide: el separador viaja desde la pestaña anterior a la nueva. */
const bookmarks = new Map();
export function slideBookmark(name, active, pseudoElement) {
  const x = active ? active.getBoundingClientRect().left : null;
  const width = active?.offsetWidth ?? 0;
  const before = bookmarks.get(name);
  if (active && width) bookmarks.set(name, { x, width });
  if (!before || !active || !width || Math.abs(before.x - x) < 1 || !motionAllowed()) return;
  active.animate([
    { transform: `translateX(${before.x - x}px) scaleX(${(before.width / width).toFixed(3)})` },
    { transform: 'translateX(0) scaleX(1)' }
  ], { duration: 260, easing: EASE, pseudoElement });
}

/**
 * ribbon-unwrap: dos listones que se abren. `onceKey` lo limita a una vez por sesión.
 */
export function unwrapRibbon(onceKey) {
  if (!motionAllowed()) return;
  const flag = `libreta:liston:${onceKey}`;
  try {
    if (sessionStorage.getItem(flag)) return;
    sessionStorage.setItem(flag, 'si');
  } catch { /* modo privado: se muestra de todos modos */ }
  const wrap = document.createElement('div');
  wrap.className = 'unwrap';
  wrap.setAttribute('aria-hidden', 'true');
  for (const side of ['left', 'right']) {
    const band = document.createElement('span');
    band.className = `unwrap__band unwrap__band--${side} grosgrain grosgrain--wax`;
    wrap.append(band);
  }
  wrap.append(ornament('bow', 'unwrap__bow'));
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 1100);
}

/* ------------------------- Efectos de toda la app ------------------- */

const RIPPLE = '.btn--primary, .tab-bar a, .tabs [role="tab"], .choice button';

/** gold-ink-ripple: onda desde el punto exacto donde se tocó. */
function ripple(event) {
  const target = event.target.closest?.(RIPPLE);
  if (!target || event.button > 0 || !motionAllowed()) return;
  const box = target.getBoundingClientRect();
  const holder = document.createElement('span');
  const drop = document.createElement('span');
  holder.className = 'ripple';
  holder.setAttribute('aria-hidden', 'true');
  drop.className = 'ripple__drop';
  drop.style.left = `${event.clientX - box.left}px`;
  drop.style.top = `${event.clientY - box.top}px`;
  drop.style.width = `${Math.max(box.width, box.height) * 2}px`;
  holder.append(drop);
  target.append(holder);
  setTimeout(() => holder.remove(), 560);
}

/** margin-pencil: acompaña el renglón donde se escribe y se va al terminar. */
let pencil = null;
function dropPencil() {
  if (!pencil) return;
  const { svg } = pencil;
  pencil = null;
  if (!motionAllowed()) { svg.remove(); return; }
  svg.dataset.leaving = 'yes';
  setTimeout(() => svg.remove(), 200);
}

function movePencil() {
  if (!pencil) return;
  const { svg, area } = pencil;
  const style = getComputedStyle(area);
  const line = parseFloat(style.lineHeight) || 24;
  const perLine = Math.max(8, Math.floor(area.clientWidth / (parseFloat(style.fontSize) * 0.52)));
  const written = area.value.slice(0, area.selectionStart ?? area.value.length).split('\n');
  const rows = written.reduce((sum, text, i) => sum + Math.max(1, Math.ceil(text.length / perLine)) - (i === 0 ? 1 : 0), 0);
  const y = clamp(0, area.offsetHeight - 26, parseFloat(style.paddingTop) + rows * line - area.scrollTop);
  svg.style.transform = `translateY(${area.offsetTop + y}px)`;
}

function offerPencil(event) {
  const area = event.target;
  if (!(area instanceof HTMLTextAreaElement) || !('pencil' in area.dataset) || !motionAllowed()) return;
  dropPencil();
  const svg = icon('pencil');
  svg.classList.add('margin-pencil');
  area.parentElement.append(svg);
  pencil = { svg, area };
  movePencil();
}

/** Se conectan una sola vez y valen para todas las vistas y hojas. */
export function startMotion() {
  applyPrefs();
  document.addEventListener('pointerdown', ripple, { passive: true });
  document.addEventListener('focusin', offerPencil);
  document.addEventListener('focusout', (event) => { if (event.target === pencil?.area) dropPencil(); });
  document.addEventListener('input', (event) => { if (event.target === pencil?.area) movePencil(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => { if (event.matches) cleanupMotion(); });
}
