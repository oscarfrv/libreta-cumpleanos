// Caché ligero para redes lentas.
//
// Solo lo inofensivo (ajustes, sesión y directorio) se guarda en localStorage.
// Las listas, compras y notas viven únicamente en memoria: si dos personas
// comparten celular, no debe quedar guardado quién compró qué.

const PREFIX = 'libreta:cache:';
const memory = new Map();
const inFlight = new Map();
let generation = 0;
const servedStale = new Map(); // clave -> cuándo se guardó esa copia

function readPersisted(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

function peek(key, persist) {
  return memory.get(key) ?? (persist ? readPersisted(key) : null);
}

/**
 * Devuelve el dato fresco si existe; si no, lo pide. Cuando falla la red y hay
 * una copia anterior, entrega esa copia en lugar de un error.
 */
export async function cached(key, fetcher, { ttl = 30000, persist = false } = {}) {
  const entry = peek(key, persist);
  if (entry && Date.now() - entry.at < ttl) return entry.value;
  if (inFlight.has(key)) return inFlight.get(key);

  const startedAt = generation;
  const request = (async () => {
    try {
      const value = await fetcher();
      if (startedAt === generation) put(key, value, persist);
      return value;
    } catch (error) {
      if (error?.kind === 'network' && entry) {
        servedStale.set(key, entry.savedAt ?? entry.at);
        return entry.value;
      }
      throw error;
    } finally {
      if (inFlight.get(key) === request) inFlight.delete(key);
    }
  })();
  inFlight.set(key, request);
  return request;
}

/** ¿Lo último que se pidió salió de una copia guardada porque falló la red? */
export const usedStaleCopy = () => servedStale.size > 0;
/** Momento de la copia más antigua que se está mostrando, o null. */
export const staleSince = () => (servedStale.size ? Math.min(...servedStale.values()) || null : null);
export const forgetStaleCopies = () => servedStale.clear();

/** Obliga a pedir todo de nuevo, pero conserva las copias por si no hay red. */
export function expireAll() {
  generation += 1;
  inFlight.clear();
  for (const key of new Set([...memory.keys(), ...persistedKeys()])) {
    const entry = peek(key, true);
    if (entry) memory.set(key, { ...entry, at: 0 });
  }
}

function put(key, value, persist) {
  const now = Date.now();
  // `at` se pone en cero al vencer; `savedAt` conserva la hora real.
  const entry = { at: now, savedAt: now, value };
  memory.set(key, entry);
  if (persist) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(entry)); } catch { /* sin espacio o modo privado */ }
  }
}

/** Marca como vencido todo lo que empiece con alguno de los prefijos. */
export function invalidate(...prefixes) {
  generation += 1;
  for (const key of new Set([...memory.keys(), ...persistedKeys()])) {
    if (!prefixes.some((p) => key.startsWith(p))) continue;
    const entry = peek(key, true);
    if (!entry) continue;
    // Se conserva la copia vencida solo para lo que puede mostrarse sin conexión.
    if (persistedKeys().includes(key)) {
      const stale = { ...entry, at: 0 };
      memory.set(key, stale);
      try { localStorage.setItem(PREFIX + key, JSON.stringify(stale)); } catch { /* modo privado */ }
    } else {
      memory.delete(key);
    }
  }
  for (const key of [...inFlight.keys()]) if (prefixes.some((p) => key.startsWith(p))) inFlight.delete(key);
}

function persistedKeys() {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length));
  } catch {
    return [];
  }
}

/** Borra todo. Se usa al cambiar de perfil o cerrar sesión. */
export function clearCache() {
  generation += 1;
  memory.clear();
  servedStale.clear();
  inFlight.clear();
  for (const key of persistedKeys()) localStorage.removeItem(PREFIX + key);
}
