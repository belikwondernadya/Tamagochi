import { chair, icons, image } from './art.mjs?v=daily8';

const tile = (i, label, content, cls = '', disabled = false) =>
  `<button type="button" class="${cls}" data-cmd="mini:${i}" aria-label="${label}" aria-disabled="${disabled}">${content}</button>`;
const location = (i, columns) => `Ряд ${Math.floor(i / columns) + 1}, место ${i % columns + 1}`;
const sample = (label, content) => `<span class="game-sample" role="img" aria-label="Образец. ${label}">${content}</span>`;

const trinkets = [['heart','сердечко'], ['Leaf','листик'], ['PrizeStar','звезда'], ['Moon','луна'], ['Yarn','клубок']];
const birdLabel = id => `Клюв ${id % 2 ? 'вправо' : 'влево'}, ${trinkets[id >> 1][1]}`;
const birdIcon = id => `<span class="guest-bird ${id % 2 ? 'right' : ''}">${icons.bird}${image(trinkets[id >> 1][0])}</span>`;
function bird(r) {
  return sample(birdLabel(r.target), birdIcon(r.target)) + r.birds.map((id, i) =>
    tile(i, birdLabel(id), birdIcon(id), r.caught === i ? 'found' : '', r.caught !== null)).join('');
}

function scarf(r) {
  const gap = r.gaps[r.score];
  const pattern = r.pattern.map((color, i) => {
    const missing = r.gaps.indexOf(i) >= r.score;
    const cls = i === gap ? 'needle' : missing ? 'missing' : 'yarn-' + color;
    const stitch = missing ? (i === gap ? '?' : '') : image(trinkets[color][0]);
    return `<span class="${cls}">${stitch}</span>`;
  }).join('');
  const choices = [0,1,2].map(i =>
    tile(i, 'Нить с узором «' + trinkets[i][1] + '»', image('Yarn') + image(trinkets[i][0]), 'yarn-' + i)).join('');
  const mirror = gap + 6 - 2 * (gap % 7);
  const clue = gap === undefined ? '' : `Узор слева от пропуска — ${trinkets[r.pattern[mirror]][1]}`;
  return `<div class="knitting" role="img" aria-label="${clue}">${pattern}</div>${choices}`;
}

function rug(r) {
  return r.board.map((item, i) => {
    const here = i === r.pos;
    const star = item === '*' && !r.collected.includes(i);
    const near = Math.abs(i % 5 - r.pos % 5) + Math.abs(Math.floor(i / 5) - Math.floor(r.pos / 5)) === 1;
    const cls = here ? 'kitten' : item === '#' ? 'blocked' : item === 'X' ? 'bed' : star ? 'treasure' : 'floor';
    const name = { kitten:'Пиксель', blocked:'Кресло', bed:'Коврик', treasure:'Звезда', floor:'Пол' }[cls];
    const icon = here ? '<span class="kitten-face"></span>' : item === '#' ? chair : item === 'X'
      ? image('Rug') : star ? image('PrizeStar') : '';
    return tile(i, location(i, 5) + '. ' + name, icon, cls + (near && item !== '#' ? ' near' : ''), here);
  }).join('');
}

const meals = { apple:['Apple','яблоко'], cookie:['Cookie','печенье'], porridge:['Porridge','каша'] };
const meal = id => image(meals[id][0]);
function breakfast(r) {
  const center = r.belt[1];
  const plates = r.belt.slice(0,3).map((id,i) =>
    `<span class="plate ${i === 1 ? 'center' : ''}">${meal(id)}</span>`).join('');
  const state = r.picked ? (center === r.target ? 'caught' : 'missed') : '';
  return sample(meals[r.target][1], meal(r.target)) +
    `<div class="delivery ${state}">${plates}</div>
    <div class="basket">${Array.from({ length: 4 }, (_, i) =>
      `<span>${i < r.score ? meal(r.target) : ''}</span>`).join('')}</div>` +
    tile(0, 'Поймать. В центре ' + meals[center][1], 'Поймать', 'gold', r.picked);
}

const drop = '<svg class="drop" viewBox="0 0 32 32"><path fill="#56cfff" stroke="#22648d" stroke-width="2" d="M16 2Q5 15 5 20a11 11 0 0 0 22 0Q27 15 16 2Z"/><path fill="none" stroke="white" stroke-width="3" d="M10 19q-1 5 4 6"/></svg>';
function flower(r) {
  return r.pipes.map((ports, i) => {
    if (!ports) return '<span class="garden-rock">' + image('Leaf') + '</span>';
    const wet = r.wet.includes(i);
    const ends = ['вверх','вправо','вниз','влево'].filter((_, bit) => ports & (1 << bit));
    const label = i === 0 ? 'Капля' : i === 15 ? 'Росток' : (wet ? 'Вода' : 'Трубка');
    const [a, b = '40 40'] = ['40 -1','81 40','40 81','-1 40'].filter((_, bit) => ports & (1 << bit));
    const line = `M${a} L40 40 L${b}`;
    const pipe = `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="${line}"/><path d="${line}"/></svg>`;
    const cap = i === 0 ? drop : i === 15 ? image('sprout') : '';
    return tile(i, location(i, 4) + '. ' + label + ', ' + ends.join(' и '), pipe + cap, wet ? 'wet' : '', i === 15 || r.fixed.includes(i));
  }).join('');
}

export const boards = { bird, scarf, rug, breakfast, flower };
