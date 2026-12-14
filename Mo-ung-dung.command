#!/bin/bash
# Double-click in Finder to open the app. Finder starts this with the home folder as the working
# folder and maybe a bare PATH, so: go to dancing-abc/ next to this file, and find node where
# Homebrew, the official installer, fnm, Volta and nvm put it (a version manager's default first).

cd "$(dirname "$0")/dancing-abc" || exit 1

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for dir in "$HOME/.volta/bin" "$HOME/Library/Application Support/fnm/aliases/default/bin" \
  "$HOME/.local/share/fnm/aliases/default/bin" "${FNM_DIR:-/nonexistent}/aliases/default/bin"; do
  [ -d "$dir" ] && PATH="$dir:$PATH"
done
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
  nvm use default >/dev/null 2>&1
fi

stop() {
  echo
  echo "$1"
  read -n 1 -s -r -p "Bấm một phím để đóng."
  echo
  exit 1
}

major=$(node -p 'parseInt(process.versions.node)' 2>/dev/null)
if ! [ "$major" -ge 24 ] 2>/dev/null; then
  stop "Cần cài Node 24: tải file .pkg ở https://nodejs.org/download/release/latest-v24.x/ rồi cài."
fi

echo "Đừng đóng cửa sổ này khi đang dùng ứng dụng."
echo

needs_install() {
  [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]
}

if needs_install; then
  # One install at a time: app/data/install.lock is held while npm install runs. A second window
  # waits for it; a lock older than 15 minutes is left from a window closed in the middle.
  lock=app/data/install.lock
  mkdir -p app/data
  waited=
  until mkdir "$lock" 2>/dev/null; do
    if [ -n "$(find "$lock" -maxdepth 0 -mmin +15 2>/dev/null)" ]; then
      rmdir "$lock" 2>/dev/null
      continue
    fi
    [ -z "$waited" ] && echo "Đang cài ở cửa sổ khác, đợi cửa sổ đó xong."
    waited=1
    sleep 2
  done
  trap 'rmdir "$lock" 2>/dev/null' EXIT
  trap 'exit 1' INT TERM HUP
  # the other window's install may be all this one needed
  if needs_install; then
    echo "Đang cài các gói cần thiết (lần đầu có thể mất vài phút)…"
    npm install || stop "Cài gói bị lỗi. Xem dòng lỗi ở trên rồi thử lại."
  fi
  rmdir "$lock" 2>/dev/null
  trap - EXIT INT TERM HUP
fi

# Ctrl+C or a stop signal (130, 143) is a normal way to close the app.
npm run app
code=$?
if [ $code -ne 0 ] && [ $code -ne 130 ] && [ $code -ne 143 ]; then
  stop "Ứng dụng đã dừng vì lỗi. Xem dòng lỗi ở trên."
fi
