@echo off
rem Double-click to open the app: go to dancing-abc\ next to this file, check node, install the
rem packages when needed, start the server. Saved as UTF-8 without BOM, CRLF (.gitattributes).
chcp 65001 >nul
cd /d "%~dp0dancing-abc"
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
echo Đang cài các gói cần thiết, lần đầu có thể mất vài phút…
call npm install
if errorlevel 1 goto :installfailed

:run
call npm run app
if errorlevel 1 goto :appfailed
exit /b 0

:nofolder
echo Không thấy thư mục dancing-abc cạnh file này.
pause
exit /b 1

:nonode
echo Cần cài Node 24: https://nodejs.org
pause
exit /b 1

:installfailed
echo Cài gói bị lỗi. Xem dòng lỗi ở trên rồi thử lại.
pause
exit /b 1

:appfailed
echo Ứng dụng đã dừng vì lỗi. Xem dòng lỗi ở trên.
pause
exit /b 1
