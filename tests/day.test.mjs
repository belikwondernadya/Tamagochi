import assert from 'node:assert/strict';
import { localDay, paletteAt, recordDayAction, refreshDay, storyFor } from '../day.mjs';
import { advance, care, createPet, readPet, TRICK_GAMES } from '../pet.mjs';

const date = new Date(2026, 11, 1, 23, 45).getTime();
const tomorrow = new Date(2026, 11, 2, 0, 5).getTime();
const third = new Date(2026, 11, 3, 10).getTime();
const start = createPet('Пиксель');

assert.equal(paletteAt(new Date(2026, 11, 1, 5, 59, 59)), 'blackberry');
assert.equal(paletteAt(new Date(2026, 11, 1, 6)), 'azure');
assert.equal(paletteAt(new Date(2026, 11, 1, 17, 59, 59)), 'azure');
assert.equal(paletteAt(new Date(2026, 11, 1, 18)), 'blackberry');
assert.equal(paletteAt(new Date(2026, 11, 2, 0)), 'blackberry');

const refresh = (pet, now) => refreshDay(pet, now, TRICK_GAMES);
const record = (pet, action, now) => recordDayAction(pet, action, now, TRICK_GAMES);
function succeed(pet, action, now, item) {
  const result = care(pet, action, now, item);
  assert.equal(result.reason, undefined);
  return record(result.pet, action, now);
}

let pet = refresh(start, date);
assert.equal(storyFor(pet.daily).key, 'window');
assert.equal(pet.daily.step, 0);
assert.equal(refresh({ ...pet, food: 100 }, date).daily.step, 1);
const breakfast = succeed(pet, 'feed', date, 'apple');
assert.equal(breakfast.earned, 10);
assert.equal(breakfast.pet.daily.step, 1);
pet = breakfast.pet;
for (let i = 1; i <= 3; i++) {
  const play = succeed(pet, 'play', date + i);
  assert.equal(play.earned, 0);
  assert.equal(play.pet.daily.step, i < 3 ? 1 : 2);
  pet = play.pet;
}
const trick = succeed(pet, 'trick', date + 5);
assert.equal(trick.earned, 5);
assert.equal(trick.completed, true);
assert.equal(trick.pet.daily.step, 3);
assert.equal(trick.pet.games, 0);
assert.equal(trick.pet.leaves, 135);
assert.equal(record(trick.pet, 'trick', date + 6).earned, 0);
assert.deepEqual(readPet(JSON.stringify(trick.pet)), trick.pet);

pet = refresh(trick.pet, tomorrow);
assert.equal(pet.daily.day - localDay(date), 1);
assert.equal(storyFor(pet.daily).key, 'sleep');
assert.equal(record(pet, 'sleep', date).earned, 0);
pet = succeed(pet, 'feed', tomorrow).pet;
pet = advance(care(pet, 'sleep', tomorrow).pet, tomorrow + 10000).pet;
assert.equal(record(pet, 'sleep', tomorrow + 10000).pet.daily.step, 1);
pet = succeed(pet, 'play', tomorrow + 10001).pet;
const sleeping = care(pet, 'sleep', tomorrow + 10002).pet;
const awake = advance(sleeping, sleeping.sleepUntil).pet;
pet = record(awake, 'sleep', sleeping.sleepUntil).pet;
assert.equal(pet.daily.step, 3);
assert.equal(pet.leaves, 145);

pet = refresh(pet, third);
assert.equal(storyFor(pet.daily).key, 'decor');
pet = succeed(pet, 'feed', third).pet;
pet = succeed(pet, 'play', third + 1).pet;
const preview = record(pet, 'decor', third + 2);
assert.equal(preview.completed, true);
assert.equal(preview.pet.owned.length, 0);
assert.equal(preview.pet.leaves, pet.leaves);

console.log('OK: три истории, ежедневные награды, пробуждение, примерка и сохранение');
