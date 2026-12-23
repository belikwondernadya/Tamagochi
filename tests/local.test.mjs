import assert from 'node:assert/strict';
import { act, available, questRound, completeRound, completedGroups, current, daily, done, milestone, need, portraitGames, questList, restore, start, story, takePhoto, tick } from '../local/game.mjs';
import { adjacent, advanceRound, createRound, MATCH_SIZE, nextBeat, playTile, replaySong, roundWon, songLight } from '../local/minigames.mjs';
import { scenes } from '../local/stories.mjs';
import { winStory } from './story-rounds.mjs';
import { journal, list, miniGame, room, roundControls, task } from '../local/views.mjs';

const now = new Date(2026, 11, 17, 15).getTime();
const before = new Date(2026, 11, 18, 5, 59).getTime();
const morning = new Date(2026, 11, 18, 6).getTime();

function finish(g, key) {
  const r = questRound(g,key);
  const leaves = g.pet.leaves;
  assert.match(miniGame(g, key, r), /data-cmd="mini:/);
  assert.equal(completeRound(g, key, g.day, r, now), false);
  winStory(r);
  assert.equal(completeRound(g, key, g.day - 1, r, now), false);
  assert.equal(completeRound(g, key, g.day, r, now), true);
  assert.ok(done(g,key));
  assert.match(task(g,key), /data-cmd="replay"/);
  assert.equal(completeRound(g, key, g.day, r, now), false);
  const again = questRound(g, key, true);
  winStory(again);
  assert.equal(completeRound(g, key, g.day, again, now), false);
  assert.equal(g.pet.leaves, leaves + 10);
}

function finishMini(g, key) {
  const scene = scenes[current(g, key)];
  const round = createRound(scene.mini);
  const leaves = g.pet.leaves;
  assert.equal(completeRound(g, key, g.day, round), false);
  assert.equal(done(g, key), false);
  if (round.kind === 'match') {
    while (!roundWon(round)) {
      playTile(round, 0);
      playTile(round, 0);
      assert.equal(round.selected, null);
      assert.equal(round.reaction, null);
      const found = round.board.some((_, i) => [i + 1, i + MATCH_SIZE].some(j => {
        if (j >= round.board.length || !adjacent(i, j)) return false;
        playTile(round, i);
        assert.equal(round.reaction, null);
        playTile(round, j);
        assert.equal(round.reaction, nextBeat(round) ? 'happy' : 'sad');
        return nextBeat(round) > 0;
      }));
      assert.ok(found, 'Every board must have a legal move');
      advanceRound(round);
    }
  } else if (round.kind === 'pairs') {
    const first = 0;
    const different = round.cards.findIndex(piece => piece !== round.cards[first]);
    playTile(round, first);
    assert.equal(round.reaction, null);
    playTile(round, different);
    assert.equal(round.reaction, 'sad');
    assert.ok(nextBeat(round));
    advanceRound(round);
    assert.deepEqual(round.open, []);
    for (const piece of new Set(round.cards)) {
      round.cards.forEach((card, i) => { if (card === piece) playTile(round, i); });
      assert.equal(round.reaction, 'happy');
    }
  } else {
    const watch = () => {
      assert.ok(replaySong(round));
      const shown = [];
      while (nextBeat(round)) {
        advanceRound(round);
        const note = songLight(round);
        if (note !== null) shown.push(note);
      }
      return shown;
    };
    const [first] = watch();
    playTile(round, (first + 1) % 4);
    assert.equal(round.reaction, 'sad');
    assert.equal(round.level, 0);
    assert.equal(round.ready, false);
    for (const length of [3, 4, 5]) {
      const notes = watch();
      assert.equal(notes.length, length);
      for (const note of notes) {
        playTile(round, note);
        assert.equal(round.reaction, 'happy');
      }
    }
  }
  assert.ok(roundWon(round));
  assert.equal(completeRound(g, key, g.day - 1, round), false);
  assert.equal(completeRound(g, key, g.day, round), true);
  assert.equal(current(g, key), scene.win);
  assert.equal(completeRound(g, key, g.day, round), false);
  assert.equal(g.pet.leaves, leaves + 10);
}

for (const [item, gain, price] of [['apple', 10, 0], ['cookie', 25, 3], ['porridge', 50, 5]]) {
  const hungry = start(now);
  hungry.pet.food = 15;
  hungry.pet.leaves = price;
  assert.equal(act(hungry,'feed',now,item), undefined);
  assert.equal(hungry.pet.food, 15 + gain);
  assert.equal(hungry.pet.leaves, 0);
  assert.equal(hungry.pet.lastFed.detail.includes('−' + price), price > 0);
  if (price) {
    const before = JSON.parse(JSON.stringify(hungry));
    assert.equal(act(hungry,'feed',now,item), 'lowBalance');
    assert.deepEqual(hungry, before);
  }
  hungry.pet.food = 95;
  hungry.pet.leaves = 12;
  act(hungry,'feed',now,item);
  assert.equal(hungry.pet.food, 100);
  assert.equal(act(hungry,'feed',now,item), 'full');
  assert.equal(hungry.pet.leaves, 12 - price);
  assert.equal(restore(JSON.stringify(hungry), now).pet.leaves, 12 - price);
  for (const option of [0,1]) {
    let g = start(now);
    assert.equal(available(g), 8);
    assert.equal(list(g, 'library').match(/class="game-card"/g).length, 8);
    assert.deepEqual(questList(g), daily);
    assert.deepEqual(questList(g, true), []);
    assert.equal(takePhoto(g), false);
    assert.equal(g.pet.leaves, 120);
    act(g, 'feed', now, item);
    // A previous release saved the first choice and the selected decorations.
    g.steps.bird = 'guest';
    if (option) Object.assign(g, { color:'lilac', pot:'shelf' });
    g = restore(JSON.stringify(g), now);
    assert.equal(current(g, 'bird'), 'guest');
    assert.equal(questRound(g, 'bird').score, 1);
    finish(g, 'bird');
    assert.deepEqual(questList(g, true), ['bird']);
    assert.ok(!questList(g).includes('bird'));
    for (const key of story.slice(1)) finish(g, key);
    assert.equal(g.pet.games, 3);
    assert.deepEqual(g.pet.owned, []);
    assert.equal(g.pot, option ? 'shelf' : 'window');
    assert.equal(g.color, option ? 'lilac' : 'azure');
    assert.equal(g.steps.breakfast, item);
    assert.equal(g.pet.leaves, 120 - price + 50);
    assert.equal(available(g), 3);
    const library = list(g, 'library');
    assert.equal(library.match(/class="game-card"/g).length, 8);
    assert.equal(library.match(/Сыграть ещё/g).length, 5);
    assert.equal(library.match(/class="bonus"/g).length, 3);
    for (const key of portraitGames) finishMini(g, key);
    assert.equal(available(g), 0);
    assert.deepEqual(questList(g, true), daily);
    const firstDay = g.day;
    const firstResults = { ...g.steps };
    assert.deepEqual(completedGroups(g), [{ day: firstDay, keys: daily }]);
    const oldSave = { ...g };
    delete oldSave.completions;
    const migrated = restore(JSON.stringify(oldSave), morning);
    assert.deepEqual(completedGroups(migrated), [
      { day: firstDay, keys: portraitGames }, { day: null, keys: story },
    ]);
    assert.deepEqual(questList(migrated), daily);
    assert.equal(milestone(migrated, 'flower'), 'photo');
    const historic = restore(JSON.stringify(migrated), morning);
    assert.deepEqual(completedGroups(historic), completedGroups(migrated));
    assert.match(list(historic, 'completed'), /quest:flower:past/);
    assert.equal(takePhoto(g), true);
    takePhoto(g);
    assert.equal(g.photos.length, 1);
    assert.equal(g.pet.leaves, 200 - price);
    g = restore(JSON.stringify(g), before);
    assert.equal(available(g), 0);
    const missingSteps = restore(JSON.stringify({ ...g, steps: {} }), before);
    assert.equal(available(missingSteps), 0);
    assert.deepEqual(missingSteps.steps, firstResults);
    assert.match(list(g, 'stories'), /8 из 8/);
    assert.equal(tick(g, morning).reset, true);
    assert.equal(available(g), 8);
    assert.deepEqual(questList(g), daily);
    assert.deepEqual(questList(g, true), []);
    assert.equal(takePhoto(g), false);
    assert.match(list(g, 'stories'), /0 из 8.*06:00/);
    assert.equal(list(g, 'library').match(/class="bonus"/g).length, 8);
    assert.match(room(g, { page: 'home' }), /class="plant /);
    assert.match(journal(g), /quest:flower:past/);
    assert.equal(milestone(g, 'scarf'), 'hung');
    assert.match(task(g, 'flower', null, 'photo'), /Играть за 10 листиков/);
    // Previous releases carried the five permanent results into later days.
    const permanent = restore(JSON.stringify({ ...g, steps: { ...firstResults, seek: null, song: null, rest: null } }), morning);
    assert.deepEqual(questList(permanent), daily);
    assert.deepEqual(completedGroups(permanent), [{ day: firstDay, keys: daily }]);
    assert.deepEqual(g.completions[firstDay], firstResults);
    assert.equal(g.pet.leaves, 200 - price);
    assert.equal(g.photos.length, 1);
    assert.equal(current(g, 'seek'), 'sortYarn');
    for (const key of portraitGames) finishMini(g, key);
    assert.equal(takePhoto(g), true);
    for (const key of [...story].reverse()) finish(g, key);
    assert.equal(g.pet.leaves, 280 - price);
    g = restore(JSON.stringify(g), morning);
    assert.equal(available(g), 0);
    assert.equal(g.pet.leaves, 280 - price);
    assert.deepEqual(completedGroups(g), [
      { day: firstDay + 1, keys: daily }, { day: firstDay, keys: daily },
    ]);
    assert.deepEqual(g.completions[firstDay], firstResults);
  }
}
for (const [id, scene] of Object.entries(scenes)) {
  if (!story.includes(scene.quest) || !scene.mini) continue;
  const old = start(now);
  old.steps[scene.quest] = id;
  const loaded = restore(JSON.stringify(old), now);
  assert.equal(current(loaded, scene.quest), id);
  winStory(questRound(loaded, scene.quest));
}
const shopper = start(now);
shopper.pet.joy = 40;
shopper.pet.energy = 30;
const prices = { flower: 30, rug: 50, clock: 20, lamp: 60, wallpaper: 100, woodland: 160 };
const gains = { flower: [3,0], rug: [0,5], clock: [2,0], lamp: [0,6], wallpaper: [10,0], woodland: [0,16] };
const store = room(shopper, { page: 'cottage' });
assert.doesNotMatch(store, /К истории|class="meters"|Сытость/);
assert.equal(store.match(/data-cmd="buy:/g).length, 6);
assert.equal(act(shopper, 'buy', now, 'woodland'), 'lowBalance');
assert.equal(shopper.pet.leaves, 120);
assert.equal(shopper.pet.energy, 30);
assert.deepEqual(shopper.pet.owned, []);
shopper.pet.leaves = Object.values(prices).reduce((sum, price) => sum + price, 0);
for (const [id, price] of Object.entries(prices)) {
  const balance = shopper.pet.leaves;
  const { joy, energy } = shopper.pet;
  const [moodGain, energyGain] = gains[id];
  assert.ok(store.includes(`data-cmd="buy:${id}"`));
  assert.ok(store.includes(moodGain ? 'Настроение +' + moodGain : 'Энергия +' + energyGain));
  assert.equal(act(shopper, 'buy', now, id), undefined);
  assert.equal(act(shopper, 'buy', now, id), 'owned');
  assert.equal(shopper.pet.leaves, balance - price);
  assert.equal(shopper.pet.joy, joy + moodGain);
  assert.equal(shopper.pet.energy, energy + energyGain);
}
const furnished = restore(JSON.stringify(shopper), now);
assert.equal(furnished.pet.leaves, 0);
assert.equal(furnished.pet.joy, 55);
assert.equal(furnished.pet.energy, 57);
assert.deepEqual(furnished.pet.owned, Object.keys(prices));
for (const page of ['home', 'cottage']) {
  const html = room(furnished, { page });
  for (const id of Object.keys(prices)) assert.ok(html.includes('owned-' + id));
}
assert.equal(room(furnished, { page: 'cottage' }).match(/Уже дома/g).length, 6);
assert.equal(act(furnished, 'play', now), undefined);
assert.equal(furnished.pet.joy, 55 + 25 + 15);
furnished.pet.energy = 10;
assert.equal(act(furnished, 'sleep', now), undefined);
const rested = restore(JSON.stringify(furnished), now + 4000);
assert.equal(rested.pet.energy, 10 + 40 + 27);
tick(rested, now + 5000);
assert.equal(rested.pet.energy, 77);
rested.pet.joy = 10;
finishMini(rested, 'song');
assert.equal(rested.pet.joy, 25);
const almostFull = start(now);
almostFull.pet.energy = almostFull.pet.joy = 99;
act(almostFull, 'buy', now, 'clock');
act(almostFull, 'buy', now, 'rug');
assert.equal(almostFull.pet.joy, 100);
assert.equal(almostFull.pet.energy, 100);

const legacy = start(now);
legacy.steps = { seek: 'emptyChair', song: 'duet', rest: 'goodnight' };
legacy.completions[legacy.day - 1] = { seek: 'foundAgain', song: 'choir', rest: 'purr' };
const migrated = restore(JSON.stringify(legacy), now);
assert.equal(current(migrated, 'seek'), 'sortYarn');
assert.equal(current(migrated, 'song'), 'duet');
assert.equal(current(migrated, 'rest'), 'goodnight');
assert.deepEqual(migrated.completions[legacy.day - 1], legacy.completions[legacy.day - 1]);
assert.equal(migrated.pet.leaves, legacy.pet.leaves);
assert.equal(adjacent(5, 6), false);
const g = start(now);
act(g, 'buy', now, 'rug');
finish(g, 'rug');
assert.equal(g.pet.leaves, 80);
assert.deepEqual(g.pet.owned, ['rug']);
assert.equal(g.pet.energy, 100);
g.pet.energy = 60;
assert.equal(act(g, 'sleep', now), undefined);
tick(g, now + 3999);
assert.equal(g.pet.energy, 60);
tick(g, now + 4000);
assert.equal(g.pet.energy, 100);
assert.equal(need({energy:30, food:45, joy:60})[0], 'tired');
assert.equal(need({energy:31, food:45, joy:60})[0], 'hungry');
assert.equal(need({energy:31, food:46, joy:60})[0], 'bored');

function hintedCommands(html) {
  return [...html.matchAll(/<button [^>]*data-cmd="([^"]+)"[^>]*data-hint/g)].map(match => match[1]);
}
const petGame = start(now);
const homeHints = reaction => hintedCommands(room(petGame, { page: 'home', reaction }));
assert.deepEqual(homeHints(), []);
petGame.pet.joy = 60;
assert.deepEqual(homeHints(), ['play']);
petGame.pet.food = 45;
assert.deepEqual(homeHints(), ['pantry']);
petGame.pet.energy = 30;
assert.deepEqual(homeHints(), ['sleep']);
assert.deepEqual(homeHints({ line: 'Ага, попался!', pose: 'play' }), []);
assert.deepEqual(homeHints({ line: 'Хочешь увидеть мой трюк?', pose: 'play', request: 'trick' }), ['trick']);
assert.deepEqual(hintedCommands(room(petGame, { page: 'pantry' })), []);
const pantry = room(petGame, { page: 'pantry' });
assert.doesNotMatch(pantry, /К истории/);
assert.match(pantry, /Яблоко, \+10% сытости, бесплатно/);
assert.match(pantry, /Каша, \+50% сытости, 5 листиков/);
assert.match(pantry, /Печенье, \+25% сытости, 3 листика/);
assert.deepEqual(hintedCommands(room(petGame, { page: 'play' })), ['catch']);
petGame.intro = 'bowl';
assert.deepEqual(hintedCommands(room(petGame, { page: 'first' })), ['pantry']);
assert.deepEqual(hintedCommands(room(petGame, { page: 'pantry', meal: 'apple' })), ['feed:apple']);
act(petGame, 'sleep', now);
assert.deepEqual(homeHints(), []);

const choir = createRound('song');
assert.deepEqual(hintedCommands(roundControls(choir)), ['listen']);
replaySong(choir);
while (nextBeat(choir)) {
  assert.deepEqual(hintedCommands(roundControls(choir)), []);
  advanceRound(choir);
}
assert.deepEqual(hintedCommands(roundControls(choir)), []);
playTile(choir, (choir.sequence[0] + 1) % 4);
assert.deepEqual(hintedCommands(roundControls(choir)), ['listen']);
console.log('OK: истории, мини-игры, сон, награды, снимки, сохранение и смена дня в 06:00');
