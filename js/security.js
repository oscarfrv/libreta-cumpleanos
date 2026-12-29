// Construcción segura del DOM. Todo texto entra con nodos de texto, nunca como
// HTML, así que lo que escriba un familiar jamás se interpreta como código.

/** Devuelve la URL si es http(s) válida. Cualquier otra cosa devuelve null. */
export function safeHttpUrl(value) {
  const text = String(value ?? '').trim();
  if (!/^https?:\/\//i.test(text)) return null;
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Enlaces internos (#/, ./) o http(s). Bloquea javascript:, data: y similares. */
function safeHref(value) {
  const text = String(value ?? '');
  if (text.startsWith('#') || text.startsWith('./')) return text;
  return safeHttpUrl(text);
}

/** Imágenes: http(s), más blob: para la vista previa de una foto recién elegida. */
function safeSrc(value) {
  const text = String(value ?? '');
  if (text.startsWith('blob:') || text.startsWith('./')) return text;
  return safeHttpUrl(text);
}

const BLOCKED = new Set(['innerhtml', 'outerhtml', 'srcdoc', 'style']);

/**
 * h('p', { class: 'muted', onClick: fn, vars: { '--delay': '40ms' } }, 'texto', nodo)
 */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    const name = key.toLowerCase();
    if (name.startsWith('on')) {
      if (typeof value === 'function') el.addEventListener(name.slice(2), value);
    } else if (BLOCKED.has(name)) {
      throw new Error(`Atributo no permitido: ${key}`);
    } else if (key === 'class') {
      el.className = value;
    } else if (key === 'dataset') {
      for (const [k, v] of Object.entries(value)) if (v !== undefined && v !== null) el.dataset[k] = v;
    } else if (key === 'vars') {
      for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
    } else if (key === 'href') {
      const href = safeHref(value);
      if (href) el.setAttribute('href', href);
    } else if (key === 'src') {
      const src = safeSrc(value);
      if (src) el.setAttribute('src', src);
    } else if (key === 'value') {
      el.value = value;
    } else if (key === 'checked') {
      el.checked = Boolean(value);
      el.defaultChecked = Boolean(value);
    } else {
      el.setAttribute(key, value === true ? '' : String(value));
    }
  }
  add(el, children);
  return el;
}

function add(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === '') continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Enlace a una tienda: siempre en pestaña nueva y sin dar acceso a esta. */
export function externalLink(url, props, ...children) {
  const safe = safeHttpUrl(url);
  if (!safe) return null;
  return h('a', { ...props, href: safe, target: '_blank', rel: 'noopener noreferrer' }, ...children);
}

/** Celda de CSV. El apóstrofo evita que Excel ejecute textos como fórmulas. */
export function csvCell(value) {
  let text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
