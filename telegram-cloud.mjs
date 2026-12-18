import { readPet } from './pet.mjs';

export function telegramCloud(restore, notice, request, decode = readPet) {
  let revision = 0;
  let pending = null;
  let busy = false;
  async function pull(force = false) {
    const response = await request('GET');
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(String(response.status));
    const row = await response.json();
    const pet = decode(JSON.stringify(row.pet));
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
