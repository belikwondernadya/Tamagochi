#!/bin/zsh
set -eu
cd "${0:A:h}"
url=http://127.0.0.1:8765/local/
if /usr/bin/curl -fsS --max-time 2 "$url" 2>/dev/null | /usr/bin/grep -q '<title>Мой Пиксель</title>'; then
  /usr/bin/open "$url"
  exit 0
fi
echo "Игра будет доступна по адресу $url"
echo "Чтобы остановить игру, нажмите Ctrl+C."
python3 -m http.server 8765 --bind 127.0.0.1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..50}; do
  if /usr/bin/curl -fsS --max-time 1 "$url" 2>/dev/null | /usr/bin/grep -q '<title>Мой Пиксель</title>'; then
    /usr/bin/open "$url"
    wait "$server"
    exit
  fi
  sleep 0.2
done
echo "Не удалось запустить игру на порту 8765."
exit 1
