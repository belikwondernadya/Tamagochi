const DAY_MS = 86_400_000;

export const STORIES = [
  {
    key: 'window', title: 'День у окна',
    tasks: ['Выбери завтрак в кладовой.', 'Поиграй с Пикселем, чтобы открыть трюк.', 'Покажи трюк с шарфом.'],
    goals: ['feed', 'ready', 'trick'],
  },
  {
    key: 'sleep', title: 'Сонный день',
    tasks: ['Выбери завтрак в кладовой.', 'Поиграй с Пикселем в клубок.', 'Уложи Пикселя спать и дождись пробуждения.'],
    goals: ['feed', 'play', 'sleep'],
  },
  {
    key: 'decor', title: 'День обустройства',
    tasks: ['Выбери завтрак в кладовой.', 'Поиграй с Пикселем в клубок.', 'В «Домике» примерь или установи декор.'],
    goals: ['feed', 'play', 'decor'],
  },
];

export function localDay(now) {
  const date = new Date(now);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export function paletteAt(now) {
  const hour = new Date(now).getHours();
  return hour >= 6 && hour < 18 ? 'azure' : 'blackberry';
}

export function readDay(data) {
  if (!Number.isSafeInteger(data?.first) || !Number.isSafeInteger(data.day) || data.day < data.first) return null;
  return {
    first: data.first,
    day: data.day,
    step: Number.isInteger(data.step) ? Math.min(3, Math.max(0, data.step)) : 0,
    careReward: data.careReward === true,
    trickReward: data.trickReward === true,
  };
}

export function storyFor(daily) {
  return STORIES[(daily.day - daily.first) % STORIES.length];
}

function advanceGoals(pet, daily, action, requiredGames) {
  const { goals } = storyFor(daily);
  let step = daily.step;
  if (goals[step] === action || (goals[step] === 'decor' && action === 'buy')) step++;
  while ((goals[step] === 'feed' && pet.food === 100) ||
    (goals[step] === 'ready' && pet.games >= requiredGames)) step++;
  return step === daily.step ? daily : { ...daily, step };
}

export function refreshDay(pet, now, requiredGames) {
  const day = localDay(now);
  let daily = pet.daily;
  if (!daily || daily.day < day) {
    daily = { first: daily?.first ?? day, day, step: 0, careReward: false, trickReward: false };
  }
  daily = advanceGoals(pet, daily, null, requiredGames);
  return daily === pet.daily ? pet : { ...pet, daily };
}

export function recordDayAction(pet, action, now, requiredGames) {
  if (pet.daily && localDay(now) < pet.daily.day) return { pet, earned: 0, completed: false };
  // Match the explicit action before evaluating automatic milestones on the new state.
  const day = localDay(now);
  const previous = pet.daily?.day === day ? pet.daily
    : { first: pet.daily?.first ?? day, day, step: 0, careReward: false, trickReward: false };
  const progressed = advanceGoals(pet, previous, action, requiredGames);
  const careReward = !progressed.careReward && ['feed', 'play', 'sleep'].includes(action);
  const trickReward = !progressed.trickReward && action === 'trick';
  const earned = careReward ? 10 : trickReward ? 5 : 0;
  const daily = {
    ...progressed,
    careReward: progressed.careReward || careReward,
    trickReward: progressed.trickReward || trickReward,
  };
  return { pet: { ...pet, daily, leaves: pet.leaves + earned }, earned, completed: previous.step < 3 && daily.step === 3 };
}
