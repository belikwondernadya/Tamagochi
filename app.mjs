import { openAccountGame } from './account-game.mjs?v=pages1';
import { paletteAt } from './day.mjs?v=pages1';
import { mountGame } from './local/app.mjs?v=pages1';
import { background, cat, image } from './local/art.mjs?v=pages1';

const root = document.querySelector('#game');
const login = document.querySelector('#telegram-login');
const retry = document.querySelector('#retry-cloud');
const status = document.querySelector('#account-status');
const warning = document.querySelector('#warning');
const mini = window.Telegram?.WebApp;
const insideBot = !!mini?.initData || /(?:^#|&)tgWebApp(?:Data|Version)=/.test(location.hash);

root.dataset.palette = paletteAt(Date.now());
root.insertAdjacentHTML('afterbegin', background() + image('shadow', 'shadow') + cat());

function notice(message) {
  warning.textContent = message;
  warning.hidden = !message;
}

function failed(message) {
  status.textContent = message;
  login.hidden = true;
  retry.hidden = false;
  retry.onclick = () => location.reload();
}

async function initializeAuth() {
  if (insideBot) {
    mini?.ready();
    mini?.expand();
    if (!mini?.initData) return failed('Открой игру заново из меню бота.');
  }
  const { auth, telegramSignIn, popupLogin, accountRequests } = await import('./account-auth.mjs');
  const { data: { session } } = await auth.getSession();
  const expected = insideBot ? String(mini.initDataUnsafe?.user?.id || '') : null;
  const stored = session?.user?.app_metadata?.telegram_id;
  if (session && (!stored || (insideBot && stored !== expected))) {
    const { error } = await auth.signOut({ scope: 'local' });
    if (error) throw error;
  }
  if (insideBot && (!stored || stored !== expected)) {
    await telegramSignIn({ initData: mini.initData });
  }

  login.onclick = () => {
    popupLogin().catch(error => { status.textContent = error.message; });
  };
  async function logout() {
    const { error } = await auth.signOut({ scope: 'local' });
    if (error) notice('Не удалось выйти из аккаунта.');
  }

  async function open(id) {
    try {
      const sync = await openAccountGame(accountRequests(id), notice, (game, options) =>
        mountGame(game, { ...options, logout: insideBot ? undefined : logout }));
      const refresh = () => { if (!document.hidden) void sync(); };
      setInterval(refresh, 15000);
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('online', refresh);
    } catch {
      failed('Не удалось загрузить питомца. Проверь подключение и повтори вход.');
    }
  }

  let accountId;
  auth.onAuthStateChange((_event, current) => {
    const user = current?.user;
    const verified = user?.app_metadata?.telegram_id;
    const id = verified && (!insideBot || verified === expected) ? user.id : null;
    if (accountId && id !== accountId) return location.reload();
    if (id === accountId) return;
    accountId = id;
    if (!id && insideBot) return failed('Не удалось подтвердить вход. Открой игру из меню бота.');
    login.hidden = !!id;
    status.textContent = id ? 'Загружаем питомца…' : 'Войди, чтобы играть с одним питомцем на телефоне и компьютере.';
    if (id) setTimeout(() => open(id), 0);
  });
}

initializeAuth().catch(() => failed('Не удалось войти через Telegram. Проверь подключение и попробуй снова.'));
