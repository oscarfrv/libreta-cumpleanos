// Tiras delgadas de papel de china. Caen despacio y desaparecen solas.

const COLORS = ['--wrap-pine', '--wrap-wax', '--wrap-brass', '--wrap-slate', '--paper-border-strong'];
const DURATION = 2800;

export function paperConfetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = innerWidth;
  const height = innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const paint = canvas.getContext('2d');
  paint.scale(ratio, ratio);

  const root = getComputedStyle(document.documentElement);
  const colors = COLORS.map((name) => root.getPropertyValue(name).trim());
  const strips = Array.from({ length: Math.min(54, Math.round(width / 12)) }, (_, i) => ({
    x: Math.random() * width,
    y: -30 - Math.random() * height * 0.35,
    long: 16 + Math.random() * 22,
    thin: 2 + Math.random() * 2,
    fall: height * (0.34 + Math.random() * 0.22),
    sway: 14 + Math.random() * 26,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 2.4,
    color: colors[i % colors.length]
  }));

  document.body.append(canvas);
  // Si la pestaña queda en segundo plano no hay cuadros: se retira de todos modos.
  setTimeout(() => canvas.remove(), DURATION + 1200);
  let start;
  requestAnimationFrame(function draw(now) {
    start ??= now;
    const elapsed = now - start;
    const t = elapsed / 1000;
    paint.clearRect(0, 0, width, height);
    paint.globalAlpha = Math.min(1, (DURATION - elapsed) / 700);
    for (const s of strips) {
      paint.save();
      paint.translate(s.x + Math.sin(t * 1.9 + s.phase) * s.sway, s.y + s.fall * t);
      paint.rotate(s.phase + s.spin * t);
      // El ancho varía como si la tira girara sobre sí misma.
      paint.scale(1, 0.35 + Math.abs(Math.cos(t * 3 + s.phase)) * 0.65);
      paint.fillStyle = s.color;
      paint.beginPath();
      paint.moveTo(-s.long / 2, -s.thin / 2);
      paint.quadraticCurveTo(0, -s.thin * 2.2, s.long / 2, -s.thin / 2);
      paint.lineTo(s.long / 2, s.thin / 2);
      paint.quadraticCurveTo(0, -s.thin * 1.2, -s.long / 2, s.thin / 2);
      paint.fill();
      paint.restore();
    }
    if (elapsed < DURATION) requestAnimationFrame(draw);
    else canvas.remove();
  });
}
