import assert from 'node:assert/strict';
import { advance, care, createPet, DECOR, LEAF_PACK, MEALS, mood, readPet, SLEEP_MS, TRICK_GAMES } from '../pet.mjs';

const start = createPet('  Пиксель  ');
const now = 1_800_000_000_000;

assert.equal(createPet(' \t '), null);
assert.equal(start.name, 'Пиксель');
assert.deepEqual([start.food, start.joy, start.energy], [30, 70, 60]);
assert.equal(start.events.length, 0);
assert.equal(mood(start), 'hungry');

const fed = care(start, 'feed', now).pet;
assert.equal(fed.food, 60);
assert.equal(fed.events[0].action, 'feed');
const full = care({ ...fed, food: 95 }, 'feed', now).pet;
assert.equal(full.food, 100);
assert.deepEqual(care(full, 'feed', now), { pet: full, reason: 'full' });
for (const [id, meal] of Object.entries(MEALS)) {
  const result = care(start, 'feed', now, id).pet;
  assert.equal(result.food, 60);
  assert.equal(result.joy, start.joy);
  assert.equal(result.energy, start.energy);
  assert.equal(result.events[0].detail, `${meal.name} · сытость 30% → 60%`);
  assert.deepEqual(readPet(JSON.stringify(result)), result);
  assert.deepEqual(care(full, 'feed', now, id), { pet: full, reason: 'full' });
}
assert.throws(() => care(start, 'feed', now, 'unknown'), RangeError);

const played = care(fed, 'play', now).pet;
assert.deepEqual([played.food, played.joy, played.energy], [50, 95, 45]);
const exhausted = { ...played, energy: 14 };
assert.deepEqual(care(exhausted, 'play', now), { pet: exhausted, reason: 'lowEnergy' });
assert.equal(care({ ...start, energy: 15 }, 'play', now).pet.energy, 0);
assert.equal(care({ ...start, energy: 100 }, 'sleep', now).reason, 'rested');

const asleep = care(played, 'sleep', now).pet;
assert.equal(asleep.sleepUntil, now + SLEEP_MS);
assert.equal(mood(asleep), 'sleep');
assert.deepEqual(asleep.events, played.events);
for (const action of ['feed', 'play', 'sleep']) {
  assert.deepEqual(care(asleep, action, now), { pet: asleep, reason: 'sleeping' });
}
for (const meal of Object.keys(MEALS)) {
  assert.deepEqual(care(asleep, 'feed', now, meal), { pet: asleep, reason: 'sleeping' });
}
const reloaded = readPet(JSON.stringify(asleep));
assert.deepEqual(advance(reloaded, now + 4000, 4000), { pet: asleep, woke: false });
const completed = advance(reloaded, now + SLEEP_MS).pet;
assert.equal(completed.energy, 85);
assert.equal(completed.sleepUntil, null);
assert.equal(completed.events[0].action, 'sleep');
assert.equal(completed.events[0].at, now + SLEEP_MS);
assert.deepEqual(advance(readPet(JSON.stringify(completed)), now + 40_000), { pet: completed, woke: false });
assert.equal(advance(care({ ...start, energy: 90 }, 'sleep', now).pet, now + SLEEP_MS).pet.energy, 100);

const partial = advance(start, now, 59_999).pet;
assert.equal(partial.food, 30);
assert.deepEqual(advance(partial, now + 120_000, 0).pet, partial);
const afterMinute = advance(partial, now + 120_001, 1).pet;
assert.deepEqual([afterMinute.food, afterMinute.joy, afterMinute.energy], [25, 65, 55]);
const afterSleep = advance({ ...asleep, awakeMs: 59_000 }, now + SLEEP_MS + 1000, SLEEP_MS + 1000).pet;
assert.deepEqual([afterSleep.food, afterSleep.joy, afterSleep.energy], [45, 90, 80]);
const zero = advance(start, now + 1_200_000, 1_200_000).pet;
assert.deepEqual([zero.food, zero.joy, zero.energy], [0, 0, 0]);
assert.equal(mood(zero), 'tired');
assert.equal(care(zero, 'feed', now).pet.food, 30);
assert.equal(mood({ ...start, food: 20, joy: 20, energy: 25 }), 'hungry');
assert.equal(mood({ ...start, food: 20, joy: 5, energy: 20 }), 'bored');
assert.equal(mood({ ...start, food: 31 }), 'idle');

let tracked = start;
for (let i = 0; i < 13; i++) tracked = care({ ...tracked, food: 0 }, 'feed', now + i).pet;
assert.equal(tracked.events.length, 10);
assert.deepEqual(tracked.events.map(e => e.at - now), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
assert.equal(readPet('broken'), null);

assert.deepEqual(care(start, 'trick', now), { pet: start, reason: 'lockedTrick' });
let trained = start;
for (let i = 0; i < TRICK_GAMES; i++) trained = care(trained, 'play', now + i).pet;
assert.equal(trained.games, TRICK_GAMES);
const trick = care(trained, 'trick', now + 4).pet;
assert.equal(trick.events[0].action, 'trick');
assert.equal(trick.games, 0);
assert.deepEqual([trick.food, trick.joy, trick.energy], [trained.food, trained.joy, trained.energy]);
const reloadedTrick = readPet(JSON.stringify(trick));
assert.equal(reloadedTrick.games, 0);
assert.deepEqual(care(reloadedTrick, 'trick', now + 5), { pet: reloadedTrick, reason: 'lockedTrick' });
const restingAfterTrick = care(reloadedTrick, 'sleep', now + 6).pet;
let retrained = advance(restingAfterTrick, restingAfterTrick.sleepUntil).pet;
for (let i = 0; i < TRICK_GAMES - 1; i++) {
  retrained = care(retrained, 'play', now + SLEEP_MS + 7 + i).pet;
  assert.equal(care(retrained, 'trick', now + SLEEP_MS + 10).reason, 'lockedTrick');
}
retrained = care(retrained, 'play', now + SLEEP_MS + 10).pet;
assert.equal(care(retrained, 'trick', now + SLEEP_MS + 11).pet.games, 0);
assert.equal(care(asleep, 'trick', now).reason, 'sleeping');
const legacy = { name: trained.name, food: trained.food, joy: trained.joy, energy: trained.energy, events: trained.events };
assert.equal(readPet(JSON.stringify(legacy)).games, TRICK_GAMES);
assert.equal(readPet(JSON.stringify({ ...legacy, events: [] })).leaves, 120);
assert.equal(readPet(JSON.stringify({ ...legacy, events: fed.events })).lastFed.detail, fed.events[0].detail);
assert.equal(readPet(JSON.stringify({ ...fed, events: [] })).lastFed.detail, fed.events[0].detail);

let furnished = trick;
for (const item of ['flower', 'rug']) {
  const previous = furnished;
  furnished = care(furnished, 'buy', now + 5, item).pet;
  assert.equal(furnished.leaves, previous.leaves - DECOR[item].price);
  assert.ok(furnished.owned.includes(item));
  assert.deepEqual(care(furnished, 'buy', now + 6, item), { pet: furnished, reason: 'owned' });
}
assert.equal(furnished.leaves, 40);
assert.deepEqual(readPet(JSON.stringify(furnished)), furnished);
assert.equal(care({ ...start, leaves: 10 }, 'buy', now, 'flower').reason, 'lowBalance');
assert.equal(care(asleep, 'buy', now, 'rug').reason, 'sleeping');
assert.equal(care(furnished, 'buy', now, 'woodland').reason, 'lowBalance');
const fullBalance = care(start, 'topUp', now).pet;
assert.equal(readPet(JSON.stringify(fullBalance)).leaves, start.leaves + LEAF_PACK);
const topped = care(furnished, 'topUp', now).pet;
assert.equal(topped.leaves, 40 + LEAF_PACK);
assert.deepEqual(readPet(JSON.stringify(topped)), topped);
assert.deepEqual(care(topped, 'topUp', now + 1), { pet: topped, reason: 'packClaimed' });
const collection = care(topped, 'buy', now + 2, 'woodland').pet;
assert.equal(collection.leaves, 0);
assert.ok(collection.owned.includes('woodland'));
assert.deepEqual(readPet(JSON.stringify(collection)), collection);
assert.equal(care(collection, 'buy', now + 3, 'woodland').reason, 'owned');

console.log('OK: уход, дневник, сохранение, миграция, разблокировка трюка и покупка декора');
