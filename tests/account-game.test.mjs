import assert from 'node:assert/strict';
import { createPet } from '../pet.mjs';
import { openAccountGame } from '../account-game.mjs';
import { winStory } from './story-rounds.mjs';
import { act, questRound, completeRound, current } from '../local/game.mjs';

let row;
let writes = 0;
const request = async (method, body) => {
  if (method === 'GET') return { status: row ? 200 : 404, ok: !!row, json: async () => row };
  assert.ok(body.pet.name.trim());
  if (body.revision !== (row?.revision ?? 0)) return { status: 409 };
  writes++;
  row = { revision: body.revision + 1, pet: body.pet };
  return { ok: true, json: async () => row };
};
const settle = () => new Promise(resolve => setImmediate(resolve));
async function open() {
  const view = {};
  view.sync = await openAccountGame(request, text => { view.notice = text; }, (game, options) => {
    Object.assign(view, {game, ...options});
    return restored => { view.game = restored; };
  });
  return view;
}
const fresh = await open();
assert.equal(fresh.first, true);
fresh.persist(fresh.game);
assert.equal(writes, 0);
fresh.game.pet.name = 'Ириска';
fresh.game.intro = 'meet';
fresh.persist(fresh.game);
await settle();
assert.equal(row.pet.name, 'Ириска');
assert.equal((await open()).game.intro, 'meet');

const now = Date.now();
row = { revision: 3, pet: { ...createPet('Мурзик'), leaves: 89, owned: ['rug'],
  events: [{ at: now, action: 'buy', detail: 'Коврик' }] } };
const phone = await open();
assert.equal(phone.first, false);
assert.equal(phone.game.pet.name, 'Мурзик');
assert.equal(phone.game.pet.leaves, 89);
assert.deepEqual(phone.game.pet.owned, ['rug']);
assert.equal(phone.game.pet.events[0].detail, 'Коврик');
phone.game.pet.awakeMs = 400;
phone.persist(phone.game);
assert.equal(row.revision, 3);
act(phone.game, 'buy', now, 'clock');
phone.persist(phone.game);
const firstRound = questRound(phone.game, 'bird');
winStory(firstRound);
assert.ok(completeRound(phone.game, 'bird', phone.game.day, firstRound, now));
assert.equal(row.pet.adventure.steps.bird, undefined);
phone.persist(phone.game);
await settle();
const laptop = await open();
assert.equal(laptop.game.pet.leaves, 79);
assert.deepEqual(laptop.game.pet.owned, ['rug', 'clock']);
assert.equal(current(laptop.game, 'bird'), 'feather');
assert.equal(laptop.game.pet.joy, 74);
act(laptop.game, 'buy', now, 'lamp');
laptop.persist(laptop.game);
await settle();
act(phone.game, 'buy', now, 'flower');
phone.persist(phone.game);
await settle();
assert.match(phone.notice, /другого устройства/);
assert.deepEqual(phone.game.pet.owned, ['rug', 'clock', 'lamp']);
assert.equal(phone.game.pet.leaves, 19);
assert.equal(current(phone.game, 'bird'), 'feather');
row.pet.adventure.day = null;
await assert.rejects(open(), /сохранение/);
