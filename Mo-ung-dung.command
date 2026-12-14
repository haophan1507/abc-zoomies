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

# A merge left half done (a git pull or stash pop typed by hand) breaks the code: say so in plain
# words instead of a stack trace. No git, or not a git folder: nothing to check.
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  merged=$(git diff --name-only --diff-filter=U 2>/dev/null)
  [ -z "$merged" ] && merged=$(git grep -l -I --full-name -e '^<<<<<<< ' -- src app scripts 2>/dev/null)
  if [ -n "$merged" ]; then
    echo "Mã của ứng dụng trên máy này đang dở một lần gộp chưa xong, nên ứng dụng không mở được."
    echo "File bị dở:"
    echo "$merged" | head -n 3 | sed 's/^/    /'
    [ "$(echo "$merged" | wc -l)" -gt 3 ] && echo "    và các file khác"
    echo
    echo "Có hai cách:"
    echo "1. Bỏ hết những chỗ đã sửa trong mã: mở cửa sổ Terminal ở thư mục dự án,"
    echo "   là thư mục có file Mo-ung-dung.command, gõ dòng sau rồi bấm Enter:"
    echo "       git reset --hard origin/main"
    echo "   Lệnh này bỏ mọi chỗ đã sửa trong các file của dự án, kể cả lời đã sửa của các bài có sẵn;"
    echo "   video, bài mới thêm và dữ liệu của ứng dụng vẫn còn."
    echo "2. Hoặc nhờ người đã cài máy này giúp."
    stop "Ứng dụng chưa được mở."
  fi
fi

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
