import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

/** Error con un mensaje listo para mostrarse. kind: network, session, setup, taken, not_found... */
export class AppError extends Error {
  constructor(message, kind = 'server') {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
  }
}

const isFilled = (value) => typeof value === 'string' && value.trim() !== '';

const OFFLINE_MESSAGE = 'No pudimos conectar con la libreta. Revisa tu internet y vuelve a intentar.';

let clientPromise = null;

export function getClient() {
  clientPromise ??= createSupabase().catch((error) => {
    clientPromise = null;
    throw error;
  });
  return clientPromise;
}

async function createSupabase() {
  if (!isFilled(SUPABASE_URL) || !isFilled(SUPABASE_ANON_KEY)) {
    throw new AppError('Falta llenar config.js con la dirección y la llave pública de Supabase.', 'setup');
  }
  let sdk;
  try {
    sdk = await import(SDK_URL);
  } catch {
    throw new AppError(OFFLINE_MESSAGE, 'network');
  }
  return sdk.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: fetchWithTimeout }
  });
}

// Una red móvil caída puede dejar una petición colgada: se corta con un límite.
function fetchWithTimeout(input, init = {}) {
  const url = typeof input === 'string' ? input : input.url ?? String(input);
  const limit = url.includes('/storage/') ? 90000 : 20000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), limit);
  init.signal?.addEventListener('abort', () => controller.abort(), { once: true });
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

let authPromise = null;

/**
 * Garantiza una sesión anónima. No crea otra si este navegador ya tiene una, y
 * las llamadas simultáneas comparten el mismo intento.
 */
export function ensureAuth() {
  authPromise ??= openSession().finally(() => { authPromise = null; });
  return authPromise;
}

async function openSession() {
  const client = await getClient();
  const { data, error } = await client.auth.getSession();
  if (error && isNetworkError(error)) throw translateError(error);
  if (data?.session) return data.session;

  const result = await client.auth.signInAnonymously();
  if (result.error) throw translateError(result.error);
  return result.data.session;
}

/** Descarta la sesión local. Hace falta si la cuenta anónima se borró en Supabase. */
export async function resetAuth() {
  const client = await getClient();
  await client.auth.signOut({ scope: 'local' }).catch(() => {});
  return ensureAuth();
}

function isNetworkError(error) {
  const text = `${error?.name ?? ''} ${error?.message ?? ''}`;
  return navigator.onLine === false || error?.status === 0
    || /failed to fetch|networkerror|load failed|abort|timeout|network request failed|retryablefetch/i.test(text);
}

/** Convierte cualquier error técnico en un mensaje claro en español. */
export function translateError(error) {
  if (error instanceof AppError) return error;
  if (isNetworkError(error)) return new AppError(OFFLINE_MESSAGE, 'network');

  const code = error?.code ?? '';
  if (code === 'P0001') return new AppError(error.message, error.hint || 'server');
  if (code === 'anonymous_provider_disabled') {
    return new AppError('Falta activar "Allow anonymous sign-ins" en Supabase (Authentication > Sign In / Providers).', 'setup');
  }
  if (code === 'PGRST202' || code === '42883' || code === '42P01') {
    return new AppError('Falta preparar la base de datos: ejecuta supabase/TODO_EN_UNO_COPIAR_Y_PEGAR.sql en el SQL Editor.', 'setup');
  }
  if (code === '23503' && /user_sessions/.test(error.message ?? '')) return new AppError('Tu sesión caducó. Vuelve a intentarlo.', 'stale_auth');
  if (code === 'PGRST301' || code === 'PGRST303' || error?.status === 401) return new AppError('Tu sesión caducó. Vuelve a intentarlo.', 'stale_auth');
  if (code === 'over_request_rate_limit' || error?.status === 429) {
    return new AppError('Hay demasiadas personas entrando a la vez. Espera unos minutos y vuelve a intentar.', 'server');
  }
  console.error('Error de Supabase:', code, error?.message);
  return new AppError('Algo falló de nuestro lado. Vuelve a intentar en un momento.', 'server');
}
