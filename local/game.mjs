import { advance, care, createPet, readPet, decorBonus, DECOR, MEALS, TRICK_GAMES } from '../pet.mjs?v=cottage3';
import { localDay } from '../day.mjs';
import { quests, scenes } from './stories.mjs?v=daily8';
import { createRound, roundWon } from './minigames.mjs?v=daily8';

export const SAVE = 'pixel-local-stories-v1';
export const daily = Object.keys(quests);
export const portraitGames = daily.filter(key => quests[key].portrait);
export const story = daily.filter(key => !quests[key].portrait);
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
    day: morning(now), steps: {}, completions: {}, undated: {}, photos: [], favorite: null,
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
  for (const key of story) {
    const id = data.undated?.[key];
    if (scenes[id]?.quest === key && isResult(id)) game.undated[key] = id;
  }
  for (const [date, entries] of Object.entries(data.completions ?? {})) {
    const day = Number(date);
    if (!Number.isInteger(day) || Math.abs(day) > 100_000_000 || String(day) !== date || day > game.day) continue;
    for (const key of daily) {
      const id = entries?.[key];
      if (scenes[id]?.quest === key && isResult(id)) recordCompletion(game, key, id, day);
    }
  }
  // Old story wins stayed in steps forever. Only a dated win counts for today.
  for (const key of daily) {
    const id = game.completions[game.day]?.[key] ?? data.steps?.[key];
    if (scenes[id]?.quest !== key) continue;
    if (isResult(id) && !game.completions[game.day]?.[key]) {
      if (story.includes(key)) {
        if (!milestone(game, key)) game.undated[key] = id;
        continue;
      }
      // The three original daily games always belonged to the saved day.
      recordCompletion(game, key, id);
    }
    game.steps[key] = id;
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
    game.steps = {};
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
  return !!game.completions[game.day]?.[key];
}

export function milestone(game, key) {
  return game.undated[key] ?? Object.values(game.completions).find(entries => entries[key])?.[key];
}

function isResult(id) {
  const scene = scenes[id];
  return !scene.mini;
}

function recordCompletion(game, key, id, day = game.day) {
  game.completions[day] ??= {};
  game.completions[day][key] = id;
}

export function questRound(game, key, replay = false) {
  const scene = scenes[replay ? quests[key].start : current(game, key)];
  return createRound(scene.mini, { stage: scene.stage, favorite: game.favorite });
}

export function completeRound(game, key, day, round, now = Date.now()) {
  const scene = scenes[current(game, key)];
  if (day !== game.day || done(game, key) || !scene.win || scene.mini !== round.kind || !roundWon(round)) return false;
  let result = scene.win;
  if (key === 'scarf') game.pet.games = TRICK_GAMES;
  if (key === 'rug') {
    game.pet.energy = Math.min(100, game.pet.energy + 40 + decorBonus(game.pet, cottageItems, 'energy'));
  }
  if (key === 'breakfast') {
    result = round.target;
    const meal = { ...pantryMeals[result], price: 0 };
    game.pet = care(game.pet, 'feed', now, result, { [result]: meal }).pet;
  }
  game.steps[key] = result;
  game.pet.joy = Math.min(100, game.pet.joy + decorBonus(game.pet, cottageItems, 'joy'));
  recordCompletion(game, key, result);
  game.pet.leaves += 10;
  return true;
}

export function completedGroups(game) {
  const groups = Object.entries(game.completions)
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([day, entries]) => ({ day: Number(day), keys: Object.keys(entries) }));
  const undated = Object.keys(game.undated);
  if (undated.length) groups.push({ day: null, keys: undated });
  return groups;
}

export function questList(game, completed = false) {
  return daily.filter(key => done(game, key) === completed);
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

export function canTakePhoto(game) {
  return portraitGames.every(key => done(game, key));
}

export function takePhoto(game) {
  if (!canTakePhoto(game)) return false;
  if (!game.photos.includes(game.day)) game.photos.unshift(game.day);
  return true;
}
