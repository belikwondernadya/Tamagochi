// Each story has its own board. The daily games share the same turn and timer API.
const random = n => Math.floor(Math.random() * n);
function shuffled(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function feedback(round, correct, message) {
  round.reaction = correct ? 'happy' : 'sad';
  round.message = message;
  return true;
}

// The object in the beak and the direction together identify exactly one bird.
function flock(previous) {
  const birds = shuffled([0,1,2,3,4,5,6,7,8,9]).slice(0, 9);
  const target = birds.find(b => b !== previous && birds.includes(b ^ 1));
  return { birds: shuffled(birds), target, caught: null };
}

const bird = {
  create: ({ stage = 0 }) => ({ ...flock(), score: stage }),
  progress: r => [r.score, 4],
  play(r, i) {
    if (r.caught !== null || r.birds[i] === undefined) return false;
    const picked = r.birds[i];
    if (picked !== r.target) return feedback(r, false, (picked ^ 1) === r.target
      ? 'Похож! Только клюв смотрит в другую сторону.' : 'Смотри, что у него в клюве!');
    r.score++;
    r.caught = i;
    return feedback(r, true, 'Чик-чирик! Вот он!');
  },
  delay: r => r.caught === null ? 0 : 550,
  advance: r => Object.assign(r, flock(r.target), { message: '' }),
};

const stitches = [
  '0120210', '1201021', '2012102', '1201021', '0120210',
].join('').split('').map(Number);
const scarf = {
  create({ stage = 0 }) {
    const gaps = shuffled([4,5,6,11,12,13,18,19,20,25,26,27,32,33,34]).slice(0, 6).sort((a,b) => a - b);
    const colors = shuffled([0,1,2]);
    return { pattern: stitches.map(i => colors[i]), gaps, score: stage };
  },
  progress: r => [r.score, r.gaps.length],
  play(r, i) {
    if (i < 0 || i > 2) return false;
    const gap = r.gaps[r.score];
    if (i !== r.pattern[gap]) return feedback(r, false, 'Сравни с петелькой на том же месте слева от середины.');
    r.score++;
    return feedback(r, true, 'Петелька готова! Продолжай узор зеркально.');
  },
};

// Rotate or mirror a connected layout. Stars, bed and start share the same transform.
const mazes = [
  ['@.#.*','.#.#.','.*...','##.#.','*...X'],
  ['@..#*','##.#.','*....','.#.##','..*.X'],
  ['@#*..','...#.','##.#*','*..#.','.#..X'],
];
const rug = {
  create({ stage = 0 }) {
    const rows = [...mazes[random(mazes.length)]];
    if (random(2)) rows.reverse();
    const board = rows.join('').split('');
    if (random(2)) board.reverse();
    const stars = board.flatMap((v,i) => v === '*' ? [i] : []);
    return { board, pos: board.indexOf('@'), collected: stars.slice(0, Math.min(3, stage)) };
  },
  progress: r => [r.collected.length + Number(r.board[r.pos] === 'X'), 4],
  play(r, i) {
    if (!r.board[i] || i === r.pos) return false;
    const distance = Math.abs(i % 5 - r.pos % 5) + Math.abs(Math.floor(i / 5) - Math.floor(r.pos / 5));
    if (distance !== 1) return feedback(r, false, 'Шагай по соседним клеткам без диагоналей.');
    if (r.board[i] === '#') return feedback(r, false, 'Кресло не сдвинуть! Давай обойдём.');
    if (r.board[i] === 'X' && r.collected.length < 3) return feedback(r, false, 'Сначала собери все три звёздочки!');
    r.pos = i;
    if (r.board[i] === '*' && !r.collected.includes(i)) {
      r.collected.push(i);
      return feedback(r, true, r.collected.length === 3 ? 'Все звёзды у нас! Теперь на коврик.' : 'Звёздочка! Найди остальные и иди к коврику.');
    }
    r.message = r.collected.length === 3 ? 'Теперь на коврик!' : '';
    return true;
  },
};

const dishes = ['apple', 'porridge', 'cookie'];
const breakfast = {
  create({ favorite }) {
    const target = favorite ?? 'porridge';
    const belt = shuffled([...dishes, ...dishes]);
    while (belt[1] === target) belt.push(belt.shift());
    return { target, belt, score: 0, picked: false };
  },
  progress: r => [r.score, 4],
  play(r, i) {
    if (i !== 0 || r.picked) return false;
    r.picked = true;
    if (r.belt[1] !== r.target) return feedback(r, false, 'Подожди, пока моё угощение окажется в центре!');
    r.score++;
    return feedback(r, true, 'Поймали! Лови ещё одно.');
  },
  delay: r => r.picked ? 450 : Math.max(900, 1400 - r.score * 130),
  advance(r) {
    r.belt.push(r.belt.shift());
    r.picked = false;
    r.message = '';
  },
};

// Ports are bit flags, clockwise from north. Only matching ports carry water.
const directions = [-4, 1, 4, -1];
const rotatePipe = n => ((n << 1) & 15) | (n >> 3);
const paths = [
  [0,1,5,4,8,12,13,9,10,6,2,3,7,11,15],
  [0,4,8,12,13,9,5,1,2,6,10,11,15],
  [0,1,2,3,7,6,5,4,8,12,13,9,10,14,15],
  [0,4,5,1,2,3,7,6,10,9,13,14,15],
];
function flowing(pipes) {
  const wet = [0];
  for (const i of wet) {
    directions.forEach((offset, d) => {
      const j = i + offset;
      if (Math.abs(i % 4 - j % 4) > 1 || wet.includes(j)) return;
      if ((pipes[i] & (1 << d)) && (pipes[j] & (1 << ((d + 2) % 4)))) wet.push(j);
    });
  }
  return wet;
}
const flower = {
  create({ stage = 0 }) {
    const path = paths[random(paths.length)];
    const pipes = Array(16).fill(0);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      pipes[a] |= 1 << directions.indexOf(b - a);
      pipes[b] |= 1 << directions.indexOf(a - b);
    }
    const fixed = path.slice(0, 1 + stage);
    for (const i of path.slice(fixed.length, -1)) {
      for (let turns = random(4); turns; turns--) pipes[i] = rotatePipe(pipes[i]);
    }
    const first = path[fixed.length];
    while (flowing(pipes).includes(first)) pipes[first] = rotatePipe(pipes[first]);
    return { pipes, fixed, wet: flowing(pipes), length: path.length };
  },
  progress: r => [r.wet.includes(15) ? r.length : r.wet.length, r.length],
  play(r, i) {
    if (!r.pipes[i] || i === 15 || r.fixed.includes(i)) return false;
    const before = r.wet.length;
    r.pipes[i] = rotatePipe(r.pipes[i]);
    r.wet = flowing(r.pipes);
    r.message = '';
    if (r.wet.length > before) return feedback(r, true, 'Вода пошла! Веди её к ростку.');
    if (r.wet.length < before) return feedback(r, false, 'Ручеёк прервался. Соедини голубые трубки.');
    return true;
  },
};
export const storyGames = { bird, scarf, rug, breakfast, flower };
