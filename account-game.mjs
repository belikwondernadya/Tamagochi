import { start, restore } from './local/game.mjs?v=cottage3';
import { telegramCloud } from './telegram-cloud.mjs?v=pages1';

// Keep the pet at the top level for save_account_pet and existing accounts.
export function accountSnapshot({ pet, ...adventure }) {
  return { ...pet, adventure };
}

export function readAccountGame(raw, now = Date.now()) {
  const { adventure, ...pet } = JSON.parse(raw);
  const progress = adventure === undefined ? { ...start(now), met: true } : adventure;
  return restore(JSON.stringify({ ...progress, pet }), now);
}

// Navigation updates the fractional awake time, but shouldn't create a cloud
// revision or interrupt a game being played on another device.
function progressKey(game) {
  return JSON.stringify(game, (key, value) => key === 'awakeMs' ? undefined : value);
}

export async function openAccountGame(request, notice, mount) {
  let replace;
  let last;
  const cloud = telegramCloud(game => {
    last = progressKey(game);
    replace?.(game);
  }, notice, request, readAccountGame);
  const existing = await cloud.pull();
  const game = existing ?? start(Date.now());
  last = progressKey(game);
  replace = mount(game, {
    first: !existing || !!game.intro,
    persist(current) {
      if (!current.met && !current.intro) return;
      const key = progressKey(current);
      if (key === last) return;
      last = key;
      // Snapshot nested quest data while an earlier request may still be in flight.
      cloud.save(JSON.parse(JSON.stringify(accountSnapshot(current))));
    },
  });
  return cloud.sync;
}
