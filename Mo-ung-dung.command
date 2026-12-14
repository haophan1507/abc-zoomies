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
  stop "Cần cài Node 24: https://nodejs.org"
fi

echo "Đừng đóng cửa sổ này khi đang dùng ứng dụng."
echo

if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "Đang cài các gói cần thiết (lần đầu có thể mất vài phút)…"
  npm install || stop "Cài gói bị lỗi. Xem dòng lỗi ở trên rồi thử lại."
fi

# Ctrl+C or a stop signal (130, 143) is a normal way to close the app.
npm run app
code=$?
if [ $code -ne 0 ] && [ $code -ne 130 ] && [ $code -ne 143 ]; then
  stop "Ứng dụng đã dừng vì lỗi. Xem dòng lỗi ở trên."
fi
