// Íconos y dibujos propios, en línea de 1.6px con puntas redondeadas.
// El marcado de este archivo es fijo: nunca se mezcla con datos de usuario.

const ICONS = {
  home: '<path d="M4 11.500 12 5l8 6.500"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>',
  family: '<circle cx="9" cy="8.500" r="3"/><path d="M3.500 19c.4-3.400 2.500-5.200 5.500-5.200s5.100 1.800 5.500 5.200"/><path d="M15.500 5.800a2.800 2.800 0 0 1 0 5.400M17 14c2 .5 3.200 2.200 3.500 5"/>',
  gift: '<path d="M4 9.500h16v3.500H4zM5.500 13v7h13v-7M12 9.500V20"/><path d="M12 9.500C9 9.500 6.800 8.300 7.200 6.300 7.700 4 11 4.800 12 9.500Zm0 0c3 0 5.200-1.200 4.800-3.200C16.300 4 13 4.800 12 9.500Z"/>',
  bag: '<path d="M5.500 8.500h13l1 11.500h-15z"/><path d="M8.800 11V7.500a3.200 3.200 0 0 1 6.400 0V11"/>',
  user: '<circle cx="12" cy="8.500" r="3.700"/><path d="M4.800 20c.6-4 3.300-6 7.200-6s6.600 2 7.200 6"/>',
  desk: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--paper-cream)"/><circle cx="15.500" cy="12" r="2" fill="var(--paper-cream)"/><circle cx="7.500" cy="18" r="2" fill="var(--paper-cream)"/>',
  key: '<circle cx="8" cy="15.500" r="4"/><path d="m11 12.500 8-8M16 7.500l2.500 2.500M13.500 10l1.800 1.800"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20.500c.5.700 1.100 1 2 1s1.500-.3 2-1M12 5V3.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  open: '<path d="M10 5H5v14h14v-5M14 4.500h5.500V10M19 5l-8 8"/>',
  edit: '<path d="M5 19l1-4L16.500 4.500l3 3L9 18z"/><path d="m14.500 6.500 3 3"/>',
  archive: '<path d="M4 5h16v4H4zM5.500 9v10.500h13V9M10 13h4"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m15.500 15.500 4.500 4.500"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  undo: '<path d="M8.500 5 4.500 9l4 4"/><path d="M5 9h9a5 5 0 0 1 0 10h-4"/>',
  note: '<path d="M5 4.500h14V15l-4.500 4.500H5z"/><path d="M19 15h-4.500v4.500M8.500 9h7M8.500 12.500h4"/>',
  coop: '<circle cx="9" cy="9.500" r="4.500"/><path d="M12.800 7.200a4.500 4.500 0 1 1-3 7.300M9 7.500v4M7.500 9.500h3"/>',
  copy: '<path d="M9 9h10.500v10.500H9z"/><path d="M15 9V4.500H4.500V15H9"/>',
  download: '<path d="M12 4.500v10M8 11l4 4 4-4M5 19.500h14"/>',
  logout: '<path d="M14 5H5v14h9M10 12h10M16.500 8.500 20 12l-3.500 3.500"/>',
  back: '<path d="M19 12H5M10.500 6.500 5 12l5.500 5.500"/>',
  forward: '<path d="m9.500 6 6 6-6 6"/>',
  down: '<path d="m6 9.500 6 6 6-6"/>',
  alert: '<path d="M12 4 3.500 19h17z"/><path d="M12 10v4M12 16.500v.1"/>',
  eye: '<path d="M3 12c2.500-4.300 5.500-6.500 9-6.500s6.500 2.200 9 6.500c-2.500 4.300-5.500 6.500-9 6.500S5.500 16.300 3 12z"/><circle cx="12" cy="12" r="2.800"/>',
  eyeOff: '<path d="M9 6c1-.300 2-.500 3-.500 3.500 0 6.500 2.200 9 6.500a17 17 0 0 1-2.600 3.500M15 18c-1 .300-2 .500-3 .500-3.500 0-6.500-2.200-9-6.500a17 17 0 0 1 2.600-3.500"/><path d="M4.500 4.500l15 15"/>',
  expand: '<path d="M14 4.500h5.500V10M10 19.500H4.500V14M19 5l-6 6M5 19l6-6"/>',
  pencil: '<path d="M8 3.500h8V15l-4 6-4-6z"/><path d="M8 6.500h8M8 15l2.700-1.200L12 15l1.300-1.200L16 15M12 6.500v6"/>',
  calendar: '<path d="M4.500 6h15v13.500h-15zM4.500 10.500h15M8.500 3.500V8M15.500 3.500V8"/><path d="M12 12.800c.3 1.500.8 2 2.200 2.200-1.400.3-1.900.8-2.200 2.200-.3-1.400-.8-1.900-2.200-2.200 1.400-.2 1.900-.7 2.200-2.200Z"/>',
  print: '<path d="M7 9V4h10v5M7 16.500H4V9h16v7.500h-3"/><path d="M7 13.500h10V20H7z"/>',
  letter: '<path d="M3.500 6h17v12.500h-17z"/><path d="m3.500 6 8.500 7 8.500-7"/>',
  memory: '<path d="M4 4.500h13V17H4z"/><path d="M7.500 20H20V8"/><path d="m4 14 4-3.500 3 2.500 2.500-2 3.500 3"/>',
  idea: '<path d="M9 16.500c-2-1.300-3-3.200-3-5.300a6 6 0 0 1 12 0c0 2.100-1 4-3 5.300v1.500H9z"/><path d="M10 20.500h4M12 16v-4M10 10.500l2 1.500 2-1.500"/>',
  list: '<path d="m4 6.500 1.500 1.500L8 5M4 16.500 5.500 18 8 15M11.500 7H20M11.500 17H20"/>',
  refresh: '<path d="M19 12a7 7 0 1 1-2.200-5.100"/><path d="M19.500 4v4h-4"/>'
};

const ORNAMENTS = {
  bow: ['0 0 120 76', '<path d="M60 30C44 4 14 4 14 20c0 14 26 20 46 14"/><path d="M60 30c16-26 46-26 46-10 0 14-26 20-46 14"/><path d="M54 26c-10-10-22-14-28-11M66 26c10-10 22-14 28-11"/><path d="M53 26h14l2 13H51z"/><path d="M53 39c-6 14-15 25-29 32l3-12-9-5c12-2 22-8 30-17M67 39c6 14 15 25 29 32l-3-12 9-5c-12-2-22-8-30-17"/>'],
  bowSmall: ['0 0 48 34', '<path d="M24 13C17 2 5 2 5 9c0 6 11 8 19 6M24 13c7-11 19-11 19-4 0 6-11 8-19 6"/><path d="M21 11h6l1 6h-8z"/><path d="M21 17c-3 6-6 10-12 14M27 17c3 6 6 10 12 14"/>'],
  box: ['0 0 200 180', '<path d="M34 78h132v84H34zM26 56h148v22H26z"/><path d="M90 56v106M110 56v106"/><path d="M100 56C80 20 48 22 52 40c3 12 26 18 48 16ZM100 56c20-36 52-34 48-16-3 12-26 18-48 16Z"/><path d="M94 50c-8-12-20-18-28-16M106 50c8-12 20-18 28-16"/><path d="M46 96h30M46 108h18M124 146h30" stroke="var(--paper-border-strong)"/><path d="M178 26c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8ZM18 34c.8 4 2 5 6 6-4 1-5.200 2-6 6-.8-4-2-5-6-6 4-1 5.200-2 6-6Z" stroke="var(--wrap-brass)"/>'],
  emptyBox: ['0 0 200 170', '<path d="M36 78 100 102l64-24M36 78v56l64 26 64-26V78M100 102v58"/><path d="M36 78 14 60l62-20 24 20M164 78l22-18-62-20-24 20M36 78l64-18 64 18"/><path d="M52 102l20 8M52 112l12 5" stroke="var(--paper-border-strong)"/><path d="M46 18c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8ZM152 14c.8 4 2 5 6 6-4 1-5.200 2-6 6-.8-4-2-5-6-6 4-1 5.200-2 6-6Z" stroke="var(--wrap-brass)"/>'],
  notebook: ['0 0 180 170', '<path d="M42 20h104v132H42zM60 20v132"/><path d="M36 38h12M36 62h12M36 86h12M36 110h12M36 134h12"/><path d="M76 52h50M76 72h50M76 92h34" stroke="var(--paper-border-strong)"/><path d="M118 118c12-10 24-4 18 6-4 6-14 8-20 14"/><path d="M160 30c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8Z" stroke="var(--wrap-brass)"/>'],
  branch: ['0 0 150 70', '<path d="M6 58C44 56 92 42 142 10"/><path d="M34 56c-4-14 2-24 12-30 4 12 0 22-12 30ZM62 49c-6-13-2-24 7-31 6 11 4 22-7 31ZM90 38c-7-11-5-21 3-28 7 9 7 19-3 28Z"/><path d="M46 54c10 8 22 8 32 2-8-9-20-10-32-2ZM76 45c10 7 21 5 30-2-9-8-20-7-30 2ZM104 31c10 5 20 2 27-5-9-6-19-4-27 5Z"/>'],
  envelope: ['0 0 180 130', '<path d="M16 26h148v90H16z"/><path d="m16 26 74 52 74-52M16 116l54-50M164 116l-54-50"/><circle cx="90" cy="78" r="11" fill="var(--wrap-wax)" stroke="none"/><path d="M90 72v12M84 78h12" stroke="var(--wrap-wax-soft)"/>'],
  star: ['0 0 20 20', '<path d="M10 1c1.200 6 3 7.800 9 9-6 1.200-7.800 3-9 9-1.200-6-3-7.800-9-9 6-1.200 7.800-3 9-9Z"/>'],
  // Estaciones: adornos chicos y quietos para esquinas y separadores
  spring: ['0 0 90 60', '<path d="M12 56C30 44 46 32 58 14M30 44c-2-9 1-16 8-21M44 32c8 2 15 0 20-5"/><circle cx="60" cy="10" r="3"/><path d="M60 7c-1-5 4-7 5-3 4-1 5 4 1 5 3 3-1 7-4 4-2 4-7 2-5-2-4 0-5-5 3-4Z"/><path d="M38 23c-4-3-3-8 1-9 3 1 4 6-1 9ZM64 27c5-3 9-1 9 3-2 3-7 2-9-3Z"/>'],
  summer: ['0 0 90 60', '<path d="M10 54C30 52 58 40 78 14"/><path d="M24 51c-6-10-3-20 5-26 5 9 3 19-5 26ZM42 44c-4-11 0-21 9-26 4 10 0 20-9 26ZM58 34c-1-10 4-17 12-20 1 9-3 16-12 20Z"/><path d="M27 32l-2 14M48 25l-4 14M67 19l-7 12"/><path d="M34 48c8 7 18 7 26 1-7-7-18-7-26-1ZM52 39c8 5 17 4 24-2-8-5-17-4-24 2Z"/>'],
  autumn: ['0 0 90 60', '<path d="M8 54C20 46 32 36 46 18"/><path d="M46 18c-6-1-8 3-6 6-6-1-9 3-6 7-6 0-8 5-4 8-5 2-6 6-2 8 5 1 8-1 9-5 4 3 9 1 9-5 5 2 8-2 7-6 4 0 6-4 3-7 1-4-4-8-10-6Z"/><path d="M66 26c5-2 12 0 13 5H61c0-3 2-4 5-5Z"/><path d="M62 31c-1 9 3 15 8 17 5-2 9-8 8-17M71 25c0-3 1-5 3-7"/>'],
  winter: ['0 0 90 60', '<path d="M8 50C30 46 56 34 80 14"/><path d="M22 47 16 36M22 47l9 8M34 43l-7-13M34 43l11 8M46 37l-6-14M46 37l12 7M58 30l-4-14M58 30l13 5M69 23l-2-11M69 23l12 1"/><path d="M20 14c.8 4 2 5 6 6-4 1-5.200 2-6 6-.8-4-2-5-6-6 4-1 5.200-2 6-6ZM78 42c.6 3 1.600 4 4.500 4.500-3 .7-4 1.600-4.500 4.500-.6-3-1.600-4-4.500-4.500 3-.6 4-1.500 4.500-4.500Z" stroke="var(--wrap-brass)"/>'],
  // Doce sellos: uno por mes de cumpleaños
  month1: ['0 0 40 40', '<path d="M20 4c2 10 6 14 16 16-10 2-14 6-16 16-2-10-6-14-16-16 10-2 14-6 16-16Z"/><path d="M20 14v12M14 20h12"/>'],
  month2: ['0 0 40 40', '<path d="M20 34C8 26 4 19 7 12c3-6 10-5 13 1 3-6 10-7 13-1 3 7-1 14-13 22Z"/><path d="M20 13v14M20 20l-5-3M20 24l5-3"/>'],
  month3: ['0 0 40 40', '<circle cx="20" cy="16" r="3"/><path d="M20 13c-4-4-2-9 0-9s4 5 0 9ZM23 15c2-5 8-5 8-3s-3 5-8 3ZM22 19c5 0 7 5 5 6s-6-1-5-6ZM18 19c1 5-3 7-5 6s0-6 5-6ZM17 15c-5 2-8-1-8-3s6-2 8 3Z"/><path d="M20 22v14M20 31c3-4 6-4 9-3-2 4-5 5-9 3Z"/>'],
  month4: ['0 0 40 40', '<path d="M11 8c3 1 5 3 6 6 1-4 2-7 3-9 1 2 2 5 3 9 1-3 3-5 6-6 1 8-1 15-9 15S10 16 11 8Z"/><path d="M20 23v13M20 34c-6 0-9-4-9-9 5 0 8 4 9 9ZM20 34c6 0 9-4 9-9-5 0-8 4-9 9Z"/>'],
  month5: ['0 0 40 40', '<path d="M20 12v18M20 14c-4-8-14-9-14-3 0 5 6 9 14 9M20 14c4-8 14-9 14-3 0 5-6 9-14 9M20 20c-7 0-11 4-9 8 2 5 8 2 9-4M20 20c7 0 11 4 9 8-2 5-8 2-9-4M20 12l-3-5M20 12l3-5"/>'],
  month6: ['0 0 40 40', '<circle cx="20" cy="20" r="7"/><path d="M20 4v5M20 31v5M4 20h5M31 20h5M8.700 8.700l3.500 3.500M27.800 27.800l3.500 3.500M8.700 31.300l3.500-3.500M27.800 12.200l3.500-3.500"/>'],
  month7: ['0 0 40 40', '<path d="M20 34C9 30 4 22 6 14c5-7 23-7 28 0 2 8-3 16-14 20Z"/><path d="M20 34V9M20 34C14 26 12 18 13 10M20 34c6-8 8-16 7-24M16 34h8"/>'],
  month8: ['0 0 40 40', '<path d="M20 37V8M20 14c-5 0-7-3-7-7 5 0 7 3 7 7ZM20 14c5 0 7-3 7-7-5 0-7 3-7 7ZM20 22c-5 0-7-3-7-7 5 0 7 3 7 7ZM20 22c5 0 7-3 7-7-5 0-7 3-7 7ZM20 30c-5 0-7-3-7-7 5 0 7 3 7 7ZM20 30c5 0 7-3 7-7-5 0-7 3-7 7Z"/>'],
  month9: ['0 0 40 40', '<path d="M8 33C8 17 16 7 33 6c1 17-8 26-25 27Z"/><path d="M6 36 26 14M14 27v-9M14 27h9M20 20v-7M20 20h7"/>'],
  month10: ['0 0 40 40', '<path d="M10 17c0-6 5-8 10-8s10 2 10 8ZM12 17c0 9 3 15 8 18 5-3 8-9 8-18M20 9c0-3 1-5 4-6M14 13h12"/>'],
  month11: ['0 0 40 40', '<path d="M14 18h12v17H14zM10 35h20M20 18v-3"/><path d="M20 15c-5-3-3-7 0-11 3 4 5 8 0 11ZM14 23c3 1 3 4 0 5"/>'],
  month12: ['0 0 40 40', '<path d="M20 4v32M20 12l-6-4M20 12l6-4M20 18l-9-5M20 18l9-5M20 24l-11-5M20 24l11-5M20 30l-9-4M20 30l9-4"/><circle cx="14" cy="33" r="2.500"/><circle cx="26" cy="33" r="2.500"/>'],
  // Sujetador de latón de los paneles que se abren
  fastener: ['0 0 24 24', '<circle cx="12" cy="12" r="8" fill="#C89B41" stroke="#8A6420" stroke-width="1.200"/><path d="M7.500 10a5.500 5.500 0 0 1 6-3.200" stroke="#FFF5D1" stroke-width="1.300"/><path d="M8.500 12h7" stroke="#6F4F17" stroke-width="1.800"/>'],
  // Edición especial del día del cumpleaños
  edition: ['0 0 220 60', '<path d="M110 50C80 52 46 44 14 18M110 50c30 2 64-6 96-32"/><path d="M34 32c-8-2-12-8-12-15 8 1 12 7 12 15ZM54 41c-9 0-15-5-17-13 9 0 15 5 17 13ZM76 47c-9 2-16-1-20-8 8-3 16 0 20 8ZM186 32c8-2 12-8 12-15-8 1-12 7-12 15ZM166 41c9 0 15-5 17-13-9 0-15 5-17 13ZM144 47c9 2 16-1 20-8-8-3-16 0-20 8Z"/><path d="M110 46c-8-6-14-14-9-20 4-4 8-1 9 4 1-5 5-8 9-4 5 6-1 14-9 20Z"/><path d="M110 4c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z" stroke="var(--wrap-brass)"/>'],
  cord: ['0 0 64 60', '<path d="M31 50C20 34 14 14 26 6c10-6 20 4 16 18-2 9-6 18-9 26"/><path d="M26 6C18 2 10 3 5 7M42 14c6-5 11-6 16-4"/>']
};

function build(viewBox, markup, className) {
  const holder = document.createElement('template');
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false">${markup}</svg>`;
  const svg = holder.content.firstElementChild;
  svg.setAttribute('class', className);
  return svg;
}

export function icon(name) {
  return build('0 0 24 24', ICONS[name] ?? ICONS.gift, 'icon');
}

export function ornament(name, className = '') {
  const [viewBox, markup] = ORNAMENTS[name];
  return build(viewBox, markup, `ornament ornament--${name} ${className}`.trim());
}

/** Sello botánico del mes de cumpleaños. Acompaña al nombre, así que es decorativo. */
export const monthSeal = (month) => ornament(`month${month}`, 'month-seal');

/** Sombra de una ventana sobre el papel. Dibujo fijo: ni filtros ni movimiento. */
export function windowShade(kind) {
  const panes = kind === 'night'
    ? '<path d="M40 0h150l90 260H130zM210 0h150l90 260H300zM142 290h150l70 210H212zM312 290h150l70 210H382z" fill="#385261"/><circle cx="520" cy="70" r="26" fill="#385261"/>'
    : '<path d="M60 0h170l150 240H210zM255 0h170l150 240H405zM228 268h170l140 232H368zM423 268h170l100 232H563z" fill="#C89B41"/><path d="M90 420c40-60 90-80 150-70-20 50-80 90-150 70ZM60 330c30-50 70-60 110-50-10 40-60 70-110 50Z" fill="#5A5146"/>';
  return build('0 0 700 500', panes, `window-shade window-shade--${kind}`);
}

/** Cera derramada: borde irregular, aro en relieve y brillo arriba. */
export function waxBlob() {
  return build('0 0 100 100',
    '<path d="M50 3c9-1 14 4 22 7s16 6 19 14 1 14 4 22 3 14-2 21-5 14-12 20-14 5-21 8-15 4-23 1-14-3-20-9-12-9-14-17 0-14-2-22-1-15 4-22 7-11 14-16S41 4 50 3Z" fill="#8D2E27"/>' +
    '<path d="M50 3c9-1 14 4 22 7s16 6 19 14 1 14 4 22 3 14-2 21-5 14-12 20-14 5-21 8-15 4-23 1-14-3-20-9-12-9-14-17 0-14-2-22-1-15 4-22 7-11 14-16S41 4 50 3Z" fill="none" stroke="#6F211C" stroke-width="1.500"/>' +
    '<circle cx="50" cy="50" r="35" fill="#852A23" stroke="#6A1F1A" stroke-width="2"/>' +
    '<path d="M16.500 44a34.500 34.500 0 0 1 54-22" fill="none" stroke="#C4736A" stroke-width="1.600" stroke-linecap="round"/>' +
    '<path d="M83 56a34.500 34.500 0 0 1-50 24" fill="none" stroke="#A84A41" stroke-width="1.200" stroke-linecap="round"/>' +
    '<path d="M13 32c4-9 9-14 17-18" fill="none" stroke="#C98279" stroke-width="2" stroke-linecap="round" opacity=".7"/>',
    '');
}
