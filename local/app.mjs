import { paletteAt } from '../day.mjs?v=pages1';
import { TRICK_GAMES } from '../pet.mjs?v=cottage3';
import { act, questRound, completeRound, cottageItems, current, done, milestone, pantryMeals, takePhoto, tick } from './game.mjs?v=daily8';
import { advanceRound, MATCH_SIZE, nextBeat, playTile, progress, replaySong, roundWon, songLight } from './minigames.mjs?v=daily8';
import { scenes } from './stories.mjs?v=daily8';
import { petReaction } from './art.mjs?v=daily8';
import { setupAudio } from './audio.mjs?v=daily8';
import { album, journal, list, miniGame, rewardBubble, room, roundControls, roundMessage, spokenNote, task } from './views.mjs?v=daily8';

const root = document.querySelector('#game');

function resize() {
  const scale = Math.min(innerWidth / 390, innerHeight / 844);
  root.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
}
resize();
window.addEventListener('resize', resize);

export function mountGame(g, { first, persist, logout }) {
  const sound = setupAudio(root);
  const save = () => persist(g);
  const ui = { page: first ? 'first' : 'home', paused: !first, quest: null, questDay: null };
  const rounds = new Map();
  let roundDay = g.day;
  let timer;
  let previous = performance.now();

  function draw() {
    renderPage();
    sound.render(activeRound()?.kind ?? root.className);
  }

  function renderPage() {
    clearTimeout(timer);
    root.dataset.palette = paletteAt(Date.now());
    const sleeping = g.pet.sleepUntil;
    const page = sleeping ? 'sleep' : ui.page;
    root.className = page;
    if (['stories', 'library', 'completed'].includes(page)) root.innerHTML = list(g, page);
    else if (page === 'journal') {
      root.innerHTML = journal(g);
      if (logout) {
        const exit = document.createElement('button');
        exit.className = 'light';
        exit.textContent = 'Выйти из аккаунта';
        exit.onclick = logout;
        root.querySelector('.entries').append(exit);
      }
    }
    else if (page === 'portrait') root.innerHTML = album(g,true);
    else if (page === 'quest') {
      const archivedId = ui.questDay === 'past' ? milestone(g, ui.quest) : g.completions[ui.questDay]?.[ui.quest];
      if (ui.questDay !== null && !archivedId) return go('completed');
      const id = archivedId ?? current(g, ui.quest);
      if (ui.replay || scenes[id].mini) {
        if (roundDay !== g.day) {
          rounds.clear();
          roundDay = g.day;
        }
        if (!ui.replay && !rounds.has(ui.quest)) rounds.set(ui.quest, questRound(g, ui.quest));
        const round = ui.replay || rounds.get(ui.quest);
        root.className = 'minigame';
        root.innerHTML = miniGame(g, ui.quest, round, ui.back);
        scheduleRound(round);
        return;
      }
      if (id === 'photo') root.className = 'portrait';
      root.innerHTML = task(g, ui.quest, ui.error, archivedId, ui.back);
    } else {
      root.innerHTML = room(g,ui);
      if (ui.reaction?.leaving) {
        root.querySelectorAll('button[data-cmd]').forEach(button => { button.disabled = true; });
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        timer = setTimeout(() => {
          go('home');
          if (!reduced) root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
        }, reduced ? 1700 : 3120);
      } else if (ui.reaction) timer = setTimeout(() => {
        ui.reaction = null;
        draw();
      }, 2400);
      if (sleeping) countdown();
    }
  }

  function showQuestChange(before) {
    save();
    draw();
    const earned = g.pet.leaves - before;
    if (earned <= 0 || !done(g, ui.quest)) return;
    root.querySelector('h1')?.focus();
    root.insertAdjacentHTML('beforeend', rewardBubble(earned));
    const bubble = root.querySelector('.reward-bubble');
    setTimeout(() => bubble.remove(), 2300);
  }

  function activeRound() {
    if (root.className === 'minigame') return ui.replay || rounds.get(ui.quest);
  }

  function scheduleRound(round) {
    clearTimeout(timer);
    const delay = nextBeat(round);
    if (delay && !document.hidden) timer = setTimeout(() => {
      if (update() || activeRound() !== round) return;
      advanceRound(round);
      drawRound(round);
      if (round.kind === 'match') sound.row();
      if (round.kind === 'pairs') sound.closeCards();
      if (round.kind === 'song') {
        const note = songLight(round);
        if (note !== null) sound.note(note, true);
      }
    }, delay);
  }

  function reactToMove(mood) {
    sound.react(mood, ui.quest === 'song');
    const pet = root.querySelector('.cat');
    pet.querySelector('.pet-reaction')?.remove();
    pet.insertAdjacentHTML('beforeend', petReaction(mood));
    const reaction = pet.lastElementChild;
    // A later move may replace this reaction before it finishes.
    setTimeout(() => reaction.remove(), 950);
  }

  function drawRound(round, reaction = null) {
    const before = g.pet.leaves;
    if (ui.replay ? roundWon(round) : completeRound(g, ui.quest, roundDay, round)) {
      if (!ui.replay) rounds.delete(ui.quest);
      ui.replay = null;
      showQuestChange(before);
      reactToMove('happy');
      return;
    }
    if (reaction) reactToMove(reaction);
    const controls = document.getElementById('round-controls');
    const command = controls.contains(document.activeElement) && document.activeElement.dataset.cmd;
    controls.innerHTML = roundControls(round, ui.back);
    if (command) controls.querySelector(`[data-cmd="${command}"]`)?.focus();
    const meter = document.getElementById('task-goal');
    const [value, goal] = progress(round);
    if (meter.value !== value) {
      meter.value = value;
      meter.nextElementSibling.textContent = `${value} из ${goal}`;
    }
    const status = root.querySelector('.speech');
    const message = roundMessage(round);
    if (status.textContent !== message) status.textContent = message;
    if (round.kind === 'song') root.querySelector('.spoken-note').textContent = spokenNote(round);
    scheduleRound(round);
  }

  function go(page, reaction = null, replay = null) {
    Object.assign(ui, {page, reaction, meal: null, error: null, replay});
    save();
    draw();
  }
  function home(line, pose, request) {
    go(!ui.paused && g.intro ? 'first' : 'home', line ? {line, pose, request} : null);
  }
  function resume(step) {
    ui.paused = false;
    g.intro = step;
    go('first');
  }
  function countdown() {
    const el = document.getElementById('seconds');
    if (el) el.textContent = Math.max(0, Math.ceil((g.pet.sleepUntil - Date.now()) / 1000));
  }
  function update() {
    const clock = performance.now();
    const elapsed = document.hidden || !['home', 'pantry', 'play','cottage'].includes(ui.page) ? 0 : clock - previous;
    previous = clock;
    if (ui.reaction?.leaving) return true;
    const now = Date.now();
    const before = g.pet;
    const {reset, woke} = tick(g, now, elapsed);
    root.dataset.palette = paletteAt(now);
    if (woke) {
      if (g.intro === 'wake') resume('wake');
      else home('Я выспался. Потянусь ещё чуть-чуть!', 'wake');
      return true;
    }
    if (reset && ui.page === 'quest' && ui.questDay === null) {
      go('stories');
      return true;
    }
    if (g.pet.sleepUntil) countdown();
    if (reset || g.pet.awakeMs < before.awakeMs) {
      save();
      if (ui.page !== 'first') draw();
    }
    return false;
  }
  function sleep(now) {
    if (!ui.paused && g.intro === 'nap' && g.pet.energy === 100) return resume('wake');
    if (act(g, 'sleep', now)) return home('Я уже выспался! Давай поиграем?', 'idle', 'play');
    go('home');
  }

  root.addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('name');
    if (!input.value.trim()) return input.focus();
    g.pet.name = input.value.trim();
    resume('meet');
  });

  root.addEventListener('click', event => {
    const control = event.target.closest('button[data-cmd]');
    if (!control || update()) return;
    const [cmd, value, day] = control.dataset.cmd.split(':');
    const now = Date.now();
    if (g.pet.sleepUntil && cmd !== 'wake') return;
    switch (cmd) {
      case 'home': return home();
      case 'resume': return resume(g.intro);
      case 'pause': ui.paused = true; return home();
      case 'bowl': case 'yarn': case 'nap': case 'book': return resume(cmd);
      case 'finish':
        g.met = true;
        g.intro = null;
        const url = new URL(location.href);
        url.searchParams.delete('first');
        history.replaceState(history.state, '', url);
        return home();
      case 'journal': case 'pantry': case 'cottage': case 'completed': case 'library': case 'stories': case 'portrait': return go(cmd);
      case 'quest': {
        if (ui.page !== 'quest') ui.back = ui.page;
        ui.quest = value;
        ui.questDay = day ?? null;
        const round = rounds.get(value);
        if (round?.kind === 'song' && round.flash !== null) round.flash = -1;
        const replay = ui.back === 'library' && done(g, value) ? questRound(g, value, true) : null;
        go('quest', null, replay);
        root.querySelector('h1')?.focus();
        return;
      }
      case 'mini': {
        const round = activeRound();
        if (!round) return;
        const index = Number(value);
        if (playTile(round, index)) {
          drawRound(round, round.reaction);
          if (round.kind === 'match' && round.preview) sound.swap();
          if (round.kind === 'pairs') sound.flip(round.reaction === 'happy');
          if (round.kind === 'breakfast' && round.reaction === 'happy') sound.eat(round.target, false);
          if (['flower', 'scarf', 'rug'].includes(round.kind)) sound.swap();
        }
        if (round.kind === 'song' && round.flash === null) sound.note(index);
        return;
      }
      case 'listen': {
        const round = activeRound();
        if (round && replaySong(round)) drawRound(round);
        return;
      }
      case 'replay':
        ui.error = null;
        ui.replay = questRound(g, ui.quest, true);
        draw();
        return;
      case 'thread':
        g.color = g.color === 'azure' ? 'lilac' : 'azure';
        return go('quest');
      case 'pot':
        g.pot = g.pot === 'window' ? 'shelf' : 'window';
        return go('quest');
      case 'get-rug':
        if (act(g, 'buy', now, 'rug')) ui.error = 'Не хватает листиков. Загляни в задания на сегодня!';
        else ui.error = 'Спасибо! Теперь коврик у нас дома.';
        save();
        return draw();
      case 'photo':
        if (takePhoto(g)) go('portrait');
        return;
      case 'meal': case 'feed': {
        const firstMeal = !ui.paused && g.intro === 'bowl';
        if (g.pet.food < 100 && pantryMeals[value].price > g.pet.leaves) {
          return go('pantry', { line:'Не хватает листиков. А можно мне яблоко?', request:'apple' });
        }
        if (firstMeal && cmd === 'meal') {
          ui.meal = value;
          ui.reaction = null;
          return draw();
        }
        const reason = act(g, 'feed', now, value);
        if (reason && reason !== 'full') return;
        if (firstMeal) {
          g.favorite = value;
          g.intro = 'fed';
        }
        const full = g.pet.food === 100;
        if (full) {
          ui.paused = true;
          go('pantry', {
            leaving: true, pose: reason === 'full' ? 'anticipate' : value,
            line: reason === 'full' ? 'Спасибо, я уже сыт!' : 'Спасибо, теперь я сыт!',
          });
        } else if (firstMeal) resume('fed');
        else go('pantry', { pose:value, line: {apple:'Хрум, яблоко!',porridge:'М-м-м… Тёплая каша!',cookie:'Хрусь! Ни одной крошки!'}[value] });
        if (!reason) sound.eat(value, full);
        return;
      }
      case 'buy': {
        const reason = act(g,'buy',now,value);
        if (reason) return go('cottage',{line: reason === 'owned' ? 'Это уже есть у меня дома!' : 'Не хватает листиков. Выполним задание?'});
        const pose = value === 'rug' || value === 'flower' ? value : 'anticipate';
        return go('cottage', {pose, line: cottageItems[value].line, purchased: value});
      }
      case 'trick':
        if (milestone(g,'scarf')) g.pet.games = TRICK_GAMES;
        if (act(g,'trick',now)) return go('play');
        return home('Смотри, как ловко я накинул шарф!', 'trick');
      case 'play':
        if (g.pet.energy < 15) return home('Глазки слипаются… Уложишь меня спать?', 'tired');
        return go('play');
      case 'roll': case 'catch':
        if (act(g,'play',now)) return home('Глазки слипаются… Уложишь меня спать?', 'tired');
        if (cmd === 'roll' || (g.intro === 'yarn' && !ui.paused)) return resume('loop');
        if (g.pet.games === TRICK_GAMES) return home('Получилось! Хочешь увидеть мой трюк?', 'play', 'trick');
        return home('Ага, попался! До трюка с шарфом — ' + g.pet.games + ' из 3.', 'play');
      case 'sleep': return sleep(now);
      case 'wake':
        g.pet.sleepUntil = now;
        return update();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !g.pet.sleepUntil) {
      if (activeRound()) return go(ui.back);
      if (ui.page === 'first') ui.paused = true;
      return home();
    }
    const round = activeRound();
    const tile = event.target.closest('button[data-cmd^="mini:"]');
    if (!round || !tile) return;
    const index = Number(tile.dataset.cmd.split(':')[1]);
    const columns = { match:MATCH_SIZE, pairs:4, song:2, bird:3, scarf:3, flower:4, rug:5, breakfast:1 }[round.kind];
    const offsets = {
      ArrowUp: -columns, ArrowDown: columns,
      ArrowLeft: index % columns ? -1 : 0, ArrowRight: index % columns < columns - 1 ? 1 : 0,
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    root.querySelector(`[data-cmd="mini:${index + offsets[event.key]}"]`)?.focus();
  });
  document.addEventListener('visibilitychange', () => {
    previous = performance.now();
    const round = activeRound();
    if (document.hidden) {
      if (round) clearTimeout(timer);
      save();
    } else if (!update() && round && round === activeRound()) {
      if (round.kind === 'song' && round.flash !== null) round.flash = -1;
      drawRound(round);
    }
  });
  window.addEventListener('pagehide', save);
  setInterval(update, 250);
  draw();

  return function replace(restored) {
    g = restored;
    if (ui.replay && !done(g, ui.quest) && ui.questDay === null) ui.replay = null;
    previous = performance.now();
    ui.reaction = null;
    if (ui.page === 'first' && g.met) ui.page = 'home';
    if (ui.page !== 'first' || g.intro || g.met) draw();
  };
}
