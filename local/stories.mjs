// Game entries lead to named results. Old story IDs remain valid checkpoints.
export const quests = {
  bird: {"title":"Наблюдатель у окна","desc":"Найди воробья по образцу","tint":"#CFEFFF","start":"knock"},
  scarf: {"title":"Первый шарф","desc":"Повтори узор на шарфе","tint":"#E4DCFF","start":"roll"},
  rug: {"title":"Хранитель домика","desc":"Собери звёзды по пути","tint":"#FFE3C0","start":"place"},
  breakfast: {"title":"Завтрак у окна","desc":"Поймай угощение","tint":"#FFEBC7","start":"breakfast"},
  flower: {"title":"Первый цветок","desc":"Проведи воду к ростку","tint":"#D9F0D8","start":"find"},
  seek: {"title":"Клубки в ряд","desc":"Три в ряд","tint":"#FFE3C0","start":"sortYarn","portrait":true},
  song: {"title":"Воробьиный хор","desc":"Повтори мелодию","tint":"#CFEFFF","start":"repeatChoir","portrait":true},
  rest: {"title":"Тихий вечер","desc":"Найди пары","tint":"#E4DCFF","start":"findPairs","portrait":true},
};

// Each group lists equivalent checkpoints from the earlier branching stories.
const checkpoints = {
  bird: [['knock'], ['guest'], ['again']],
  scarf: [['roll'], ['loop'], ['throw'], ['knit'], ['thread'], ['gift']],
  rug: [['place'], ['paws'], ['soft'], ['nap','asleep']],
  breakfast: [['breakfast']],
  flower: [['find'], ['pot'], ['window','shelf'], ['sprout','leaves'], ['water'],
    ['grains','yarn'], ['chirp','pull'], ['friends','caught'], ['bloom']],
};

function entries(key, win) {
  return Object.fromEntries(checkpoints[key].flatMap((ids, stage) =>
    ids.map(id => [id, { quest: key, mini: key, win, stage }])));
}

export const scenes = {
  // Наблюдатель у окна
  ...entries('bird', 'feather'),
  feather: {
    quest: 'bird', cat: ['idle', 138, 248, 214],
    line: 'Чик-чирик! А вот и наш воробей. Я узнал его даже в целой стайке!',
    hint: 'Пиксель узнал воробья и теперь сам зовёт тебя к окну.',
  },

  // Первый шарф
  ...entries('scarf', 'hung'),
  hung: {
    quest: 'scarf', cat: ['idle', 138, 248, 214],
    line: 'На кресле так красиво! Только поправлю бахрому… Вот!',
    hint: 'Шарф остался на спинке кресла. Теперь Пиксель умеет показывать трюк.',
  },

  // Хранитель домика
  ...entries('rug', 'rested'),
  rested: {
    quest: 'rug', cat: ['wake', 107, 257, 192],
    line: 'Я так сладко спал у кресла! Теперь это моё любимое место.',
    hint: 'Теперь Пиксель сам выбирает коврик, когда ему хочется вздремнуть.',
  },

  // Завтрак у окна
  ...entries('breakfast', 'favorite'),
  apple: {
    quest: 'breakfast', cat: ['apple', 146, 240, 218],
    line: 'Хрум! Я сразу узнал эту дольку. Точно как в первый день!',
    hint: 'Пиксель вспомнил вкус первого яблока. За окном блеснуло зёрнышко.',
  },
  porridge: {
    quest: 'breakfast', cat: ['porridge', 146, 240, 218],
    line: 'Та самая тёплая каша! Я даже нос облизал, как в первый день.',
    hint: 'Пиксель узнал знакомую кашу. На карнизе появилось зёрнышко.',
  },
  cookie: {
    quest: 'breakfast', cat: ['cookie', 146, 240, 218],
    line: 'Хрусь! Узнаю это печенье. И крошка на усах — совсем как в первый день!',
    hint: 'На усах остались крошки, а на карнизе — зёрнышко от воробья.',
  },

  // Первый цветок
  ...entries('flower', 'photo'),
  // Воробьиный хор
  repeatChoir: {
    quest: 'song', mini: 'song', win: 'concert',
  },
  concert: {
    quest: 'song', cat: ['idle', 138, 232, 233],
    line: 'Чик-чирик! Кажется, воробьи хотят спеть с нами ещё раз.',
    hint: 'Ты повторил все три последовательности, и воробьи подхватили песенку.',
  },
  choir: {
    quest: 'song', cat: ['idle', 138, 232, 233],
    line: 'Мр-р-яу! Видишь, даже воробьи заслушались.',
    hint: 'Воробьи подхватили твою песенку, а Пиксель спел свою партию.',
  },
  duet: {
    quest: 'song', cat: ['idle', 138, 232, 233],
    line: 'Вот и оба прилетели! У нас с тобой теперь целый хор.',
    hint: 'Оба воробья услышали вас и вернулись на карниз.',
  },

  // Клубки в ряд
  sortYarn: {
    quest: 'seek', mini: 'match', win: 'sortedYarn',
  },
  sortedYarn: {
    quest: 'seek', cat: ['play', 138, 235, 234],
    line: 'Ура! Теперь в домике порядок. Можно снова катать клубок?',
    hint: 'Ты собрал нужное число фишек и помог разобрать игрушки и угощения.',
  },
  found: {
    quest: 'seek', title: 'Прятки с клубком', cat: ['play', 138, 235, 234],
    line: 'Нашёлся! Лови, я качну его тебе обратно.',
    hint: 'Клубок был за креслом. В следующий раз Пиксель спрячет его получше.',
  },
  foundAgain: {
    quest: 'seek', title: 'Прятки с клубком', cat: ['play', 138, 235, 234],
    line: 'Вот это да! А я думал, мой тайник никто не найдёт.',
    hint: 'Ты нашёл клубок под ковриком. Теперь твоя очередь прятать!',
  },

  // Тихий вечер
  findPairs: {
    quest: 'rest', mini: 'pairs', win: 'paired',
  },
  paired: {
    quest: 'rest', cat: ['sleep', 107, 268, 187],
    line: 'Все картинки нашли пару. А я, пожалуй, прикрою глаза…',
    hint: 'Ты нашёл все шесть пар, и Пиксель задремал рядом с тобой.',
  },
  purr: {
    quest: 'rest', cat: ['sleep', 107, 268, 187],
    line: 'Как хорошо с тобой… Я только на минутку прикрою глаза. Мур-р…',
    hint: 'Под твоё тихое дыхание Пиксель уснул на коврике.',
  },
  goodnight: {
    quest: 'rest', cat: ['sleep', 107, 268, 187],
    line: 'Добрых снов… Я приберегу для тебя местечко. Мур-р…',
    hint: 'Пиксель устроился поудобнее и оставил рядом место для тебя.',
  },
  photo: { quest: 'flower', hint: 'Одно зёрнышко, два листочка и целый цветок. Теперь он будет встречать тебя дома.' },
};
