@echo off
rem Double-click to open the app: go to dancing-abc\ next to this file, check node, install the
rem packages when needed, start the server. Saved as UTF-8 without BOM, CRLF (.gitattributes).
chcp 65001 >nul
rem pushd, not cd: it also works from a network folder (\\server\share), on a drive letter of its own
pushd "%~dp0dancing-abc"
if errorlevel 1 goto :nofolder

where node >nul 2>nul
if errorlevel 1 goto :nonode
set "NODE_MAJOR="
for /f %%v in ('node -p "parseInt(process.versions.node)"') do set "NODE_MAJOR=%%v"
if not defined NODE_MAJOR goto :nonode
if %NODE_MAJOR% LSS 24 goto :nonode

echo Đừng đóng cửa sổ này khi đang dùng ứng dụng.
echo.

rem Exit code 1: node_modules is missing, or package-lock.json changed since the last install.
node -e "const fs=require('fs'),st=(p)=>fs.statSync(p,{throwIfNoEntry:false}),lock=st('package-lock.json'),done=st('node_modules/.package-lock.json');process.exit(!done||(lock&&lock.mtimeMs>done.mtimeMs)?1:0)"
if not errorlevel 1 goto :run

rem One install at a time: app\data\install.lock is held while npm install runs. A second window
rem waits for it; a lock older than 15 minutes is left from a window closed in the middle.
if not exist "app\data" mkdir "app\data"
set "WAITED="
:lock
mkdir "app\data\install.lock" 2>nul
if not errorlevel 1 goto :locked
node -e "const st=require('fs').statSync('app/data/install.lock',{throwIfNoEntry:false});process.exit(st&&Date.now()-st.mtimeMs<15*60e3?1:0)"
if not errorlevel 1 (
  rmdir "app\data\install.lock" 2>nul
  goto :lock
)
if not defined WAITED echo Đang cài ở cửa sổ khác, đợi cửa sổ đó xong.
set "WAITED=1"
ping -n 3 127.0.0.1 >nul
goto :lock

:locked
rem The other window's install may be all this one needed.
node -e "const fs=require('fs'),st=(p)=>fs.statSync(p,{throwIfNoEntry:false}),lock=st('package-lock.json'),done=st('node_modules/.package-lock.json');process.exit(!done||(lock&&lock.mtimeMs>done.mtimeMs)?1:0)"
if not errorlevel 1 goto :unlock
echo Đang cài các gói cần thiết, lần đầu có thể mất vài phút…
call npm install
if errorlevel 1 (
  rmdir "app\data\install.lock" 2>nul
  goto :installfailed
)
:unlock
rmdir "app\data\install.lock" 2>nul

:run
rem cmd reads a batch file a line at a time from where it left off, and an update from the
rem Settings page may replace this file while the app runs: what comes after the app is read
rem now, as one block, where !CODE! is read when its line runs.
rem A normal stop: 130 (Ctrl+C) and 143 (stop signal) from the server, and Windows' own code for
rem Ctrl+C or a closed window, 0xC000013A (-1073741510, or 3221225786 read unsigned).
setlocal EnableDelayedExpansion
(
  call npm run app
  set "CODE=!errorlevel!"
  if "!CODE!"=="0" exit /b 0
  if "!CODE!"=="130" exit /b 0
  if "!CODE!"=="143" exit /b 0
  if "!CODE!"=="-1073741510" exit /b 0
  if "!CODE!"=="3221225786" exit /b 0
  echo Ứng dụng đã dừng vì lỗi. Xem dòng lỗi ở trên.
  pause
  exit /b 1
)

:nofolder
echo Không thấy thư mục dancing-abc cạnh file này.
pause
exit /b 1

:nonode
echo Cần cài Node bản 24. Cách cài: bấm nút Start, gõ PowerShell rồi bấm Enter;
echo trong cửa sổ hiện ra gõ dòng sau rồi bấm Enter, đợi cài xong:
echo     winget install OpenJS.NodeJS.24
echo Sau đó đóng cửa sổ này và bấm đúp lại file Mo-ung-dung.bat.
pause
exit /b 1

:installfailed
echo Cài gói bị lỗi. Xem dòng lỗi ở trên rồi thử lại.
pause
exit /b 1
