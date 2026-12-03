import { readPet } from './pet.mjs';

export const initData = new URLSearchParams(location.hash.slice(1)).get('tgWebAppData');
export const telegramLaunch = initData !== null || new URLSearchParams(location.hash.slice(1)).has('tgWebAppVersion');

const endpoint = 'https://jupazylwksjsxtnoifpu.supabase.co/functions/v1/pet-save';

export function signedAccountRequest(method, body) {
  return fetch(endpoint, {method, headers: { 'Content-Type': 'application/json',
    'x-telegram-init-data': initData || '', 'x-pet-account': 'linked' },
    body: method === 'POST' ? body : body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
}

export function telegramCloud(restore, notice, accountRequest) {
  let revision = 0;
  let pending = null;
  let busy = false;
  async function request(method, body) {
    if (accountRequest) return accountRequest(method, body);
    return fetch(endpoint, { method, headers: { 'Content-Type': 'application/json', 'x-telegram-init-data': initData || '' },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000), keepalive: method === 'PUT' });
  }
  async function pull(force = false) {
    const response = await request('GET');
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(String(response.status));
    const row = await response.json();
    const pet = readPet(JSON.stringify(row.pet));
    if (!pet) throw new Error('invalid save');
    if (pending && !force) return pet;
    if (row.revision !== revision) restore(pet);
    revision = row.revision;
    return pet;
  }
  async function sync() {
    if (busy) return;
    busy = true;
    try {
      if (!pending) await pull();
      while (pending) {
        const sent = pending;
        const response = await request('PUT', { revision, pet: sent });
        if (response.status === 409) {
          await pull(true);
          pending = null;
          notice('Загружен прогресс с другого устройства. Повтори последнее действие.');
          return;
        }
        if (!response.ok) throw new Error(String(response.status));
        revision = (await response.json()).revision;
        if (sent === pending) pending = null;
      }
      notice('');
    } catch (error) {
      notice(error.message === '401' ? 'Сессия истекла. Открой игру снова и войди через Telegram.' : 'Нет связи с облаком. Оставь игру открытой для повторной синхронизации.');
    } finally { busy = false; }
  }
  return { pull, sync, save(pet) { pending = pet; void sync(); } };
}
