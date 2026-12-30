// Única puerta hacia Supabase. Cada función corresponde a una RPC de
// supabase/TODO_EN_UNO_COPIAR_Y_PEGAR.sql con los mismos nombres de parámetros.
// Las del final están en supabase/ACTUALIZACION_02_EXPANSION_LIBRETA.sql.

import { getClient, ensureAuth, resetAuth, translateError, AppError } from './supabaseClient.js';
import { cached, invalidate, clearCache } from './cache.js';
import { nextBirthday } from './utils.js';

const BUCKET = 'gift-images';
const SIGNED_SECONDS = 3600;

async function rpc(name, params = {}, retry = true) {
  try {
    await ensureAuth();
    const client = await getClient();
    const { data, error, status } = await client.rpc(name, params);
    if (error) throw Object.assign(error, { status: error.status ?? status });
    return data;
  } catch (raw) {
    const error = translateError(raw);
    if (error.kind === 'stale_auth' && retry) {
      await resetAuth();
      return rpc(name, params, false);
    }
    throw error;
  }
}

/** Para RPC que devuelven { ok: false, message, reason } en vez de lanzar error. */
async function checkedRpc(name, params) {
  const result = await rpc(name, params);
  if (result?.ok === false) throw new AppError(result.message, result.reason);
  return result;
}

/* ------------------------- Entrada y sesión ------------------------- */

export const getPublicConfig = () =>
  cached('config', () => rpc('get_app_public_config'), { ttl: 0, persist: true });

export const getMySession = () =>
  cached('session', () => rpc('get_my_session'), { ttl: 0, persist: true });

export async function claimFirstAdmin() {
  try {
    return await rpc('claim_first_admin');
  } finally {
    invalidate('config', 'session');
  }
}

export async function registerFamilyMember(person, pin, familyCode) {
  const result = await checkedRpc('register_family_member', {
    p_first_name: person.first_name,
    p_last_name: person.last_name,
    p_birth_month: person.birth_month,
    p_birth_day: person.birth_day,
    p_birth_year: person.birth_year,
    p_display_name: person.display_name,
    p_pin: pin || null,
    p_family_code: familyCode || null
  });
  clearCache();
  return result;
}

export async function loginExistingMember(firstName, lastName, pin) {
  const result = await checkedRpc('login_existing_member', {
    p_first_name: firstName, p_last_name: lastName, p_pin: pin
  });
  clearCache();
  return result;
}

export async function logoutCurrentSession() {
  await rpc('logout_current_session');
  clearCache();
}

/* ------------------------------ Perfil ------------------------------ */

const personParams = (person) => ({
  p_first_name: person.first_name,
  p_last_name: person.last_name,
  p_display_name: person.display_name,
  p_birth_month: person.birth_month,
  p_birth_day: person.birth_day,
  p_birth_year: person.birth_year,
  p_show_birth_year: person.show_birth_year,
  p_preferences: person.preferences
});

export async function updateMyProfile(person) {
  await rpc('update_my_profile', personParams(person));
  invalidate('session', 'directory', 'wishlist');
}

export async function changeMyPin(currentPin, newPin) {
  await checkedRpc('change_my_pin', { p_current_pin: currentPin || null, p_new_pin: newPin });
  invalidate('session');
}

export async function deleteMyAccount() {
  const result = await rpc('delete_my_account');
  await removeImages(result.image_paths);
  clearCache();
}

/* ------------------------- Familia y listas ------------------------- */

export async function getDirectory() {
  const data = await cached('directory', () => rpc('get_family_directory_and_alerts'), { ttl: 90000, persist: true });
  // Una copia de ayer tendría mal los días: si la fecha cambió, se recalculan.
  const now = new Date();
  const local = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (data.today >= local) return data;
  const members = data.members.map((m) => {
    const next = nextBirthday(m.birth_month, m.birth_day, now);
    const next_date = `${next.cycle_year}-${String(m.birth_month).padStart(2, '0')}-${String(next.day).padStart(2, '0')}`;
    return { ...m, next_date, days_until: next.days_until, is_within_month: next.is_within_month };
  }).sort((a, b) => a.days_until - b.days_until);
  return { ...data, members };
}

export const getWishlist = (ownerId) =>
  cached(`wishlist:${ownerId}`, () => rpc('get_family_wishlist', { p_owner_profile_id: ownerId }), { ttl: 15000 });

const giftParams = (gift) => ({
  p_title: gift.title || null,
  p_description: gift.description || null,
  p_product_url: gift.product_url || null,
  p_image_url: gift.image_url || null,
  p_image_path: gift.image_path || null,
  p_store_name: gift.store_name || null,
  p_price_range: gift.price_range || null,
  p_priority: gift.priority || null,
  p_allow_multiple: Boolean(gift.allow_multiple)
});

/**
 * Guarda un regalo. Si trae foto nueva (ya comprimida), la sube antes; si algo falla después,
 * la retira para no dejar archivos sueltos ocupando espacio.
 */
export async function saveGift({ gift, ownerId, photo, previousPath, asAdmin }) {
  let uploaded = null;
  try {
    if (photo) {
      uploaded = await uploadImage(ownerId, photo);
      gift = { ...gift, image_path: uploaded };
    }
    const params = { p_gift_id: gift.id ?? null, ...giftParams(gift) };
    if (asAdmin) await rpc('admin_upsert_gift', { ...params, p_owner_profile_id: ownerId });
    else if (gift.is_draft) await expansionRpc('upsert_gift', { ...params, p_visibility_status: 'draft' });
    else await rpc('upsert_gift', params);
  } catch (error) {
    if (uploaded) await removeImages([uploaded]);
    throw error;
  }
  if (previousPath && previousPath !== gift.image_path) await removeImages([previousPath]);
  invalidate('wishlist', 'directory', 'purchases', 'similar');
}

export async function archiveGift(giftId, restore = false) {
  await rpc('archive_gift', { p_gift_id: giftId, p_restore: restore });
  invalidate('wishlist', 'directory');
}

export async function markGiftReceived(giftId) {
  await rpc('mark_gift_received', { p_gift_id: giftId });
  invalidate('wishlist', 'directory');
}

/* ------------------------------ Compras ----------------------------- */

export async function markGiftPurchased(giftId, note) {
  try {
    return await rpc('mark_gift_purchased', { p_gift_id: giftId, p_private_note: note || null });
  } finally {
    invalidate('wishlist', 'purchases');
  }
}

export const getMyPurchases = () => cached('purchases', () => rpc('get_my_purchases'), { ttl: 15000 });

export async function updatePurchaseNote(purchaseId, note) {
  await rpc('update_purchase_note', { p_purchase_id: purchaseId, p_private_note: note || null });
  invalidate('purchases');
}

export async function unmarkGiftPurchased(purchaseId) {
  await rpc('unmark_gift_purchased', { p_purchase_id: purchaseId });
  invalidate('wishlist', 'purchases');
}

/* --------------------------- Notas secretas ------------------------- */

export const getSecretNotes = (ownerId) =>
  cached(`notes:${ownerId}`, () => rpc('get_secret_notes', { p_target_owner_id: ownerId }), { ttl: 15000 });

export async function addSecretNote(ownerId, body, type = 'comment', giftId = null) {
  await rpc('add_secret_note', { p_target_owner_id: ownerId, p_body: body || null, p_note_type: type, p_gift_id: giftId || null });
  invalidate('notes');
}

export async function deleteSecretNote(noteId) {
  await rpc('delete_secret_note', { p_note_id: noteId });
  invalidate('notes');
}

/* --------------------------- Administración ------------------------- */

export const adminGetOverview = () => rpc('admin_get_overview');

export async function adminUpdateMember(profileId, person) {
  await rpc('admin_update_member', { p_profile_id: profileId, ...personParams(person) });
  invalidate('session', 'directory', 'wishlist');
}

export async function adminToggleApproval(profileId, isApproved, isActive) {
  await rpc('admin_toggle_approval', { p_profile_id: profileId, p_is_approved: isApproved, p_is_active: isActive });
  invalidate('directory', 'wishlist');
}

export const adminResetMemberPin = (profileId) => rpc('admin_reset_member_pin', { p_profile_id: profileId });

export async function adminDeleteMember(profileId) {
  const result = await rpc('admin_delete_member', { p_profile_id: profileId });
  await removeImages(result.image_paths);
  invalidate('directory', 'wishlist', 'purchases', 'notes');
}

/** action: 'archive', 'restore' o 'delete' */
export async function adminRestoreOrDeleteGift(giftId, action) {
  const result = await rpc('admin_restore_or_delete_gift', { p_gift_id: giftId, p_action: action });
  if (result.image_path) await removeImages([result.image_path]);
  invalidate('directory', 'wishlist', 'purchases');
}

export const adminGetPurchasesAudit = (includeOwn) => rpc('admin_get_purchases_audit', { p_include_own_spoiler: includeOwn });

export async function adminForceReleasePurchase(purchaseId) {
  await rpc('admin_force_release_purchase', { p_purchase_id: purchaseId });
  invalidate('wishlist', 'purchases');
}

export const adminGetAllNotes = (includeOwn) => rpc('admin_get_all_notes', { p_include_own_spoiler: includeOwn });

export async function adminDeleteNote(noteId) {
  await rpc('admin_delete_note', { p_note_id: noteId });
  invalidate('notes');
}

export async function adminUpdateSettings(settings) {
  await rpc('admin_update_settings', {
    p_site_title: settings.site_title,
    p_welcome_message: settings.welcome_message,
    p_require_manual_approval: settings.require_manual_approval,
    p_require_family_code: settings.require_family_code
  });
  invalidate('config');
}

export async function adminRotateFamilyCode(disable = false) {
  const result = await rpc('admin_rotate_family_code', { p_disable: disable });
  invalidate('config');
  return result;
}

export async function adminArchiveOldCycle(year) {
  await rpc('admin_archive_old_cycle', { p_year: year });
  invalidate('purchases', 'notes', 'ideas', 'funds', 'tasks');
}

export const adminExportBackup = () => rpc('admin_export_backup');
export const adminGetAuditLog = () => rpc('admin_get_audit_log');

/* ----------------------- Actualización 02 --------------------------- */

export const EXPANSION_NOTICE = 'Esta sección se activa al aplicar ACTUALIZACION_02_EXPANSION_LIBRETA.sql en Supabase';
let expansionMissing = false;

/** Llama a una función nueva. Si aún no existe en la base, avisa con kind 'expansion'. */
async function expansionRpc(name, params) {
  if (expansionMissing) throw new AppError(EXPANSION_NOTICE, 'expansion');
  try {
    return await rpc(name, params);
  } catch (error) {
    if (error.kind !== 'setup') throw error;
    expansionMissing = true;
    throw new AppError(EXPANSION_NOTICE, 'expansion');
  }
}

export const hasExpansion = () => !expansionMissing;
export const recheckExpansion = () => { expansionMissing = false; };

/** Para secciones secundarias: una falla nunca tumba la página que las contiene. */
export async function optional(request) {
  try {
    return { data: await request };
  } catch (error) {
    if (error.kind === 'session') throw error;
    return error.kind === 'expansion' ? { missing: true } : { error };
  }
}

export async function publishGiftDraft(giftId) {
  await expansionRpc('publish_gift_draft', { p_gift_id: giftId });
  invalidate('wishlist', 'directory');
}

export const checkSimilarGifts = (ownerId, { title, store_name: store, product_url: url, excludeId }) =>
  expansionRpc('check_similar_gifts', {
    p_owner_profile_id: ownerId, p_title: title || null, p_store_name: store || null,
    p_product_url: url || null, p_exclude_id: excludeId ?? null
  });

export const getGiftIdeas = (ownerId) =>
  cached(`ideas:${ownerId}`, () => expansionRpc('list_gift_ideas', { p_owner_profile_id: ownerId }), { ttl: 15000 });

export async function createGiftIdea(ownerId, title, description) {
  await expansionRpc('create_gift_idea', { p_owner_profile_id: ownerId, p_title: title, p_description: description || null });
  invalidate('ideas');
}

export async function updateGiftIdeaStatus(ideaId, status) {
  await expansionRpc('update_gift_idea_status', { p_idea_id: ideaId, p_status: status });
  invalidate('ideas');
}

export async function deleteGiftIdea(ideaId) {
  await expansionRpc('delete_gift_idea', { p_idea_id: ideaId });
  invalidate('ideas');
}

export const getGroupFunds = (ownerId) =>
  cached(`funds:${ownerId}`, () => expansionRpc('get_group_fund_summary', { p_owner_profile_id: ownerId }), { ttl: 15000 });

export async function createGroupFund(ownerId, { title, goal, deadline }) {
  await expansionRpc('create_group_fund', { p_owner_profile_id: ownerId, p_title: title, p_goal_amount: goal, p_deadline: deadline || null });
  invalidate('funds');
}

export async function updateGroupFundStatus(fundId, status) {
  await expansionRpc('update_group_fund_status', { p_fund_id: fundId, p_status: status });
  invalidate('funds');
}

export async function registerContribution(fundId, amount, note) {
  await expansionRpc('register_contribution', { p_fund_id: fundId, p_amount: amount, p_note: note || null });
  invalidate('funds');
}

export async function confirmContribution(contributionId) {
  await expansionRpc('confirm_contribution', { p_contribution_id: contributionId });
  invalidate('funds');
}

export async function removeContribution(contributionId) {
  await expansionRpc('remove_contribution', { p_contribution_id: contributionId });
  invalidate('funds');
}

/** Sin persona: los pendientes de quienes cumplen años en los próximos 31 días. */
export const getBirthdayTasks = (ownerId = null) =>
  cached(`tasks:${ownerId ?? 'todos'}`, () => expansionRpc('get_birthday_tasks', { p_owner_profile_id: ownerId }), { ttl: 15000 });

export async function createBirthdayTask(ownerId, title) {
  await expansionRpc('create_birthday_task', { p_owner_profile_id: ownerId, p_title: title });
  invalidate('tasks');
}

export async function updateBirthdayTask(taskId, isDone, title = null) {
  await expansionRpc('update_birthday_task', { p_task_id: taskId, p_is_done: isDone, p_title: title });
  invalidate('tasks');
}

export async function deleteBirthdayTask(taskId) {
  await expansionRpc('delete_birthday_task', { p_task_id: taskId });
  invalidate('tasks');
}

export const getBirthdayHistory = (personId) =>
  cached(`memories:${personId}`, () => expansionRpc('get_birthday_history', { p_target_profile_id: personId }), { ttl: 30000 });

/** Crea o cambia un recuerdo. Igual que con los regalos, una foto subida se retira si algo falla. */
export async function saveBirthdayMemory({ id, year, title, body, image_path: kept, author_id: authorId }, personId, photo) {
  let path = kept || null;
  let uploaded = null;
  try {
    if (photo) {
      path = uploaded = await uploadImage(null, photo, `memories/${personId}/${authorId}_${crypto.randomUUID()}.${photo.extension}`);
    }
    const params = { p_year: year, p_title: title, p_body: body || null, p_image_path: path };
    if (id) {
      const result = await expansionRpc('update_birthday_memory', { p_memory_id: id, ...params });
      if (result.old_image_path) await removeImages([result.old_image_path]);
    } else {
      await expansionRpc('create_birthday_memory', { p_target_profile_id: personId, ...params });
    }
  } catch (error) {
    if (uploaded) await removeImages([uploaded]);
    throw error;
  }
  invalidate('memories');
}

export async function deleteBirthdayMemory(memoryId) {
  const result = await expansionRpc('delete_birthday_memory', { p_memory_id: memoryId });
  if (result.image_path) await removeImages([result.image_path]);
  invalidate('memories');
}

export const getMySentLetters = () => cached('letters:sent', () => expansionRpc('get_my_sent_letters'), { ttl: 15000 });
export const getDeliveredLetters = () => cached('letters:mine', () => expansionRpc('get_delivered_birthday_letters'), { ttl: 60000 });

export async function saveBirthdayLetter({ id, targetId, title, body }) {
  if (id) await expansionRpc('update_birthday_letter', { p_letter_id: id, p_body: body, p_title: title || null });
  else await expansionRpc('create_birthday_letter', { p_target_profile_id: targetId, p_body: body, p_title: title || null });
  invalidate('letters');
}

export async function deleteBirthdayLetter(letterId) {
  await expansionRpc('delete_birthday_letter', { p_letter_id: letterId });
  invalidate('letters');
}

export const getNotifications = () => cached('notifications', () => expansionRpc('get_notifications'), { ttl: 60000 });

export async function markNotificationRead(notificationId) {
  await expansionRpc('mark_notification_read', { p_notification_id: notificationId });
  invalidate('notifications');
}

export async function markAllNotificationsRead() {
  await expansionRpc('mark_all_notifications_read');
  invalidate('notifications');
}

/* --------------------- Fotos en el bucket privado ------------------- */

async function uploadImage(ownerId, { blob, extension }, path = `${ownerId}/${crypto.randomUUID()}.${extension}`) {
  const client = await getClient();
  try {
    const { error } = await client.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
    if (error) throw error;
  } catch (error) {
    const translated = translateError(error);
    throw translated.kind === 'network' ? translated : new AppError('No pudimos subir la foto. Vuelve a intentar.');
  }
  return path;
}

// Si falla, solo queda un archivo huérfano: no vale la pena interrumpir a nadie.
async function removeImages(paths) {
  if (!paths?.length) return;
  try {
    const client = await getClient();
    const { error } = await client.storage.from(BUCKET).remove(paths);
    if (error) throw error;
  } catch (error) {
    console.warn('No se pudieron retirar fotos antiguas:', error?.message);
  }
}

const signed = new Map();
let queue = null;

/** URL firmada de una foto. Agrupa todas las que se pidan a la vez en una sola petición. */
export function getImageUrl(path) {
  const known = signed.get(path);
  if (known && known.until > Date.now()) return Promise.resolve(known.url);
  if (!queue) {
    const batch = new Set();
    queue = { batch, result: Promise.resolve().then(() => { queue = null; return signBatch([...batch]); }) };
  }
  queue.batch.add(path);
  return queue.result.then((urls) => urls.get(path) ?? null);
}

async function signBatch(paths) {
  const client = await getClient();
  const { data, error } = await client.storage.from(BUCKET).createSignedUrls(paths, SIGNED_SECONDS);
  if (error) throw translateError(error);
  const urls = new Map();
  for (const item of data) {
    if (!item.signedUrl) continue;
    urls.set(item.path, item.signedUrl);
    signed.set(item.path, { url: item.signedUrl, until: Date.now() + (SIGNED_SECONDS - 300) * 1000 });
  }
  return urls;
}
