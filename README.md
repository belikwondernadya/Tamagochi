# Мой Пиксель

[Играть в браузере](https://belikwondernadya.github.io/Tamagochi/)

Мобильное веб-приложение по макетам Figma. Внизу три вкладки — «Пиксель», «Кладовая» и «Домик». На первом экране можно играть, уложить питомца спать, открыть дневник и показать трюк после трёх игр. В кладовой можно выбрать угощение, а в домике — купить декор за листочки. Пиксельный персонаж, интерьеры и элементы интерфейса хранятся в `assets/pixel`.

Запустите локальный просмотр из папки проекта:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Опубликованная игра входит в Supabase через Edge Function `telegram-auth`. В боте она проверяет подписанные данные запуска, на сайте — ID-токен из окна Telegram Login. Обе проверки используют числовой Telegram ID. Игра получает сессию через `verifyOtp`. Состояние хранится в `account_pet_saves`, запись выполняет `save_account_pet` с проверкой владельца и версии.

В BotFather для Login Widget зарегистрируйте Redirect URI `https://belikwondernadya.github.io/Tamagochi/` и Trusted Origin `https://belikwondernadya.github.io`. Алгоритм RS256 или ES256, кнопка меню открывает URL игры. Для локального игрового теста используется опубликованный origin для авторизации.

Проверки: `node tests/pet.test.mjs`, `node tests/day.test.mjs`, `node tests/telegram.test.mjs`.

Перед повторным деплоем функции создайте рядом с `index.ts` локальный файл `telegram-public-key.mjs` со строкой `export default "ПУБЛИЧНЫЙ_КЛЮЧ_В_HEX";`. Используйте production Ed25519 public key из раздела [Validating data for Third-Party Use](https://core.telegram.org/bots/webapps#validating-data-for-third-party-use). Включите этот файл в пакет Edge Function.
