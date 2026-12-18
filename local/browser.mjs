import { mountGame } from './app.mjs?v=pages1';
import { SAVE, restore, start } from './game.mjs?v=cottage3';

const warning = document.querySelector('#warning');
let storage = true;
let lastSave;
let g;
try {
  lastSave = localStorage.getItem(SAVE);
  g = lastSave ? restore(lastSave, Date.now()) : start(Date.now());
} catch {
  g = start(Date.now());
  memoryOnly();
}
function memoryOnly() {
  storage = false;
  warning.textContent = 'Хранилище недоступно. Прогресс останется только до закрытия страницы.';
  warning.hidden = false;
}
function save(g) {
  if (!storage) return;
  try {
    // A background tab must not undo newer progress when it closes.
    if (localStorage.getItem(SAVE) !== lastSave) return;
    lastSave = JSON.stringify(g);
    localStorage.setItem(SAVE, lastSave);
  }
  catch { memoryOnly(); }
}

const first = new URLSearchParams(location.search).has('first') && !g.met;
const replace = mountGame(g, { first, persist: save });
window.addEventListener('storage', event => {
  if (event.key !== SAVE || !storage || event.newValue === lastSave) return;
  try {
    lastSave = event.newValue;
    replace(lastSave ? restore(lastSave, Date.now()) : start(Date.now()));
  } catch { memoryOnly(); }
});
