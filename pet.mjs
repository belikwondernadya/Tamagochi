import { readDay } from './day.mjs';

export const SAVE_KEY = 'pixel-pet-v1';
export const SLEEP_MS = 10_000;
export const TRICK_GAMES = 3;
const STARTING_LEAVES = 120;
export const LEAF_PACK = 120;
const MINUTE_MS = 60_000;
const clamp = value => Math.max(0, Math.min(100, value));

export const ACTIONS = {
  feed: { label: 'Кормить', event: 'Поел' },
  play: { label: 'Играть', event: 'Поиграл' },
  sleep: { label: 'Спать', event: 'Выспался' },
  trick: { label: 'Показать трюк', event: 'Показал трюк' },
  buy: { label: 'Купить', event: 'Обустроил домик' },
  topUp: { label: 'Пополнить баланс', event: 'Получил демонабор' },
};

export const MEALS = {
  apple: { name: 'Яблоко', satiety: 30 },
  porridge: { name: 'Каша', satiety: 30 },
  cookie: { name: 'Печенье', satiety: 30 },
};

export const DECOR = {
  flower: { name: 'Цветок', price: 30 },
  rug: { name: 'Коврик', price: 50 },
  woodland: { name: 'Лесное окно', price: 160 },
  lamp: { name: 'Лампа', price: 60 },
  wallpaper: { name: 'Хвойные обои', price: 100 },
};

export function createPet(name) {
  const cleanName = name.trim();
  if (!cleanName) return null;
  return {
    name: cleanName, food: 30, joy: 70, energy: 60, sleepUntil: null, awakeMs: 0,
    games: 0, leaves: STARTING_LEAVES, demoPackClaimed: false, daily: null, owned: [], lastFed: null, events: [],
  };
}

function validEvent(entry) {
  return Boolean(ACTIONS[entry?.action]?.event &&
    typeof entry.detail === 'string' && Number.isFinite(entry.at) && Math.abs(entry.at) <= 8.64e15);
}

export function readPet(raw, decor = DECOR) {
  try {
    const data = JSON.parse(raw);
    const pet = typeof data?.name === 'string' && createPet(data.name);
    if (!pet) return null;
    for (const key of ['food', 'joy', 'energy']) {
      if (Number.isFinite(data[key])) pet[key] = clamp(Math.round(data[key]));
    }
    if (Number.isFinite(data.sleepUntil) && data.sleepUntil > 0) pet.sleepUntil = data.sleepUntil;
    if (Number.isFinite(data.awakeMs)) pet.awakeMs = Math.max(0, data.awakeMs % MINUTE_MS);
    if (Array.isArray(data.events)) {
      pet.events = data.events.filter(validEvent).slice(0, 10);
    }
    // Older saves can recover play progress and the last feeding from their diary.
    const games = Number.isFinite(data.games) ? Math.floor(data.games) : pet.events.filter(e => e.action === 'play').length;
    pet.games = Math.max(0, Math.min(TRICK_GAMES, games));
    pet.demoPackClaimed = data.demoPackClaimed === true;
    if (Number.isSafeInteger(data.leaves)) pet.leaves = Math.max(0, data.leaves);
    pet.daily = readDay(data.daily);
    if (Array.isArray(data.owned)) pet.owned = [...new Set(data.owned.filter(id => Object.hasOwn(decor, id)))];
    pet.lastFed = data.lastFed?.action === 'feed' && validEvent(data.lastFed)
      ? data.lastFed : pet.events.find(e => e.action === 'feed') || null;
    return pet;
  } catch {
    return null;
  }
}

function log(pet, action, detail, at) {
  const entry = { action, detail, at };
  return {
    ...pet,
    lastFed: action === 'feed' ? entry : pet.lastFed,
    events: [entry, ...pet.events].slice(0, 10),
  };
}

// Derive ongoing effects from ownership so they also work for older saves.
export function decorBonus(pet, decor, stat) {
  return pet.owned.reduce((total, id) => {
    const item = decor[id];
    return item?.stat === stat ? total + item.bonus : total;
  }, 0);
}

export function advance(pet, now, visibleMs = 0, decor = DECOR) {
  let next = pet;
  let elapsed = Math.max(0, visibleMs);
  if (pet.sleepUntil !== null) {
    if (now < pet.sleepUntil) return { pet, woke: false };
    elapsed = Math.min(elapsed, now - pet.sleepUntil);
    const energy = clamp(pet.energy + 40 + decorBonus(pet, decor, 'energy'));
    next = log({ ...pet, energy, sleepUntil: null }, 'sleep',
      `Энергия ${pet.energy}% → ${energy}%`, pet.sleepUntil);
  }
  if (elapsed > 0) {
    const accumulated = next.awakeMs + elapsed;
    const loss = 5 * Math.floor(accumulated / MINUTE_MS);
    next = {
      ...next,
      awakeMs: accumulated % MINUTE_MS,
      food: clamp(next.food - loss),
      joy: clamp(next.joy - loss),
      energy: clamp(next.energy - loss),
    };
  }
  return { pet: next, woke: pet.sleepUntil !== null };
}

export function mood(pet) {
  if (pet.sleepUntil !== null) return 'sleep';
  const low = Math.min(pet.energy, pet.food, pet.joy);
  if (low > 30) return 'idle';
  if (low === pet.energy) return 'tired';
  return low === pet.food ? 'hungry' : 'bored';
}

export function blocked(pet, action, item, decor = DECOR) {
  if (action === 'topUp') return pet.demoPackClaimed ? 'packClaimed' : null;
  if (pet.sleepUntil !== null) return 'sleeping';
  if (action === 'feed' && pet.food === 100) return 'full';
  if (action === 'play' && pet.energy < 15) return 'lowEnergy';
  if (action === 'sleep' && pet.energy === 100) return 'rested';
  if (action === 'trick' && pet.games < TRICK_GAMES) return 'lockedTrick';
  if (action === 'buy' && Object.hasOwn(decor, item)) {
    if (pet.owned.includes(item)) return 'owned';
    if (pet.leaves < decor[item].price) return 'lowBalance';
  }
  return null;
}

export function care(pet, action, now, item, meals = MEALS, decor = DECOR) {
  const reason = blocked(pet, action, item, decor);
  if (reason) return { pet, reason };
  switch (action) {
    case 'feed': {
      const meal = item ?? 'porridge';
      if (!Object.hasOwn(meals, meal)) throw new RangeError(`Unknown meal: ${meal}`);
      const { name, satiety, price = 0 } = meals[meal];
      if (pet.leaves < price) return { pet, reason: 'lowBalance' };
      const food = clamp(pet.food + satiety);
      const cost = price ? ` · −${price} лист.` : '';
      return { pet: log({ ...pet, food, leaves: pet.leaves - price }, action, `${name} · сытость ${pet.food}% → ${food}%${cost}`, now) };
    }
    case 'play': {
      const joy = clamp(pet.joy + 25 + decorBonus(pet, decor, 'joy'));
      const energy = clamp(pet.energy - 15);
      const food = clamp(pet.food - 10);
      const games = Math.min(TRICK_GAMES, pet.games + 1);
      return { pet: log({ ...pet, joy, energy, food, games }, action,
        `Настроение ${joy}% · энергия ${energy}% · сытость ${food}%`, now) };
    }
    case 'sleep':
      return { pet: { ...pet, sleepUntil: now + SLEEP_MS } };
    case 'trick':
      return { pet: log({ ...pet, games: 0 }, action, 'Связал шарф', now) };
    case 'topUp': {
      const progress = { ...pet, leaves: pet.leaves + LEAF_PACK, demoPackClaimed: true };
      return { pet: log(progress, action, `+${LEAF_PACK} листочков · демопополнение`, now) };
    }
    case 'buy': {
      if (!Object.hasOwn(decor, item)) throw new RangeError(`Unknown decor: ${item}`);
      const { name, price, stat, bonus } = decor[item];
      const leaves = pet.leaves - price;
      const next = { ...pet, leaves, owned: [...pet.owned, item] };
      if (stat) next[stat] = clamp(pet[stat] + bonus);
      return { pet: log(next,
        action, `${name} · потрачено ${price} листочков`, now) };
    }
    default:
      throw new Error(`Unknown care action: ${action}`);
  }
}
