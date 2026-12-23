import { storyGames } from './story-games.mjs?v=daily8';

export const MATCH_SIZE = 6;
export const MATCH_GOAL = 18;
export const PAIRS_GOAL = 6;
export const SONG_ROUNDS = 3;
const FIRST_SEQUENCE = 3;
const PIECE_TYPES = 5;

const randomItem = count => Math.floor(Math.random() * count);

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomItem(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function matchingCells(board) {
  const cells = new Set();
  for (const stride of [1, MATCH_SIZE]) {
    const lineStride = stride === 1 ? MATCH_SIZE : 1;
    for (let line = 0; line < MATCH_SIZE; line++) {
      const start = line * lineStride;
      let first = 0;
      for (let end = 1; end <= MATCH_SIZE; end++) {
        if (end < MATCH_SIZE && board[start + end * stride] === board[start + first * stride]) continue;
        if (end - first >= 3) {
          for (let i = first; i < end; i++) cells.add(start + i * stride);
        }
        first = end;
      }
    }
  }
  return cells;
}

function swapped(board, a, b) {
  const next = [...board];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function adjacent(a, b) {
  const row = i => Math.floor(i / MATCH_SIZE);
  return (row(a) === row(b) && Math.abs(a - b) === 1) || Math.abs(a - b) === MATCH_SIZE;
}

function hasMove(board) {
  return board.some((piece, i) => [i + 1, i + MATCH_SIZE].some(j =>
    j < board.length && adjacent(i, j) && piece !== board[j] && matchingCells(swapped(board, i, j)).size));
}

function newBoard() {
  let board;
  do {
    board = [];
    for (let i = 0; i < MATCH_SIZE ** 2; i++) {
      const pieces = Array.from({ length: PIECE_TYPES }, (_, piece) => piece);
      const left = i % MATCH_SIZE >= 2 && board[i - 1] === board[i - 2] ? board[i - 1] : -1;
      const above = board[i - MATCH_SIZE] === board[i - 2 * MATCH_SIZE] ? board[i - MATCH_SIZE] : -1;
      const allowed = pieces.filter(piece => piece !== left && piece !== above);
      board.push(allowed[randomItem(allowed.length)]);
    }
  } while (!hasMove(board));
  return board;
}

function dropPieces(board, matches, moved) {
  const next = [...board];
  for (let col = 0; col < MATCH_SIZE; col++) {
    let dest = col + MATCH_SIZE * (MATCH_SIZE - 1);
    for (let src = dest; src >= 0; src -= MATCH_SIZE) {
      if (matches.has(src)) continue;
      if (src !== dest) moved.add(dest);
      next[dest] = board[src];
      dest -= MATCH_SIZE;
    }
    for (; dest >= 0; dest -= MATCH_SIZE) {
      next[dest] = randomItem(PIECE_TYPES);
      moved.add(dest);
    }
  }
  return next;
}

export function createRound(kind, options = {}) {
  if (storyGames[kind]) return { kind, ...storyGames[kind].create(options) };
  if (kind === 'match') {
    return { kind, board: newBoard(), selected: null, preview: null, moved: new Set(), score: 0 };
  }
  if (kind === 'pairs') {
    const cards = Array.from({ length: PAIRS_GOAL }, (_, i) => i);
    return { kind, cards: shuffle([...cards, ...cards]), open: [], matched: [] };
  }
  if (kind !== 'song') throw new RangeError('Unknown game');
  const sequence = Array.from({ length: FIRST_SEQUENCE + SONG_ROUNDS - 1 }, () => randomItem(4));
  for (let i = 2; i < sequence.length; i++) {
    if (sequence[i] === sequence[i - 1] && sequence[i] === sequence[i - 2]) {
      sequence[i] = (sequence[i] + 1 + randomItem(3)) % 4;
    }
  }
  return { kind, sequence, level: 0, input: 0, flash: null, ready: false };
}

function selectPiece(round, index) {
  if (round.preview || !Number.isInteger(round.board[index])) return false;
  const first = round.selected;
  round.moved.clear();
  if (first === null || first === index || !adjacent(first, index)) {
    round.selected = first === index ? null : index;
    round.message = round.selected === null ? '' : 'Выбери соседнюю фишку.';
    return true;
  }
  round.selected = null;
  const board = swapped(round.board, first, index);
  const matches = matchingCells(board);
  if (!matches.size) {
    round.reaction = 'sad';
    round.message = 'Попробуй другую пару!';
    return true;
  }
  round.preview = { board, matches };
  round.reaction = 'happy';
  round.message = 'Есть ряд!';
  return true;
}

function settleBoard(round) {
  let { board, matches } = round.preview;
  let count = 0;
  while (matches.size) {
    count += matches.size;
    board = dropPieces(board, matches, round.moved);
    matches = matchingCells(board);
  }
  round.preview = null;
  round.score += count;
  round.message = 'За ход +' + count;
  if (!roundWon(round) && !hasMove(board)) {
    board = newBoard();
    round.message = 'Я перемешал фишки!';
  }
  round.board = board;
}

function flipCard(round, index) {
  if (!Number.isInteger(round.cards[index]) || round.open.length === 2 ||
    round.open.includes(index) || round.matched.includes(index)) return false;
  round.open.push(index);
  round.message = '';
  if (round.open.length === 2) {
    const [a, b] = round.open;
    if (round.cards[a] === round.cards[b]) {
      round.matched.push(a, b);
      round.open = [];
      round.reaction = 'happy';
      round.message = 'Пара найдена!';
    } else {
      round.reaction = 'sad';
      round.message = 'Попробуй ещё раз!';
    }
  }
  return true;
}

export function replaySong(round) {
  if (round.kind !== 'song' || round.flash !== null || roundWon(round)) return false;
  round.flash = -1;
  round.input = 0;
  round.ready = false;
  round.message = 'Запоминай мелодию…';
  return true;
}

function repeatNote(round, index) {
  if (!round.ready || index < 0 || index >= 4) return false;
  if (round.sequence[round.input] !== index) {
    round.input = 0;
    round.ready = false;
    round.reaction = 'sad';
    round.message = 'Попробуем ещё раз?';
  } else {
    round.input++;
    round.reaction = 'happy';
    round.message = 'Верно! Продолжай.';
    if (round.input === FIRST_SEQUENCE + round.level) {
      round.level++;
      round.input = 0;
      round.ready = false;
      round.message = 'Получилось! Ещё раунд?';
    }
  }
  return true;
}

export function playTile(round, index) {
  round.reaction = null;
  if (!Number.isInteger(index) || roundWon(round)) return false;
  if (storyGames[round.kind]) return storyGames[round.kind].play(round, index);
  if (round.kind === 'match') return selectPiece(round, index);
  if (round.kind === 'pairs') return flipCard(round, index);
  return repeatNote(round, index);
}

export function songLight(round) {
  return round.flash !== null && round.flash >= 0 && round.flash % 2 === 0
    ? round.sequence[round.flash / 2] : null;
}

export function nextBeat(round) {
  if (roundWon(round)) return 0;
  if (storyGames[round.kind]) return storyGames[round.kind].delay?.(round) ?? 0;
  if (round.kind === 'match' && round.preview) return 300;
  if (round.kind === 'pairs' && round.open.length === 2) return 950;
  if (round.kind === 'song' && round.flash !== null) return songLight(round) === null ? 250 : 650;
  return 0;
}

export function advanceRound(round) {
  if (storyGames[round.kind]) {
    if (nextBeat(round)) storyGames[round.kind].advance(round);
    return;
  }
  if (round.kind === 'match' && round.preview) settleBoard(round);
  if (round.kind === 'pairs' && round.open.length === 2) round.open = [];
  if (round.kind === 'song' && round.flash !== null) {
    round.flash++;
    if (round.flash >= (FIRST_SEQUENCE + round.level) * 2) {
      round.flash = null;
      round.ready = true;
      round.message = 'Твой ход! Повтори за мной.';
    }
  }
}

export function progress(round) {
  if (storyGames[round.kind]) return storyGames[round.kind].progress(round);
  if (round.kind === 'match') return [round.score, MATCH_GOAL];
  if (round.kind === 'pairs') return [round.matched.length / 2, PAIRS_GOAL];
  return [round.level, SONG_ROUNDS];
}

export function roundWon(round) {
  const [value, goal] = progress(round);
  return value >= goal;
}
