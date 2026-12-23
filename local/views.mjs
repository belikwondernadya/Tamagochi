import { boards } from './story-boards.mjs?v=daily8';
import { available, canTakePhoto, completedGroups, cottageItems, current, daily, done, milestone, need, pantryMeals, questList, story } from './game.mjs?v=daily8';
import { MATCH_SIZE, progress, songLight } from './minigames.mjs?v=daily8';
import { quests, scenes } from './stories.mjs?v=daily8';
import { background, box, cat, decor, decorIcon, icons, illustration, image, portrait, scarf } from './art.mjs?v=daily8';

const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const button = (cmd, label, cls = 'primary', attr = '') =>
  `<button type="button" class="${cls}" data-cmd="${cmd}" ${attr}>${label}</button>`;
const close = button('home', image('close'), 'close', 'aria-label="В домик"');
const balance = g => `<span class="balance">${image('Leaf')}${g.pet.leaves}</span>`;
const bonus = `<span class="bonus">${image('Leaf')}+10</span>`;
const speech = text => `<div class="speech" id="pixel-speech" role="status">${text}</div>`;
const hint = 'data-hint aria-describedby="pixel-speech"';
const name = g => escape(g.pet.name);
const title = g => 'Мой ' + name(g);
const head = (g, text, canClose = false) => `<header>
  <h1 tabindex="-1">${canClose ? text : button('journal', text, 'title', 'aria-label="Открыть дневник" title="Открыть дневник"')}</h1>
  ${balance(g)}${canClose ? close : ''}</header>`;
const pair = (first, second) => `<div class="pair">${first}${second}</div>`;
const card = (icon, label, detail = '') => `<div class="info">${image(icon)}<div>${label}<small>${detail}</small></div></div>`;
const navItems = {
  home: ['Пиксель', cat('idle', 0, 0, 30)], cottage: ['Домик', image('House')],
  pantry: ['Кладовая', image('Jar')], trick: ['Трюк', scarf], stories: ['Задания', image('tasks')],
  wake: ['Разбудить', image('Moon')],
};

function nav(g, keys, request) {
  const count = available(g);
  return '<nav>' + keys.map(key => {
    let [label, icon] = navItems[key];
    if (key === 'home') label = name(g);
    const badge = key === 'stories' && count ? `<b class="badge">${count}</b>` : '';
    return button(key,
      `<span class="nav-icon">${icon}</span><span class="nav-label">${label}</span>${badge}`, 'glass', key === request ? hint : '');
  }).join('') + '</nav>';
}

const meters = pet => '<div class="meters">' + ['food', 'joy', 'energy'].map((key, i) =>
  `<div><b style="--value:${pet[key]}%">${pet[key]}%</b>${['Сытость', 'Настроение', 'Энергия'][i]}</div>`
).join('') + '</div>';

function actions(items, heading = '', request) {
  return `<div class="actions">${heading ? '<h2>' + heading + '</h2>' : ''}
    <div>${items.map(([cmd, icon, label, subtitle = '']) =>
      button(cmd, image(icon) + label + (subtitle ? '<small>' + subtitle + '</small>' : ''), 'glass', cmd === request ? hint : '')).join('')}</div></div>`;
}

const careButtons = request => actions([['pantry','feed','Кормить'], ['play','play','Играть'], ['sleep','sleep','Спать']], '', request);
const careRequests = { bored: 'play', hungry: 'pantry', tired: 'sleep' };
const mealLines = {
  apple: ['Яблочко! Дашь мне хрустящую дольку?', 'яблоком', 'Хрум! Я держу дольку обеими лапками. Вкусно!'],
  porridge: ['Пахнет тёплой кашей. Можно попробовать?', 'кашей', 'М-м-м… Я всё доел! Даже нос облизал.'],
  cookie: ['А это печенье? Я уже слышу, как оно хрустит!', 'печеньем', 'Хрусь! А у меня на усах остались крошки?'],
};

function pantry(g, ui) {
  const first = g.intro === 'bowl' && !ui.paused;
  const picked = ui.meal;
  const leaving = ui.reaction?.leaving;
  const line = ui.reaction?.line || (picked ? mealLines[picked][0]
    : first ? 'Что у нас вкусненького? Выбери мне первое угощение!'
    : g.pet.food === 100 ? 'Я уже сыт, спасибо!' : 'Чем угостишь меня сегодня?');
  const heading = picked
    ? button('feed:' + picked, 'Угостить ' + mealLines[picked][1], 'primary', hint)
    : 'Угостить ' + (g.pet.name === 'Пиксель' ? 'Пикселя' : 'котёнка');
  const meals = Object.entries(pantryMeals).map(([id, meal]) => {
    const { name, satiety, price } = meal;
    const priceTag = price ? image('Leaf') + price : 'Бесплатно';
    const cost = price ? `${price} ${price < 5 ? 'листика' : 'листиков'}` : 'бесплатно';
    const attrs = `aria-label="${name}, +${satiety}% сытости, ${cost}"` +
      (price > g.pet.leaves && g.pet.food < 100 ? ' aria-disabled="true"' : '') +
      (ui.reaction?.request === id ? ' ' + hint : '') +
      (first ? ` aria-pressed="${picked === id}"` : '');
    return button('meal:' + id, image({ apple:'Apple', porridge:'Porridge', cookie:'Cookie' }[id]) +
      `${name}<small>+${satiety}% сытости</small><span class="meal-price">${priceTag}</span>`, 'glass', attrs);
  }).join('');
  const pet = leaving
    ? '<div class="leaving">' + cat(ui.reaction.pose, 65, 212, 260) + cat('idle', 65, 212, 260) +
      cat('rug', 55, 259, 294) + '</div>'
    : cat(ui.reaction?.pose || 'anticipate', 65, 212, 260);
  return background('kitchen') + head(g, 'Кладовая') + speech(line) + pet + '<div class="table"></div>' +
    nav(g, ['home','cottage']) + meters(g.pet) +
    `<div class="actions"><h2>${heading}</h2><div>${meals}</div></div>`;
}

function decorReward(id) {
  const { stat, bonus } = cottageItems[id];
  const effect = stat === 'joy' ? 'к настроению за игру' : 'к энергии за сон';
  return `<div class="reward-bubble" role="status">+${bonus} ${effect}</div>`;
}

function decorShop(pet) {
  const items = Object.entries(cottageItems);
  const cards = items.map(([id, { name, price, stat, bonus }]) => {
    const owned = pet.owned.includes(id);
    const effect = (stat === 'joy' ? 'Настроение' : 'Энергия') + ' +' + bonus;
    const label = owned ? 'Уже дома' : image('Leaf') + price;
    const attrs = owned ? 'disabled' :
      `aria-label="${name}, купить за ${price} листиков, ${effect}" aria-disabled="${pet.leaves < price}"`;
    return button('buy:' + id, decorIcon(id) + name +
      `<small>${effect}</small><span class="decor-price">${label}</span>`, 'glass', attrs);
  });
  return `<section class="actions decor-shop">
    <h2>Для домика<small>Куплено ${pet.owned.length} из ${items.length}</small></h2>
    <div>${cards.join('')}</div>
  </section>`;
}

export function room(g, ui) {
  const [pose, line] = need(g.pet);
  const reaction = ui.reaction;
  const sleeping = g.pet.sleepUntil;
  if (sleeping) return background() + head(g, 'Тихий час') + speech('Мур-р…') + image('shadow', 'shadow') +
    cat('sleep') + '<span class="zzz">z z Z</span>' + nav(g, ['wake']) + meters(g.pet) +
    card('Moon', 'Я набираюсь сил', 'Проснусь через <span id="seconds">4</span> с.');
  if (ui.page === 'play') return background() + head(g, 'Игра с клубком') + speech('Коснись клубка, я его поймаю!') +
    image('shadow', 'shadow') + cat() + nav(g, ['home','pantry','cottage']) + meters(g.pet) +
    button('catch', image('Yarn'), 'catch', `aria-label="Поймать клубок" ${hint}`) +
    button('home', 'Выйти из игры', 'primary exit');
  if (ui.page === 'pantry') return pantry(g, ui);
  if (ui.page === 'cottage') return background('cottage') + head(g, 'Домик') +
    speech(reaction?.line || (g.pet.owned.length === Object.keys(cottageItems).length
      ? 'Мур-р… Теперь я крепче сплю и веселее играю!' : 'Бонусы действуют сразу и после каждой игры или сна.')) + image('floorShadow','floor-shadow') +
    decor(g, 'cottage', reaction?.purchased) + cat(reaction?.pose || pose, 107, 277, 258) +
    nav(g, ['home','pantry']) + decorShop(g.pet) + (reaction?.purchased ? decorReward(reaction.purchased) : '');
  if (ui.page === 'first') return firstDay(g);
  const request = reaction?.request ?? careRequests[reaction?.pose || pose];
  const pet = g.intro ? cat(reaction?.pose || pose, 112, 244, 221)
    : image('shadow','shadow') + cat(reaction?.pose || pose);
  return background() + head(g, title(g)) + speech(reaction?.line || line) + decor(g) +
    pet + nav(g, ['cottage','trick','stories'], request) + meters(g.pet) + careButtons(request) +
    (g.intro ? button('resume','Продолжить первый день','primary next') : '');
}

function firstDay(g) {
  if (!g.intro) return background() + '<h1 class="intro-title">Мой Пиксель</h1>' + box() + '<span class="meow">Мяу!</span>' +
    `<form class="panel naming"><h2>Как его назовём?</h2>
      <label><input id="name" aria-label="Имя котёнка" value="${name(g)}" maxlength="14" required pattern=".*\\S.*"><span>Изменить</span></label>
      <button class="gold">Позвать</button></form>`;
  if (g.intro === 'meet') return background() + '<h1 class="intro-title">' + title(g) + '</h1>' +
    speech('Ух ты, какое большое окно! Кажется, я дома.') + cat('idle', 203, 281, 175) +
    '<div class="panel meet"><h2>Кажется, я дома</h2>' + button('bowl', 'Оглядеться', 'gold') + '</div>';
  const [pose, line, cmd, label] = {
    bowl: ['hungry','Дзинь! В моей миске пусто… Чем ты меня угостишь?', 'pantry', 'Открыть кладовую'],
    fed: [g.favorite,mealLines[g.favorite]?.[2], 'yarn','К клубку'],
    yarn: ['idle', 'Можно я поймаю клубок? Катни его ко мне!', 'roll','Катнуть клубок'],
    loop: ['play', 'Ой, у меня на лапке петелька! Оставим её для следующей игры?', 'nap','Пора отдохнуть'],
    nap: ['fall-asleep', 'Я бы ещё поиграл… Только глазки сами закрываются.', 'sleep','Уложить спать'],
    wake: ['wake','Я выспался! Можно я подойду к тебе поближе?', 'book','Открыть дневник'],
    book: ['idle','Сегодня я впервые уснул дома. Давай запомним этот день!', 'finish','В домик'],
  }[g.intro];
  return background() + head(g, title(g)) + speech(line) +
    (g.intro === 'loop' ? image('Yarn', 'rolling') : '') + button('pause','Позже','back pause') +
    (g.intro === 'bowl' ? cat(pose, 148, 254, 222) : cat(pose, 112, 244, 221)) +
    nav(g, ['cottage','trick']) + meters(g.pet) + careButtons() +
    (g.intro === 'bowl' ? button('pantry', '', 'bowl', 'aria-label="Коснуться пустой миски"') : '') +
    (g.intro === 'yarn' ? button('roll',image('Yarn'),'roll','aria-label="Клубок"') : '') +
    '<div class="next">' + (g.intro === 'fed' ? button('journal','В дневник','light') : '') +
    button(cmd, label, 'primary', ['bowl','yarn','nap'].includes(g.intro) ? hint : '') + '</div>';
}

function tile(key) {
  return `<span class="tile" style="background:${quests[key].tint}">${icons[key]}</span>`;
}

export function list(g, page) {
  const completed = page === 'completed';
  const tabs = `<div class="tabs" role="group" aria-label="Список заданий">${[
    ['stories', 'На сегодня'], ['library', 'Все игры'], ['completed', 'Выполненные'],
  ].map(([cmd, label]) =>
    button(cmd, label, page === cmd ? 'primary' : '', `aria-pressed="${page === cmd}"`)).join('')}</div>`;
  const top = background() + head(g, 'Задания', true) + tabs;
  if (page === 'library') {
    const cards = daily.map(key => {
      const badge = done(g,key) ? '<small>↻ Сыграть ещё</small>' : bonus;
      return button('quest:' + key, tile(key) + `<strong>${quests[key].title}</strong>` + badge, 'game-card');
    });
    return top + `<div class="rows" role="region" aria-label="Все игры">${cards.join('')}</div>`;
  }
  const row = (key, day = null) => {
    const q = quests[key];
    const result = day === null ? g.undated[key] : g.completions[day]?.[key];
    const hint = completed ? 'Награда получена' : q.desc;
    const command = 'quest:' + key + (completed ? ':' + (day ?? 'past') : '');
    return button(command, tile(key) + `<strong>${scenes[result]?.title ?? q.title}</strong><small>${hint}</small>` +
      (completed ? '<b class="check" aria-hidden="true">✓</b>' : bonus) + image('arrow','arrow'), 'row');
  };
  const rows = completed
    ? completedGroups(g).map(({ day, keys }) =>
      `<details class="quest-group"${day === g.day ? ' open' : ''}>
        <summary>${day === null ? 'Дата неизвестна' : completionDate.format(day * 86_400_000)}</summary>
        <div class="quest-group-rows">${keys.map(key => row(key, day)).join('')}</div>
      </details>`).join('')
    : questList(g).map(key => row(key)).join('');
  const empty = `<p class="rules">${completed ? 'Здесь появятся выполненные задания.' : 'Все задания выполнены! Повтори любимую игру во вкладке «Все игры».'}</p>`;
  const summary = completed ? '' : `<div class="daily-summary"><span>Победы · ${daily.length - available(g)} из ${daily.length}</span><span>Обновление в 06:00</span></div>`;
  const photo = canTakePhoto(g);
  const album = !completed || photo ? `<div class="album">Общий портрет${photo
    ? button('photo', g.photos.includes(g.day) ? 'Открыть общий снимок' : 'Сделать общий снимок')
    : '<small>Выиграй за день в «Клубках в ряд», «Воробьином хоре» и «Тихом вечере».</small>'}</div>` : '';
  return top +
    `<div class="rows" role="region" aria-label="${completed ? 'Выполненные задания' : 'Задания на сегодня'}" tabindex="0">${summary}${rows || empty}${album}</div>`;
}

const completionDate = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeZone: 'UTC' });
const backButton = back => button(back, back === 'library' ? 'К играм' : back === 'journal' ? 'В дневник' : 'К заданиям', 'light');
const finishButtons = (back = 'stories') => pair(backButton(back), button('home','В домик'));

function taskProgress(label, value, goal) {
  return `<div class="task-progress">
    <label for="task-goal">${label}</label>
    <progress id="task-goal" value="${value}" max="${goal}"></progress>
    <span>${value} из ${goal}</span>
  </div>`;
}

export function rewardBubble(amount) {
  return `<div class="reward-bubble" role="status">${image('Leaf')}+${amount} листиков</div>`;
}

export function task(g, key, error, archivedId, back = 'stories') {
  const q = quests[key], id = archivedId ?? current(g,key), scene = scenes[id];
  const actions = [done(g, key) ? button('replay', 'Сыграть ещё') : button('quest:' + key, 'Играть за 10 листиков')];
  if (key === 'scarf') actions.push(button('thread', g.color === 'azure' ? 'Сиреневая нить' : 'Лазурная нить', 'light'));
  if (key === 'flower') actions.push(button('pot', g.pot === 'window' ? 'На полку' : 'К окну', 'light'));
  if (key === 'rug' && !g.pet.owned.includes('rug')) {
    actions.push(button('get-rug', 'Коврик за ' + cottageItems.rug.price + ' листиков', 'light'));
  }
  const actionRow = `<div class="pair replay-actions">${actions.join('')}</div>`;
  if (id === 'photo') return album(g,false,back) + actionRow;
  return background() + head(g, scene.title ?? q.title, true) + speech(error || scene.line) +
    illustration(g,id) + actionRow + finishButtons(back);
}

const pieces = [
  ['Yarn', 'Клубок'], ['Apple', 'Яблоко'], ['Cookie', 'Печенье'],
  ['star', 'Звезда'], ['Leaf', 'Лист'], ['Moon', 'Луна'],
];

const miniDetails = {
  bird: ['Найди такого же воробья. Смотри, куда повёрнут клюв!', 'Воробьи', 'Стайка воробьёв'],
  scarf: ['Свяжи вторую половину зеркально. Подбери нить для пустой петли.', 'Петли', 'Узор шарфа'],
  rug: ['Веди меня по соседним клеткам. Собери три звезды и дойди до коврика!', 'Путь', 'Дорога к коврику'],
  breakfast: ['Жми «Поймать», когда угощение с картинки в центре!', 'Угощения', 'Завтрак'],
  flower: ['Поворачивай трубки. Проведи воду от капли к ростку!', 'Вода', 'Полив цветка'],
  match: ['Меняй соседние фишки. Собери три одинаковые в ряд!', 'Фишки', 'Фишки на поле'],
  song: ['Повтори мелодию за воробьями!', 'Раунды', 'Кнопки воробьиного хора'],
  pairs: ['Найди все пары картинок!', 'Пары', 'Карточки'],
};

function gameTile(index, piece, label, cls, attr = '') {
  return button('mini:' + index, piece === null ? '<span aria-hidden="true">?</span>' : image(pieces[piece][0]),
    'mini-tile ' + cls, `aria-label="${label}" ${attr}`);
}

function matchTiles(round) {
  const board = round.preview?.board ?? round.board;
  return board.map((piece, i) => {
    const selected = round.selected === i;
    const label = `Строка ${Math.floor(i / MATCH_SIZE) + 1}, столбец ${i % MATCH_SIZE + 1}. ${pieces[piece][1]}`;
    const state = round.preview?.matches.has(i) ? ' popping' : round.moved.has(i) ? ' falling' : '';
    return gameTile(i, piece, label, 'piece-' + piece + state, `aria-pressed="${selected}" aria-disabled="${Boolean(round.preview)}"`);
  }).join('');
}

function pairTiles(round) {
  return round.cards.map((piece, i) => {
    const matched = round.matched.includes(i);
    const open = round.open.includes(i);
    const label = `Карточка ${i + 1}. ${matched ? 'Пара найдена. ' : ''}${open || matched ? pieces[piece][1] : 'Закрыта'}`;
    return gameTile(i, open || matched ? piece : null, label, matched ? 'paired' : open ? 'turned' : 'covered',
      `aria-disabled="${open || matched || round.open.length === 2}"`);
  }).join('');
}

function songTiles(round) {
  const lit = songLight(round);
  return [0, 1, 2, 3].map(i => gameTile(i, i, pieces[i][1], 'piece-' + i + (lit === i ? ' lit' : ''),
    `aria-disabled="${round.flash !== null}"`)).join('');
}

export function roundControls(round, back = 'stories') {
  const [, , boardLabel] = miniDetails[round.kind];
  const board = boards[round.kind];
  const tiles = board ? board(round) : round.kind === 'match' ? matchTiles(round) : round.kind === 'pairs' ? pairTiles(round) : songTiles(round);
  const playback = round.kind === 'song'
    ? button('listen', 'Сыграть мелодию', 'primary',
      `aria-disabled="${round.flash !== null}" ${round.flash === null && !round.ready ? hint : ''}`) : '';
  return `<div class="mini-grid" role="group" aria-label="${boardLabel}">${tiles}</div>` +
    pair(backButton(back), playback);
}

export function spokenNote(round) {
  const lit = songLight(round);
  return lit === null ? '' : `${round.flash / 2 + 1}. ${pieces[lit][1]}`;
}

export function roundMessage(round) {
  return round.message || miniDetails[round.kind][0];
}

export function miniGame(g, key, round, back = 'stories') {
  const q = quests[key];
  const [, label] = miniDetails[round.kind];
  const kind = boards[round.kind] ? 'board-' + round.kind : round.kind;
  const offset = ['breakfast', 'bird'].includes(round.kind) ? 48 : 0;
  return background() + head(g, q.title, true) + taskProgress(label, ...progress(round)) +
    speech(roundMessage(round)) + cat('idle', 107 + offset, 185, 176) +
    (round.kind === 'song' ? '<span class="spoken-note" role="status"></span>' : '') +
    `<div id="round-controls" class="${kind}">${roundControls(round, back)}</div>`;
}

export function album(g, groupPhoto, back) {
  const label = groupPhoto ? 'Вся компания' : 'Наш первый цветок';
  return background() + head(g, label, true) + speech('Снимок в дневнике!') +
    `<div class="snapshot">${portrait(g, groupPhoto)}</div>` + finishButtons(back);
}

export function journal(g) {
  const entries = [];
  if (!g.met) entries.push(button('resume', g.intro ? 'Продолжить первый день' : 'Познакомиться с котёнком'));
  if (g.favorite) entries.push('<strong>Первое угощение</strong>' + pantryMeals[g.favorite].name);
  if (g.met || g.intro === 'book') entries.push('<strong>Первый день дома</strong>Клубок, первый сон и пробуждение рядом.');
  for (const key of story) {
    const id = milestone(g, key);
    if (id) entries.push('<strong>' + quests[key].title + '</strong>' + scenes[id].hint);
  }
  if (milestone(g,'flower')) entries.push(button('quest:flower:past','Наш первый цветок','light'));
  if (g.photos.length) entries.push(button('portrait','Вся компания · ' + g.photos.length,'light'));
  for (const e of g.pet.events) entries.push('<small>' + new Date(e.at).toLocaleTimeString('ru', {hour:'2-digit',minute:'2-digit'}) + '</small>' + escape(e.detail));
  return '<h1>Наш дневник</h1><h3>' + name(g) + '</h3><div class="entries">' +
    entries.map(s => '<div>' + s + '</div>').join('') + '</div>' +
    (g.intro === 'fed' ? button('yarn','К клубку','gold') : button('home','В домик','gold'));
}
