// Papel de china, láminas de oro y sello. Un solo lienzo para todo, con tope de
// piezas: se quita al terminar y se detiene si la pestaña queda oculta.

import { h } from './security.js';
import { seal } from './ui.js';
import { motionAllowed } from './motion.js';
import { play } from './sound.js';

const LIMIT = 90;
const GOLD = ['#966B24', '#C89B41', '#F1D88B', '#FFF5D1'];
const PAPER = ['#EDE2CF', '#FBF8F2', '#244A3D', '#8D2E27', '#244A3D'];

let canvas = null;
let paint = null;
let pieces = [];
let running = 0;
let last = 0;

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function openCanvas() {
  if (canvas) return;
  canvas = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  paint = canvas.getContext('2d');
  paint.scale(ratio, ratio);
  document.body.append(canvas);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('libreta:quieta', closeCanvas); // Se apagaron las animaciones en Perfil
}

function closeCanvas() {
  cancelAnimationFrame(running);
  running = 0;
  pieces = [];
  canvas?.remove();
  canvas = null;
  document.removeEventListener('visibilitychange', onVisibility);
  document.removeEventListener('libreta:quieta', closeCanvas);
}

function onVisibility() {
  cancelAnimationFrame(running);
  running = 0;
  if (!document.hidden && canvas) resume();
}

function resume() {
  if (running || document.hidden) return;
  last = performance.now();
  running = requestAnimationFrame(step);
}

function launch(list) {
  if (!motionAllowed()) return;
  openCanvas();
  pieces.push(...list.slice(0, Math.max(0, LIMIT - pieces.length)));
  resume();
}

const DRAW = {
  strip(p) {
    paint.scale(1, 0.35 + Math.abs(Math.cos(p.age * 3 + p.phase)) * 0.65);
    paint.beginPath();
    paint.moveTo(-p.size / 2, -p.thin / 2);
    paint.quadraticCurveTo(0, -p.thin * 2.2, p.size / 2, -p.thin / 2);
    paint.lineTo(p.size / 2, p.thin / 2);
    paint.quadraticCurveTo(0, -p.thin * 1.2, -p.size / 2, p.thin / 2);
    paint.fill();
  },
  // La lámina gira en el espacio: se angosta y cambia de tono al recibir la luz.
  foil(p) {
    const face = Math.cos(p.age * p.flip + p.phase);
    paint.fillStyle = GOLD[Math.min(3, Math.floor(Math.abs(face) * 4))];
    paint.scale(Math.max(0.08, Math.abs(face)), 1);
    paint.fillRect(-p.size / 2, -p.thin / 2, p.size, p.thin);
  },
  star(p) {
    const r = p.size * Math.sin(Math.min(1, p.age / p.life) * Math.PI);
    paint.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const reach = i % 2 ? r * 0.26 : r;
      paint.lineTo(Math.sin(angle) * reach, -Math.cos(angle) * reach);
    }
    paint.fill();
  },
  petal(p) {
    paint.scale(1, 0.4 + Math.abs(Math.cos(p.age * 1.6 + p.phase)) * 0.6);
    paint.beginPath();
    paint.ellipse(0, 0, p.size / 2, p.size / 4, 0, 0, Math.PI * 2);
    paint.fill();
  }
};

function step(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  paint.clearRect(0, 0, innerWidth, innerHeight);
  pieces = pieces.filter((p) => p.age < p.life && p.y < innerHeight + 40);
  for (const p of pieces) {
    p.age += dt;
    if (p.age < 0) continue; // Todavía espera su turno
    p.vy += p.gravity * dt;
    p.vx *= 1 - p.drag * dt;
    p.vy *= 1 - p.drag * dt;
    p.x += (p.vx + Math.sin(p.age * 2 + p.phase) * p.sway) * dt;
    p.y += p.vy * dt;
    paint.save();
    paint.globalAlpha = Math.min(1, (p.life - p.age) / 0.5) * p.alpha;
    paint.fillStyle = p.color;
    paint.translate(p.x, p.y);
    paint.rotate(p.turn + p.spin * p.age);
    DRAW[p.kind](p);
    paint.restore();
  }
  if (pieces.length) running = requestAnimationFrame(step);
  else closeCanvas();
}

const piece = (over) => ({ age: 0, vx: 0, vy: 0, gravity: 0, drag: 0, sway: 0, alpha: 1, thin: 3, spin: 0, turn: Math.random() * 6, phase: Math.random() * 6, flip: 4, ...over });

function centerOf(el) {
  const box = el?.isConnected ? el.getBoundingClientRect() : null;
  // Si el origen quedó fuera de la pantalla, la fiesta sale desde el borde más cercano.
  const inside = (value, max) => Math.min(max - 24, Math.max(24, value));
  return box?.width ? { x: inside(box.left + box.width / 2, innerWidth), y: inside(box.top + box.height / 2, innerHeight) } : { x: innerWidth / 2, y: innerHeight * 0.42 };
}

/** "Ya lo compré": tiras de papel de china con láminas doradas. */
export function celebratePurchase(originEl) {
  const { x, y } = centerOf(originEl);
  launch(Array.from({ length: Math.min(64, Math.round(innerWidth / 9)) }, (_, i) => {
    const angle = between(-Math.PI * 0.92, -Math.PI * 0.08);
    const speed = between(260, 620);
    const foil = i % 3 === 0;
    return piece({
      kind: foil ? 'foil' : 'strip', color: pick(PAPER), x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, gravity: 420, drag: 1.5, sway: between(20, 60),
      size: foil ? between(6, 11) : between(14, 30), thin: foil ? between(5, 9) : between(2, 4),
      flip: between(3, 7), spin: between(-2.4, 2.4), life: between(1.9, 2.8)
    });
  }));
}

/** Guardar algo: unas cuantas estrellas de cuatro puntas. */
export function sparkleBurst(originEl) {
  const { x, y } = centerOf(originEl);
  launch(Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const speed = between(50, 130);
    return piece({
      kind: 'star', color: pick(GOLD.slice(0, 3)), x: x + Math.cos(angle) * 18, y: y + Math.sin(angle) * 12,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 2.4, size: between(5, 11), turn: 0,
      spin: between(-0.6, 0.6), life: between(0.6, 0.95), age: -Math.random() * 0.12
    });
  }));
}

/** Sello de lacre que cae. El mensaje se muestra aunque no haya movimiento. */
export function stampSeal(targetText = 'Listo') {
  play('stamp');
  const overlay = h('div', { class: 'stamp', role: 'status' },
    h('div', { class: 'stamp__spot' }, h('span', { class: 'stamp__ring', 'aria-hidden': 'true' }), seal({ iconName: 'check', gold: true })),
    h('p', null, targetText));
  document.body.append(overlay);
  setTimeout(() => {
    overlay.dataset.leaving = 'yes';
    setTimeout(() => overlay.remove(), 300);
  }, 1500);
}

/** El día del cumpleaños: pocos pétalos, una vez por sesión. */
export function birthdayAmbientShower() {
  if (!motionAllowed()) return;
  try {
    if (sessionStorage.getItem('libreta:petalos')) return;
    sessionStorage.setItem('libreta:petalos', 'si');
  } catch { /* modo privado */ }
  launch(Array.from({ length: 22 }, (_, i) => piece({
    kind: i % 3 ? 'petal' : 'foil', color: pick(['#F1D88B', '#EDE2CF', '#C89B41', '#D9A79F']),
    x: Math.random() * innerWidth, y: -20, age: -between(0, 3.5), vy: between(55, 95), sway: between(15, 35),
    size: between(8, 14), thin: 6, flip: between(1.5, 3), spin: between(-0.8, 0.8), alpha: 0.75, life: between(6, 9)
  })));
}
