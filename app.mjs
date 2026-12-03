import { auth, login, accountRequests, issueLinkCode } from './account-auth.mjs';
import { telegramCloud, telegramLaunch, signedAccountRequest } from './telegram-cloud.mjs';
import { startCloudSync } from './cloud.mjs';
import { ACTIONS, DECOR, LEAF_PACK, MEALS, SAVE_KEY, SLEEP_MS, TRICK_GAMES, advance, blocked, care, createPet, mood, readPet } from './pet.mjs';
import { recordDayAction, refreshDay, storyFor } from './day.mjs';

const find = selector => document.querySelector(selector);
const gamePages = ['home', 'pantry', 'cottage'];
const pages = Object.fromEntries(['welcome', ...gamePages, 'journal'].map(id => [id, find('#' + id)]));
const scenes = Object.fromEntries(gamePages.map(id => [id, pages[id].querySelector('[data-scene]')]));
const nameInput = find('#pet-name');
const sleepClock = find('#sleep-clock');
const buttons = [...pages.home.querySelectorAll('[data-action]')];
const feedButton = find('[data-action="feed"]');
const mealPicker = find('#meal-picker');
const offerMeal = find('#offer-meal');
const decorPicker = find('#decor-picker');
const buyDecor = find('#buy-decor');
const previewDecor = find('#preview-decor');
const claimLeaves = find('#claim-leaves');
const nav = find('#game-nav');
const tabs = [...nav.querySelectorAll('[data-page]')];
const balances = [...document.querySelectorAll('[data-balance]')];
const metrics = [...pages.home.querySelectorAll('[data-metric]')];
const eventList = find('#events');
const formatTime = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
const formatDate = new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' });
const sheets = ['01-moods', '02-food', '03-play-sleep', '04-home-trick'];
const poses = {
  idle: [0, 0, 4.8], hungry: [0, 1, 1.6], bored: [0, 2, 2.4], tired: [0, 3, 2],
  anticipate: [1, 0, .8], apple: [1, 1, 1.2], porridge: [1, 2, 1.6], cookie: [1, 3, 1.2],
  full: [2, 0, 1.2], play: [2, 1, .8],
  fall: [2, 2, 1.6], sleep: [2, 3, 3.2], wake: [3, 0, 1.6],
  flower: [3, 1, 1.6], rug: [3, 2, 1.6], trick: [3, 3, 2],
  woodland: [0, 0, 1.6],
  lamp: [0, 0, 1.6], wallpaper: [0, 0, 1.6],
};
const mealScenes = {
  apple: { icon: 'apple', offer: 'Угостить яблоком', caption: '«Хрум, яблоко!»' },
  porridge: { icon: 'feed', offer: 'Угостить кашей', caption: '«Тёплая каша — самое то!»' },
  cookie: { icon: 'cookie', offer: 'Угостить печеньем', caption: '«Ни одной крошки не пропадёт!»' },
};
const decorScenes = {
  flower: { icon: 'flower', offer: 'Поставить цветок', caption: '«Как приятно пахнет!»' },
  rug: { icon: 'rug', offer: 'Постелить коврик', caption: '«Какой мягкий коврик!»' },
  woodland: { icon: 'woodland-card.png', offer: 'Установить коллекцию', caption: '«Как уютно у окна!»' },
  lamp: { icon: 'lamp-card.png', offer: 'Поставить лампу', caption: '«Какой тёплый свет!»' },
  wallpaper: { icon: 'wallpaper-card.png', offer: 'Поклеить обои', caption: '«Как будто я в лесу!»' },
};

const moods = {
  idle: ['«Как же хорошо дома!»', 'Питомец мурчит. Поиграем с клубком?'],
  hungry: ['Голоден', 'Питомец проголодался. Можно его покормить.'],
  bored: ['Скучает', 'Питомец ждёт компанию. Поиграй с ним.'],
  tired: ['Устал', 'Питомцу пора отдохнуть.'],
  sleep: ['Спит', 'Уход приостановлен. Можно заглянуть в дневник.'],
};

const refusals = {
  sleeping: { message: 'Питомец спит. Действия снова станут доступны после пробуждения.' },
  full: { animation: 'full', caption: '«Спасибо, я уже сыт!»', message: 'Сытость уже на максимуме.' },
  lowEnergy: { animation: 'tired', caption: '«Пора немного поспать»', message: 'Для игры нужно хотя бы 15% энергии. Уложи питомца спать.' },
  rested: { animation: 'idle', caption: '«Я уже выспался!»', message: 'Энергия на максимуме. Можно поиграть.' },
  lockedTrick: { caption: 'Трюк пока закрыт', message: 'Поиграй с питомцем три раза — он научится вязать шарф.' },
  owned: { caption: 'Этот предмет уже дома', message: 'Листочки повторно не списываются.' },
  lowBalance: { caption: 'Пока не хватает листочков', message: 'Проверь баланс в домике.' },
};

let pet;
let telegram;
let accountId;
const transferKey = 'pixel-pet:pending-telegram-import';
let page;
let reaction;
let lastEvents;
let previewed;
let showing = !document.hidden;
let previousTick = performance.now();

function getSaved() {
  if (accountId || telegramLaunch) return pet;
  try {
    return readPet(localStorage.getItem(SAVE_KEY));
  } catch {
    find('#storage-warning').hidden = false;
    return null;
  }
}

function save(meaningful = true) {
  if (accountId || telegramLaunch) {
    if (meaningful) telegram.save(pet);
    return;
  }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(pet));
  } catch {
    find('#storage-warning').hidden = false;
  }
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function animate(scene, key) {
  if (scene.dataset.animation === key) return;
  const [sheet, row, duration] = poses[key];
  const sprite = scene.querySelector('.sprite');
  scene.dataset.animation = key;
  sprite.style.setProperty('--sheet', `url("assets/pixel/storyboards/${sheets[sheet]}.png")`);
  sprite.style.setProperty('--row', `${row * 100 / 3}%`);
  sprite.style.setProperty('--loop', `${duration}s`);
  // Restart from the first drawing when changing animation families.
  sprite.getAnimations().forEach(animation => { animation.currentTime = 0; });
}

function renderJournal() {
  if (lastEvents === pet.events) return;
  lastEvents = pet.events;
  setText(find('#journal-name'), `${pet.name} · последние события`);
  find('#journal-empty').hidden = pet.events.length > 0;
  const rows = pet.events.map(entry => {
    const row = find('#event-row').content.firstElementChild.cloneNode(true);
    const date = new Date(entry.at);
    const time = row.querySelector('time');
    time.dateTime = date.toISOString();
    time.title = formatDate.format(date);
    time.textContent = formatTime.format(date);
    row.querySelector('strong').textContent = ACTIONS[entry.action].event;
    row.querySelector('p').textContent = entry.detail;
    return row;
  });
  eventList.replaceChildren(...rows);
}

function activeReaction(now) {
  return reaction?.page === page && reaction.until > now ? reaction : null;
}

function setDisabled(control, message) {
  control.setAttribute('aria-disabled', String(Boolean(message)));
  if (message) control.title = message;
  else control.removeAttribute('title');
}

function renderDecor(scene, preview) {
  for (const layer of scene.querySelectorAll('[data-decor]')) {
    layer.hidden = !pet.owned.includes(layer.dataset.decor) && preview !== layer.dataset.decor;
  }
  const lit = pet.owned.includes('woodland') && pet.daily?.step === 3 && storyFor(pet.daily).key === 'window';
  scene.classList.toggle('window-finale', lit);
}

function renderPantry(temporary, sleeping, remaining) {
  const item = mealPicker.elements.selectedItem.value;
  const reason = blocked(pet, 'feed');
  const busy = temporary?.action === 'feed';
  animate(scenes.pantry, sleeping ? 'sleep' : temporary?.animation || 'anticipate');
  setText(find('#pantry-caption'), sleeping ? `Спит · ${remaining} с`
    : temporary?.caption || (reason === 'full' ? 'Питомец уже сыт' : 'Выбери угощение'));
  setText(find('#pantry-feedback'), temporary?.message || (sleeping ? refusals.sleeping.message : ''));
  setText(offerMeal, busy ? 'Ням-ням…' : mealScenes[item].offer);
  setDisabled(offerMeal, busy ? 'Питомец ест.' : reason && refusals[reason].message);
  setText(find('#pantry-food'), `${pet.food}%`);
  setText(find('#last-meal'), pet.lastFed
    ? `${formatDate.format(new Date(pet.lastFed.at))} · ${pet.lastFed.detail}`
    : 'Пока не кормили');
}

function renderCottage(temporary, sleeping, remaining) {
  const item = decorPicker.elements.selectedItem.value;
  const reason = blocked(pet, 'buy', item);
  const busy = temporary?.action === 'buy';
  renderDecor(scenes.cottage, previewed);
  animate(scenes.cottage, sleeping ? 'sleep' : temporary?.animation || mood(pet));
  setText(find('#cottage-caption'), sleeping ? `Спит · ${remaining} с`
    : temporary?.caption || 'Маленькие вещи для большого уюта');
  const reasonMessage = reason === 'lowBalance' ? `До покупки не хватает ${DECOR[item].price - pet.leaves} листочков.`
    : reason && reason !== 'owned' ? refusals[reason].message : '';
  const currentMessage = temporary?.caption === refusals.lowBalance.caption ? reasonMessage : temporary?.message;
  const previewMessage = previewed ? `Примерка · ${DECOR[previewed].name}` : '';
  setText(find('#cottage-feedback'), currentMessage || previewMessage || reasonMessage);
  find('#collection-note').hidden = item !== 'woodland';
  for (const card of decorPicker.querySelectorAll('.item-card')) {
    const id = card.querySelector('input').value;
    setText(card.querySelector('small'), pet.owned.includes(id) ? 'Установлено' : `${DECOR[id].price} листочков`);
  }
  setText(buyDecor, busy ? 'Питомец осматривает покупку…'
    : pet.owned.includes(item) ? 'Уже в домике' : decorScenes[item].offer);
  setDisabled(buyDecor, busy ? 'Питомец осматривает покупку.' : reason && refusals[reason].message);
  previewDecor.hidden = false;
  previewDecor.disabled = sleeping;
  setText(previewDecor, previewed === item ? 'Убрать примерку' : pet.owned.includes(item) ? 'Осмотреть декор' : 'Примерить декор');
  setText(find('#decor-count'), `${pet.owned.length} из ${Object.keys(DECOR).length}`);
  setText(find('#owned-decor'), pet.owned.map(id => DECOR[id].name).join(', ') || 'Пока без декора');
  claimLeaves.disabled = pet.demoPackClaimed;
  setText(claimLeaves, pet.demoPackClaimed ? 'Демонабор получен' : 'Получить демонабор');
}

function renderDay() {
  const { daily } = pet;
  if (!daily) return;
  const story = storyFor(daily);
  const next = story.tasks[daily.step];
  const earned = (daily.careReward ? 10 : 0) + (daily.trickReward ? 5 : 0);
  setText(find('#day-title'), story.title);
  setText(find('#day-progress'), `${daily.step} из 3`);
  setText(find('#day-task'), next || 'История завершена. Завтра начнётся новая.');
  setText(find('#day-rewards'), `За сегодня получено ${earned} из 15 листочков`);
}

function renderHome(temporary, sleeping, remainingMs) {
  setText(find('#home-title'), pet.name === 'Пиксель' ? 'Мой Пиксель' : pet.name);
  for (const meter of metrics) {
    const value = pet[meter.dataset.metric];
    const track = meter.querySelector('.track');
    track.setAttribute('aria-valuenow', value);
    track.style.setProperty('--value', `${value}%`);
    setText(meter.querySelector('.meter-value'), `${value}%`);
  }

  const currentMood = mood(pet);
  const [caption, feedback] = moods[currentMood];
  const pose = sleeping
    ? (SLEEP_MS - remainingMs < 1600 ? 'fall' : 'sleep')
    : temporary?.animation || currentMood;
  renderDecor(scenes.home);
  animate(scenes.home, pose);
  setText(find('#mood'), sleeping ? caption : temporary?.caption || caption);
  renderDay();
  setText(find('#feedback'), temporary?.message || (sleeping ? feedback : ''));
  sleepClock.hidden = !sleeping;
  setText(sleepClock, sleeping ? `Проснётся через ${Math.ceil(remainingMs / 1000)} с` : '');
  setText(find('#trick-progress'), pet.games === TRICK_GAMES ? 'Трюк открыт' : 'Игры до трюка');
  setText(find('#game-count'), `${pet.games} / ${TRICK_GAMES}`);
  for (const button of buttons) {
    const reason = blocked(pet, button.dataset.action);
    const busy = temporary?.action === button.dataset.action && button.dataset.action !== 'play';
    setDisabled(button, busy ? 'Подожди окончания анимации.' : reason && refusals[reason].message);
  }
}

function render(now = Date.now()) {
  if (!pet || !page || page === 'welcome') return;
  if (page === 'journal') {
    renderJournal();
    return;
  }
  for (const balance of balances) {
    setText(balance, String(pet.leaves));
    balance.parentElement.setAttribute('aria-label', `Листочки: ${pet.leaves}`);
  }
  const temporary = activeReaction(now);
  const sleeping = pet.sleepUntil !== null;
  const remainingMs = sleeping ? Math.max(0, pet.sleepUntil - now) : 0;
  if (page === 'home') renderHome(temporary, sleeping, remainingMs);
  else if (page === 'pantry') renderPantry(temporary, sleeping, Math.ceil(remainingMs / 1000));
  else renderCottage(temporary, sleeping, Math.ceil(remainingMs / 1000));
}

function navigate(next, focus = true) {
  previewed = null;
  page = next;
  for (const [id, section] of Object.entries(pages)) section.hidden = id !== next;
  nav.hidden = next === 'welcome';
  for (const tab of tabs) {
    if (tab.dataset.page === next) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  render();
  if (focus) pages[next].querySelector('h1[tabindex]')?.focus({ preventScroll: true });
}

function tick(now = Date.now()) {
  const clock = performance.now();
  const elapsed = showing ? clock - previousTick : 0;
  previousTick = clock;
  if (!pet) return;
  const result = advance(pet, now, elapsed);
  const progress = result.woke
    ? recordDayAction(result.pet, 'sleep', result.pet.events[0].at, TRICK_GAMES)
    : { pet: result.pet, earned: 0 };
  const next = refreshDay(progress.pet, now, TRICK_GAMES);
  if (next !== pet) {
    const changed = next.food !== pet.food || next.energy !== pet.energy || next.joy !== pet.joy || next.daily !== pet.daily || result.woke;
    pet = next;
    save(changed);
  }
  if (result.woke && now - pet.events[0].at < 1600) {
    reaction = { page: 'home', animation: 'wake', caption: '«А теперь потянемся!»',
      message: rewardMessage(pet.events[0].detail, progress.earned), until: pet.events[0].at + 1600 };
  }
  render(now);
}

function rewardMessage(message, earned) {
  return earned ? `${message} · +${earned} листочков` : message;
}

function act(action, item) {
  const now = Date.now();
  tick(now);
  if (activeReaction(now)?.action === action && action !== 'play') return;
  const result = care(pet, action, now, item);
  if (result.reason) {
    reaction = { page, ...refusals[result.reason], until: now + 2400 };
  } else {
    const progress = action === 'sleep'
      ? { pet: result.pet, earned: 0, completed: false }
      : recordDayAction(result.pet, action, now, TRICK_GAMES);
    pet = progress.pet;
    save();
    if (action === 'sleep') {
      reaction = null;
    } else {
      const animation = item || action;
      const litFinale = action === 'trick' && progress.completed && storyFor(pet.daily).key === 'window' && pet.owned.includes('woodland');
      if (action === 'buy') previewed = null;
      const caption = mealScenes[item]?.caption || decorScenes[item]?.caption ||
        (action === 'trick' ? litFinale ? '«Зажжём огоньки!»' : '«Этот шарф — для тебя!»'
          : pet.games === TRICK_GAMES ? '«Кажется, у меня кое-что получилось…»' : '«Сейчас поймаю!»');
      reaction = {
        page,
        action,
        animation,
        caption,
        message: rewardMessage(pet.events[0].detail, progress.earned),
        until: now + poses[animation][2] * 1000,
      };
    }
  }
  render(now);
}

find('#adopt').addEventListener('submit', event => {
  event.preventDefault();
  const next = createPet(nameInput.value);
  const error = find('#name-error');
  if (!next) {
    error.hidden = false;
    setText(error, 'Введи имя питомца.');
    nameInput.setAttribute('aria-invalid', 'true');
    nameInput.focus();
    return;
  }
  pet = refreshDay(next, Date.now(), TRICK_GAMES);
  previousTick = performance.now();
  save();
  navigate('home');
});

nameInput.addEventListener('input', () => {
  if (!nameInput.value.trim()) return;
  find('#name-error').hidden = true;
  nameInput.removeAttribute('aria-invalid');
});
function addOptions(container, items, illustrations, describe) {
  for (const [index, [id, item]] of Object.entries(items).entries()) {
    const option = find('#item-option').content.firstElementChild.cloneNode(true);
    const input = option.querySelector('input');
    input.value = id;
    input.defaultChecked = index === 0;
    const icon = illustrations[id].icon;
    option.querySelector('img').src = `assets/pixel/ui/${icon.includes('.') ? icon : icon + '.svg'}`;
    option.querySelector('strong').textContent = item.name;
    option.querySelector('small').textContent = describe(item);
    container.append(option);
  }
}

addOptions(find('#meal-options'), MEALS, mealScenes, item => `Сытость +${item.satiety}`);
addOptions(find('#decor-options'), DECOR, decorScenes, item => `${item.price} листочков`);
for (const scene of [scenes.home, scenes.cottage]) {
  for (const [id, item] of Object.entries(DECOR)) {
    const layer = document.createElement('img');
    const icon = decorScenes[id].icon;
    const art = id === 'woodland' || id === 'wallpaper'
      ? `${id}-${scene === scenes.home ? 'home' : 'cottage'}.png`
      : icon.includes('.') ? icon : icon + '.svg';
    layer.src = `assets/pixel/ui/${art}`;
    layer.alt = item.name;
    layer.dataset.decor = id;
    layer.hidden = true;
    scene.prepend(layer);
  }
}

setText(find('#leaf-pack-title'), `Набор · ${LEAF_PACK} листочков`);
claimLeaves.addEventListener('click', () => {
  const now = Date.now();
  tick(now);
  // Read the latest claim in case it was made in another open tab.
  pet = getSaved() || pet;
  const result = care(pet, 'topUp', now);
  if (!result.reason) {
    pet = result.pet;
    save();
    setText(find('#pack-status'), `Начислено ${LEAF_PACK} листочков.`);
  }
  if (!activeReaction(now)?.action) reaction = null;
  render(now);
});

previewDecor.addEventListener('click', () => {
  const now = Date.now();
  tick(now);
  if (pet.sleepUntil !== null) return;
  const item = decorPicker.elements.selectedItem.value;
  if (previewed === item) {
    previewed = null;
    reaction = null;
  } else {
    if (!pet.owned.includes(item)) previewed = item;
    const progress = recordDayAction(pet, 'decor', now, TRICK_GAMES);
    pet = progress.pet;
    save();
    reaction = { page, animation: item, caption: decorScenes[item].caption, until: now + 1600 };
  }
  render(now);
});

for (const [form, action] of [[mealPicker, 'feed'], [decorPicker, 'buy']]) {
  form.addEventListener('change', () => {
    if (form === decorPicker) previewed = null;
    if (!activeReaction(Date.now())?.action) reaction = null;
    render();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const item = form.elements.selectedItem.value;
    if (item) act(action, item);
  });
}

feedButton.addEventListener('click', () => {
  const now = Date.now();
  tick(now);
  const reason = blocked(pet, 'feed');
  if (!reason) navigate('pantry');
  else {
    reaction = { page, ...refusals[reason], until: now + 2400 };
    render(now);
  }
});
buttons.filter(button => button !== feedButton).forEach(button => {
  button.addEventListener('click', () => act(button.dataset.action));
});
find('#open-journal').addEventListener('click', () => navigate('journal'));
find('#back-home').addEventListener('click', () => navigate('home'));
tabs.forEach(tab => tab.addEventListener('click', () => navigate(tab.dataset.page)));

document.addEventListener('visibilitychange', () => {
  tick();
  showing = !document.hidden;
});
window.addEventListener('pagehide', () => {
  tick();
  showing = false;
});
window.addEventListener('pageshow', () => {
  tick();
  showing = !document.hidden;
});
window.addEventListener('storage', event => {
  if (!page || accountId || telegramLaunch || event.key !== SAVE_KEY || event.storageArea !== localStorage) return;
  const incoming = getSaved();
  if (!incoming) return;
  const first = !pet;
  pet = incoming;
  previousTick = performance.now();
  if (first) navigate('home', false);
  else render();
});

function restorePet(restored) {
  const opening = !pet;
  pet = restored;
  previousTick = performance.now();
  reaction = null;
  if (opening) navigate('home', false);
  else render();
}

function cloudNotice(message) {
  const status = find('#cloud-notice');
  status.textContent = message;
  status.hidden = !message;
}

async function startTelegram(nativeRequest) {
  cloudNotice('Открываем питомца из Telegram…');
  telegram = telegramCloud(restorePet, cloudNotice, accountId ? accountRequests(accountId) : nativeRequest);
  try {
    const existing = await telegram.pull();
    cloudNotice('');
    if (!existing) {
      navigate('welcome', false);
      find('#save-hint').textContent = 'Прогресс сохранится в твоём аккаунте Telegram.';
      let guest;
      try { guest = readPet(localStorage.getItem(SAVE_KEY)); } catch {}
      if (accountId) {
        try {
          const transfer = JSON.parse(sessionStorage.getItem(transferKey));
          if (transfer?.expires > Date.now()) guest = readPet(JSON.stringify(transfer.pet)) || guest;
        } catch {}
      }
      if (nativeRequest === signedAccountRequest) {
        const previous = await telegramCloud(() => {}, () => {}).pull().catch(() => null);
        if (previous) guest = previous;
      }
      if (guest) {
        const importButton = find('#import-guest');
        importButton.hidden = false;
        importButton.textContent = 'Продолжить с питомцем «' + guest.name + '»';
        importButton.onclick = () => { restorePet(guest); telegram.save(guest); };
      }
    }
    if (accountId) { try { sessionStorage.removeItem(transferKey); } catch {} }
    const refresh = () => { if (!document.hidden) void telegram.sync(); };
    setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
  } catch (error) {
    if (error.message === '428' && nativeRequest) {
      cloudNotice('');
      find('#link-form').hidden = false;
      return;
    }
    cloudNotice(error.message === '401' ? 'Не удалось подтвердить вход. Открой игру заново из меню бота.' :
      'Не удалось загрузить питомца из Supabase. Проверь подключение и повтори вход.');
    const retry = find('#retry-cloud');
    retry.hidden = false;
    retry.onclick = () => { retry.hidden = true; void startTelegram(nativeRequest); };
  }
}

function openPreviousMode() {
  find('#login-page').hidden = true;
  if (telegramLaunch) return void startTelegram();
  pet = getSaved();
  if (pet) tick();
  navigate(pet ? 'home' : 'welcome', false);
  const syncCloud = startCloudSync(restorePet);
  document.addEventListener('submit', () => { void syncCloud(); });
}
find('#previous-mode').onclick = openPreviousMode;
find('#telegram-login').onclick = async () => {
  try {
    await login();
  } catch { cloudNotice('Не удалось начать вход. Попробуй ещё раз.'); }
};
find('#account-exit').onclick = async () => {
  const {error} = await auth.signOut({scope: 'local'});
  if (error) cloudNotice('Не удалось выйти из аккаунта. Попробуй ещё раз.');
};

find('#show-code').onclick = async () => {
  const output = find('#pairing-code');
  output.hidden = false;
  try {
    const code = await issueLinkCode();
    output.textContent = code ? code + ' · действует 10 минут. Введи его только в своём боте.' : 'Бот уже подключён.';
  } catch { output.textContent = 'Не удалось получить код. Попробуй ещё раз.'; }
};
find('#link-form').onsubmit = async event => {
  event.preventDefault();
  const code = find('#link-code').value.toUpperCase().replace(/[\s-]/g, '');
  try {
    const response = await signedAccountRequest('POST', code);
    if (!response.ok && response.status !== 409) throw new Error(String(response.status));
    // A previous attempt may already have linked the account before the network response arrived.
    if (!response.ok && (await signedAccountRequest('GET')).status === 428) {
      cloudNotice('Код не подошёл. Получи новый код в Chrome.');
      return;
    }
    find('#link-form').hidden = true;
    find('#link-code').value = '';
    await startTelegram(signedAccountRequest);
  } catch { cloudNotice('Не удалось подключить питомца. Открой бота заново и проверь код.'); }
};
find('#native-only').onclick = () => {
  find('#link-form').hidden = true;
  void startTelegram();
};

if (telegramLaunch) {
  void startTelegram(signedAccountRequest);
} else auth.onAuthStateChange((event, session) => {
  const id = session?.user.id || null;
  if (event === 'INITIAL_SESSION' && accountId === undefined) {
    accountId = id;
    if (id) {
      find('#account-exit').hidden = false;
      find('#show-code').hidden = false;
      setTimeout(() => startTelegram(), 0);
    } else {
      find('#login-page').hidden = false;
      if (new URLSearchParams(location.search).has('error')) cloudNotice('Вход не завершён. Попробуй снова в этом браузере.');
    }
  } else if (accountId !== undefined && id !== accountId) {
    location.reload();
  }
});
setInterval(() => tick(), 250);
