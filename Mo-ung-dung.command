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

# A merge left half done (a git pull or stash pop typed by hand) may break the code: say so in plain
# words, then try to start anyway, since the app's own update ends such a merge (keeping a copy of
# every change first). No git, or not a git folder: nothing to check.
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  merged=$(git diff --name-only --diff-filter=U 2>/dev/null)
  [ -z "$merged" ] && merged=$(git grep -l -I --full-name -e '^<<<<<<< ' -- src app scripts 2>/dev/null)
  if [ -n "$merged" ]; then
    echo "Mã của ứng dụng trên máy này đang dở một lần gộp chưa xong, nên ứng dụng có thể không mở được."
    echo "File bị dở:"
    echo "$merged" | head -n 3 | sed 's/^/    /'
    [ "$(echo "$merged" | wc -l)" -gt 3 ] && echo "    và các file khác"
    echo
    echo "Ứng dụng sẽ thử mở. Mở được thì vào Cài đặt, bấm 'Cập nhật ứng dụng' rồi chọn"
    echo "'Bỏ sửa đổi và cập nhật': các sửa đổi được cất lại trên máy trước khi bỏ."
    echo "Không mở được thì nhờ người đã cài máy này giúp; đừng tự gõ lệnh git."
    echo "(Dành cho người cài máy: chép riêng các file bài đã sửa trước khi gỡ lần gộp dở;"
    echo " đừng dùng git reset --hard, lệnh đó bỏ cả lời đã sửa của các bài có sẵn.)"
    echo
    read -n 1 -s -r -p "Bấm một phím để thử mở ứng dụng."
    echo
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

# ABC_DEV=1: the page comes through Vite inside the server, so a change to it shows at once. The server exits with
# 75 to be started again (Claude changed the code it runs). Ctrl+C or a stop signal (130, 143) is a normal way to
# close the app. Any other stop while a change of Claude waits for a decision: that change is put back
# (scripts/claude/rescue.mjs says so in plain words) and the app started again, once.
# All of it in one function, read whole before it runs: an update may replace this file while the app runs.
run_app() {
  export ABC_DEV=1
  rescued=
  while :; do
    npm run app
    code=$?
    if [ $code -eq 75 ]; then
      rescued=
      echo
      echo "Đang khởi động lại ứng dụng…"
      continue
    fi
    [ $code -eq 0 ] || [ $code -eq 130 ] || [ $code -eq 143 ] && break
    if [ -z "$rescued" ] && node scripts/claude/rescue.mjs --check >/dev/null 2>&1; then
      rescued=1
      echo
      node scripts/claude/rescue.mjs && continue
    fi
    break
  done
  if [ $code -ne 0 ] && [ $code -ne 130 ] && [ $code -ne 143 ]; then
    stop "Ứng dụng đã dừng vì lỗi. Xem dòng lỗi ở trên."
  fi
  exit 0
}
run_app
