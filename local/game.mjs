import { advance, care, createPet, readPet, decorBonus, DECOR, MEALS, TRICK_GAMES } from '../pet.mjs?v=cottage3';
import { localDay } from '../day.mjs';
import { quests, scenes } from './stories.mjs';
import { roundWon } from './minigames.mjs';

export const SAVE = 'pixel-local-stories-v1';
export const daily = Object.keys(quests).filter(key => quests[key].daily);
export const story = Object.keys(quests).filter(key => !quests[key].daily);
const tutorial = ['meet', 'bowl', 'fed', 'yarn', 'loop', 'nap', 'wake', 'book'];
export const NAP = 4000;
export const pantryMeals = {
  apple: { name: MEALS.apple.name, satiety: 10, price: 0 },
  porridge: { name: MEALS.porridge.name, satiety: 50, price: 5 },
  cookie: { name: MEALS.cookie.name, satiety: 25, price: 3 },
};
export const cottageItems = {
  flower: { ...DECOR.flower, name: 'Фиалка', stat: 'joy', bonus: 3, line: 'Как приятно пахнет!' },
  rug: { ...DECOR.rug, stat: 'energy', bonus: 5, line: 'Какой мягкий коврик!' },
  clock: { name: 'Часы', price: 20, stat: 'joy', bonus: 2, line: 'Тик-так! А когда время обниматься?' },
  lamp: { ...DECOR.lamp, stat: 'energy', bonus: 6, line: 'Какой тёплый свет! Теперь можно читать перед сном.' },
  wallpaper: { ...DECOR.wallpaper, name: 'Обои', stat: 'joy', bonus: 10, line: 'Сколько ёлочек! Будто мы в лесу.' },
  woodland: { ...DECOR.woodland, name: 'Шторы', stat: 'energy', bonus: 16, line: 'Смотри, как светятся огоньки у окна!' },
};

function morning(now) {
  const date = new Date(now);
  date.setHours(date.getHours() - 6);
  return localDay(date);
}

export function start(now) {
  return {
    pet: { ...createPet('Пиксель'), food: 75, joy: 90 },
    day: morning(now), steps: {}, completions: {}, photos: [], favorite: null,
    intro: null, color: 'azure', pot: 'window', met: false,
  };
}

export function restore(raw, now) {
  const data = JSON.parse(raw);
  const pet = readPet(JSON.stringify(data?.pet), cottageItems);
  if (!pet || !Number.isSafeInteger(data.day)) throw Error('Некорректное сохранение');
  const game = start(now);
  game.pet = pet;
  game.day = data.day;
  for (const key of [...story, ...daily]) {
    const id = data.steps?.[key];
    if (scenes[id]?.quest === key) game.steps[key] = id;
  }
  for (const [date, entries] of Object.entries(data.completions ?? {})) {
    const day = Number(date);
    if (!Number.isInteger(day) || Math.abs(day) > 100_000_000 || String(day) !== date || day > game.day) continue;
    for (const key of [...story, ...daily]) {
      const id = entries?.[key];
      if (scenes[id]?.quest === key && isResult(id)) recordCompletion(game, key, id, day);
    }
  }
  // Old saves only retain the last game day's daily quest results.
  for (const key of daily) {
    if (done(game, key)) recordCompletion(game, key, current(game, key));
  }
  game.intro = tutorial.includes(data.intro) ? data.intro : null;
  game.met = data.met === true;
  game.favorite = Object.hasOwn(MEALS, data.favorite) ? data.favorite : null;
  if (data.color === 'lilac') game.color = data.color;
  if (data.pot === 'shelf') game.pot = data.pot;
  if (Array.isArray(data.photos)) game.photos = data.photos.filter(Number.isSafeInteger);
  tick(game, now);
  return game;
}

export function tick(game, now, elapsed = 0) {
  const day = morning(now);
  const reset = day > game.day;
  if (reset) {
    for (const key of daily) delete game.steps[key];
    game.day = day;
  }
  const result = advance(game.pet, now, elapsed, cottageItems);
  game.pet = result.pet;
  if (result.woke && game.intro === 'nap') game.intro = 'wake';
  return { reset, woke: result.woke };
}

export function need({ energy, food, joy }) {
  if (energy <= 30) return ['tired', 'Глазки слипаются… Уложишь меня спать?'];
  if (food <= 45) return ['hungry', 'У меня урчит животик. Покормишь меня?'];
  if (joy <= 60) return ['bored', 'Мне скучно. Давай поиграем с клубком?'];
  return ['idle', 'Как же хорошо дома!'];
}

export function current(game, key) {
  return game.steps[key] || quests[key].start;
}

export function done(game, key) {
  return isResult(current(game, key));
}

function isResult(id) {
  const scene = scenes[id];
  return !scene.choices && !scene.after && !scene.win;
}

function recordCompletion(game, key, id, day = game.day) {
  game.completions[day] ??= {};
  game.completions[day][key] = id;
}

function finish(game, key, id) {
  recordCompletion(game, key, id);
  game.pet.leaves += 10;
}

export function completeRound(game, key, day, round) {
  const scene = scenes[current(game, key)];
  if (day !== game.day || !scene.win || scene.mini !== round.kind || !roundWon(round)) return false;
  game.steps[key] = scene.win;
  game.pet.joy = Math.min(100, game.pet.joy + decorBonus(game.pet, cottageItems, 'joy'));
  finish(game, key, scene.win);
  return true;
}

export function completedGroups(game) {
  const groups = Object.entries(game.completions)
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([day, entries]) => ({ day: Number(day), keys: Object.keys(entries) }));
  const dated = new Set(groups.flatMap(group => group.keys));
  const undated = story.filter(key => done(game, key) && !dated.has(key));
  if (undated.length) groups.push({ day: null, keys: undated });
  return groups;
}

export function lock(game, key) {
  if (key === 'breakfast' && !story.slice(0, 3).every(k => done(game, k))) return 'Заверши первые три истории';
  if (key === 'flower' && !done(game, 'breakfast')) return 'Заверши «Завтрак у окна»';
}

export function questList(game, completed = false) {
  return [...story, ...daily].filter(key => !lock(game, key) && done(game, key) === completed);
}

export function available(game) {
  return questList(game).length;
}

export function act(game, action, now, item) {
  const result = care(game.pet, action, now, item, pantryMeals, cottageItems);
  if (result.reason) return result.reason;
  game.pet = result.pet;
  if (action === 'sleep') game.pet.sleepUntil = now + NAP;
  if (action === 'feed') game.favorite ||= item;
}

// A saved terminal scene is also the reward receipt. Only move along its outgoing edges.
export function choose(game, id, index, now) {
  const scene = scenes[id];
  const key = scene.quest;
  if (lock(game, key) || current(game, key) !== id || done(game, key)) return;
  let next = scene.after || scene.choices?.[index]?.[1];
  if (!next) return;
  if (id === 'place') {
    if (game.pet.owned.includes('rug')) next = 'nap';
    else if (act(game, 'buy', now, 'rug')) return 'Сначала накопи 50 листиков. Загляни в задания на сегодня!';
  }
  if (id === 'thread') game.color = index ? 'lilac' : 'azure';
  if (id === 'pot') game.pot = next;
  if (next === 'favorite') {
    next = game.favorite || 'porridge';
    // The story repeats a favourite breakfast without an unannounced purchase.
    const breakfast = { ...pantryMeals[next], price: 0 };
    game.pet = care(game.pet, 'feed', now, next, { [next]: breakfast }).pet;
  }
  if (next === 'hung') game.pet.games = TRICK_GAMES;
  if (next === 'rested') {
    game.pet.energy = Math.min(100, game.pet.energy + 40 + decorBonus(game.pet, cottageItems, 'energy'));
  }
  game.steps[key] = next;
  if (done(game, key)) finish(game, key, next);
}

export function takePhoto(game) {
  if (!daily.every(k => done(game, k))) return false;
  if (!game.photos.includes(game.day)) game.photos.unshift(game.day);
  return true;
}
