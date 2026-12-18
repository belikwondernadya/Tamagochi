import { scenes } from './stories.mjs';
import { done } from './game.mjs?v=cottage3';

const art = new URL('./art/', import.meta.url);
const pixel = new URL('../assets/pixel/', import.meta.url);
export const image = (name, cls = '') => `<img alt="" draggable="false" class="${cls}" src="${art}${name}.svg">`;
const layers = names => names.split(' ').map(name => image(name)).join('');
const group = (cls, names) => `<span class="layers ${cls}">${layers(names)}</span>`;
const bird = group('bird', 'SparrowFeet SparrowTail SparrowBody SparrowFace SparrowWing');
const chair = group('chair', 'OakFeet Backrest FarArm ChairBase SeatCushion NearArm');
export const scarf = group('scarf', 'FringedEnds Vector MintStripes1 Vector1');
export const icons = {
  bird, scarf, rug: image('mat'), breakfast: image('breakfast'), flower: image('bloom'),
  song: bird, seek: image('Yarn'), rest: image('Moon'),
};

const sheets = ['01-moods', '02-food', '03-play-sleep', '04-home-trick'];
const poses = ['idle', 'hungry', 'bored', 'tired', 'anticipate', 'apple', 'porridge', 'cookie',
  'full', 'play', 'fall-asleep', 'sleep', 'wake', 'flower', 'rug', 'trick'];
const durations = [4.8, 1.6, 2.4, 2, .8, 1.2, 1.6, 1.2, 1.2, .8, 1.6, 3.2, 1.6, 1.6, 1.6, 2];

export function cat(pose = 'idle', x = 70, y = 280, size = 250) {
  const i = poses.indexOf(pose);
  const sheet = sheets[Math.floor(i / 4)];
  return `<span aria-hidden="true" class="cat ${pose}" style="left:${x}px;top:${y}px;width:${size}px;
    --sheet:url(${pixel}storyboards/${sheet}.png);--row:${i % 4 * 100 / 3}%;--speed:${durations[i]}s">
    ${pose === 'idle' ? group('hearts', 'heart heart2 star star2') : ''}
  </span>`;
}

export function petReaction(mood) {
  const effect = mood === 'happy' ? layers('heart heart2 star star2') : '<i class="teardrop"></i>';
  return `<span class="pet-reaction ${mood}">${effect}</span>`;
}

export function box() {
  return `${image('boxShadow', 'box-shadow')}<div class="layers box">
    ${layers('BackLip EmptyInterior LeftOpenFlap RightOpenFlap')}
    <span class="peek">${cat('anticipate', 0, 0, 150)}</span>
    ${layers('RightWall FrontWall PackingTape')}
  </div>`;
}

export function background(type = 'room') {
  return `<div aria-hidden="true" class="background ${type}"><div class="${type === 'kitchen' ? '' : 'floorboards'}">${type === 'kitchen' ? '' : '<span></span>'.repeat(7)}</div><i></i></div>`;
}

function plant(stage, pot) {
  return image(stage, 'plant ' + pot);
}

export function decorIcon(id, cls = '') {
  const icon = { flower: 'Flower', rug: 'Rug', clock: 'Clock' }[id];
  return icon ? image(icon, cls) :
    `<img alt="" draggable="false" class="${cls}" src="${pixel}ui/${id}-card.png">`;
}

export function decor(game, scene = 'home', purchased) {
  const owned = game.pet.owned;
  let html = '<div class="furnishings" aria-hidden="true">';
  for (const id of ['wallpaper', 'woodland', 'clock', 'lamp', 'rug', 'flower']) {
    if (!owned.includes(id)) continue;
    // The reaction sprite already includes the new rug or flower.
    if (purchased === id && (id === 'rug' || id === 'flower')) continue;
    const cls = 'owned-' + id + (id === purchased ? ' just-bought' : '');
    html += id === 'wallpaper' || id === 'woodland'
      ? `<img alt="" class="${cls}" src="${pixel}ui/${id}-${scene}.png">`
      : decorIcon(id, cls);
  }
  if (done(game, 'flower')) html += plant('bloom', game.pot);
  return html + '</div>';
}

function birds(count) {
  return count ? `<span class="birds n${count}">${bird.repeat(count)}</span>` : '';
}

export function illustration(game, id) {
  const scene = scenes[id];
  const key = scene.quest;
  const hasMat = ['soft', 'nap', 'asleep', 'rested'].includes(id) ||
    ['breakfast', 'flower', 'rest', 'seek'].includes(key);
  const hidden = ['yarn', 'pull'].includes(id);
  const atWindow = ['guest', 'feather', 'sprout', 'chirp', 'bloom'].includes(id) || key === 'breakfast';
  const withFriend = ['friends', 'choir', 'duet', 'concert'].includes(id);
  const hanging = ['breakfast', 'flower'].includes(key) || id === 'hung';
  const sleeping = key === 'rest';
  let html = hidden ? image('Yarn', 'hidden-yarn') : '';
  html += chair;
  if (hasMat) html += image('carpet', 'carpet');
  if (hanging || sleeping) html += `<span class="drape ${sleeping ? 'low' : ''} ${game.color}">${scarf}</span>`;
  html += cat(...scene.cat);
  if (id === 'gift') html += `<span class="drape gift ${game.color}">${scarf}</span>`;
  html += birds(withFriend ? 2 : atWindow ? 1 : 0);
  if (key === 'flower') {
    const step = Number(scene.step.split(' ')[1]);
    if (step === 1) html += image('star', 'glint');
    else if (step === 2) html += plant('seed', 'window') + plant('seed', 'shelf');
    else html += plant(step < 4 ? 'seed' : step < 8 ? 'sprout' : step < 9 ? 'bud' : 'bloom', game.pot);
  }
  if (id === 'grains') html += '<span class="grains">•• •••</span>';
  return `<div class="illustration" aria-hidden="true">${html}</div>`;
}

export function portrait(game, groupPhoto) {
  return `<div class="photo" aria-hidden="true">
    ${chair}${image('carpet', 'carpet')}<span class="drape ${game.color}">${scarf}</span>
    ${cat('idle', groupPhoto ? 68 : 99, 82, 196)}
    ${birds(groupPhoto ? 2 : 1)}${plant('bloom', game.pot)}
    ${groupPhoto ? image('Yarn', 'ball') : ''}
  </div>`;
}
