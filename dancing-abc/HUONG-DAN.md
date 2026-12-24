# Video chữ cái (Remotion)

Dự án làm video chữ cái cho trẻ nhỏ. Mỗi video = một **dạng video** + một **kịch bản** + một **bộ chữ**.

- **Dạng video** (format): một kiểu video, ví dụ bài hát A→Z. Hiện có một dạng: `song`.
- **Kịch bản** (script): một file JSON mô tả một video của dạng đó. Với bài hát, đó là bản đồ bài hát.
- **Bộ chữ** (set): 26 nhân vật chữ cái cùng nền của chúng. Hiện có 23 bộ.

## Ứng dụng web
Làm video từ trình duyệt, không cần gõ lệnh. Cách cài, mở và dùng từng trang cho người không biết code: [`../HUONG-DAN-SU-DUNG.md`](../HUONG-DAN-SU-DUNG.md) (ở gốc kho mã, cạnh hai file bấm đúp). Danh sách chạy thử lần đầu trên Windows: [`app/NGHIEM-THU-WINDOWS.md`](app/NGHIEM-THU-WINDOWS.md).

Cho người sửa code:
- `Mo-ung-dung.command` (macOS) và `Mo-ung-dung.bat` (Windows, lưu UTF-8 không BOM, CRLF) kiểm Node (cần bản 24 trở lên; thiếu thì báo "Cần cài Node 24" và dừng), tự chạy `npm install` khi chưa có `node_modules` hoặc `package-lock.json` đã đổi (mỗi lúc một cửa sổ cài, giữ khoá `app/data/install.lock`; khoá quá 15 phút coi là bỏ dở), rồi chạy `npm run app`: trang mở ở `http://127.0.0.1:4173` (cổng bận thì 4174, 4175…).
- Bấm đúp lần nữa khi ứng dụng đang chạy thì chỉ mở lại trang, không chạy thêm máy chủ thứ hai.
- Cập nhật trong trang Cài đặt (`app/server/update.ts`, `changes.ts`): `git fetch`, rồi khi không có việc đang chạy hoặc chờ và mọi việc ghi của ứng dụng đã dừng: cất vào `app/data/kept/<giờ>/` những gì của máy mà bản mới đụng tới (bài đã sửa hay nhập lại mà bản mới cũng đổi; file riêng của máy nằm đúng chỗ bản mới thêm file, như một bài cùng tên), ghi danh sách đó (`pending.json`) trước khi đụng tới file nào, `git merge --ff-only`, trả lại từng bài, rồi `npm install`. Các file của một bài (bản đồ và `FormatCli.scriptFiles`: tiếng, lời, bản nghe) đi cùng nhau và không bao giờ bị hỏi như "file mã". Máy chủ bị tắt giữa chừng thì lần mở sau làm nốt; việc trả lại chỉ ghi đè lên thứ mà chính lần cập nhật có thể để lại (không có gì, bản đã cất, bản cũ hay bản mới của git), không bao giờ lên một file lưu sau đó. Sửa đổi mã khác thì hỏi trước khi bỏ (giữ một bản vá `changes.patch`). Các dòng báo cho người dùng nằm ở `app/data/update-notes.json` tới khi họ bấm "Đã đọc" (lần cập nhật sau chỉ thêm vào).

Dữ liệu riêng của máy nằm ở `dancing-abc/app/data/` (không vào git): cài đặt (số luồng, cổng), khoá và phiếu đăng nhập YouTube, hàng đợi và lịch sử việc, file nhạc vừa kéo thả (`inbox/`), video ghép (`compilations.json`; file của chúng là `out/ghep-…mp4`), `server.lock` (máy chủ đang chạy). Xoá thư mục này thì mất hàng đợi và cài đặt, không mất video hay bài đã nhập.

Ứng dụng chạy các lệnh `render` và `make` bên dưới với `--json`: mỗi dòng in ra là một JSON (bước, phần trăm, lời báo, file đã xong, dòng `done` cuối cùng; xem `scripts/lib/events.mjs`) thay cho chữ cho người đọc. Không có `--json` thì lệnh in như cũ.

"Ghép video dài" (`app/server/compilations.ts`) chạy `node scripts/join.mjs --json` với kế hoạch ghép đưa vào qua stdin (cách dùng ở đầu file): chỉ ffmpeg, không render lại; nối thẳng (không mã hoá lại) khi các video cùng thông số, không thì chuẩn hoá cỡ, tốc độ khung hình, tiếng và âm lượng.

## Cấu trúc
```
src/
  kit/                 đồ dùng chung, không biết về dạng video nào
    characters/        nhân vật: ảnh vẽ (sprite), vẽ bằng code (glyph), 3D (solid)
    fx/                pháo giấy, khói, sao, bóng đổ
    acts/              các màn diễn dùng lại được: một chữ lên sân khấu, nhóm nhảy, tiệc cuối, thẻ chữ, tiêu đề, băng báo lỗi
    scenery/           nơi chốn dùng chung cho mọi bộ chữ (8 nơi × ngày, hoàng hôn, đêm), vẽ bằng code
    Show.tsx           vỏ chung của một video: nền, đồng hồ phách, mờ dần ở cuối, tiếng
    motion poses moves stage word theme stageColor places SetContext types
  sets/                23 bộ chữ, mỗi bộ một thư mục
  formats/
    types.ts           hợp đồng của một dạng video
    registry.ts        danh sách các dạng (phần dựng hình)
    cliTypes.ts cli.ts hợp đồng và danh sách các dạng (phần dòng lệnh)
    song/              dạng bài hát A→Z
  tools/               đo font, bảng xem thử
  ui/                  các thành phần của trang (shadcn/ui), dùng chung cho app/web và màn hình soát của dạng
  Root.tsx             tự sinh danh sách video từ formats/registry
scripts/
  render.mjs make.mjs  lệnh chung cho mọi dạng
  song/                nhập bài, nối bài, xuất ảnh soát
  art/                 cắt ảnh nhân vật, đo font, bảng xem thử
  lib/                 đọc tuỳ chọn, cấu hình theo máy, dòng JSON của --json
app/
  server/              máy chủ của ứng dụng web (npm run app)
  web/                 trang (React, build bằng Vite vào web/dist/)
  data/                dữ liệu riêng của máy, không vào git
render.settings.mjs    thông số render dùng chung cho Studio và lệnh render
```

Hai luật cần giữ: `kit/` và `sets/` không dùng gì của `formats/`; dạng này không dùng code của dạng kia.

### Nối YouTube (làm một lần)

Ứng dụng gọi thẳng API của YouTube từ máy đang chạy, không có máy chủ nào khác. Cần hai thứ: một file khoá Google (người phụ trách dự án tạo một lần, dùng cho mọi máy) và **chủ kênh** đăng nhập một lần trên mỗi máy. Người được mời quản lý kênh trong YouTube Studio không đăng nhập thay được: YouTube không cho họ dùng API.

Tạo file khoá, ở [Google Cloud Console](https://console.cloud.google.com/) (tên mục trên trang có thể khác đôi chút):
1. Tạo một dự án mới.
2. **APIs & Services** → **Library**: tìm **YouTube Data API v3**, bấm **Enable**.
3. Mục **Google Auth Platform** (màn hình xin quyền): điền tên ứng dụng và email, kiểu người dùng chọn **External**. Không chọn Personal: kiểu đó chỉ cho chính tài khoản tạo dự án đăng nhập, và chọn rồi không đổi lại được.
4. Phần **Branding**: Google đòi trang chủ và trang chính sách bảo mật mới cho publish. Hai trang này ở nhánh `gh-pages` của kho mã (GitHub Pages): **Application home page** `https://haophan1507.github.io/abc-zoomies/`, **Application privacy policy link** `https://haophan1507.github.io/abc-zoomies/privacy.html`, **Authorized domains** `haophan1507.github.io`. Không tải logo lên (có logo thì phải chờ Google duyệt). Ô điều khoản để trống.
5. Ở phần **Audience**, bấm **Publish app** để trạng thái thành **In production**. Để ở Testing thì cứ 7 ngày chủ kênh phải đăng nhập lại. Không cần gửi xác minh.
6. Phần **Clients** → **Create client**, loại **Desktop app**, rồi tải file JSON về.

Chủ kênh đăng nhập, trên từng máy:
1. Vào **Cài đặt** → khối **YouTube** → **Chọn file khoá Google**, chọn file vừa tải.
2. Bấm **Đăng nhập Google**, rồi **Chép đường dẫn** và dán vào một cửa sổ ẩn danh, để tài khoản của chủ kênh không ở lại trong trình duyệt.
3. Chủ kênh tự gõ mật khẩu và xác minh hai bước (nhớ mang điện thoại), chọn đúng kênh. Nếu Google báo ứng dụng chưa được xác minh thì mở phần nâng cao để đi tiếp. Giữ nguyên dấu tích ở quyền YouTube và bấm đồng ý. Có 10 phút cho bước này.
4. Đóng cửa sổ ẩn danh, quay lại Cài đặt, xem đúng tên kênh rồi bấm **Đúng kênh này**.

Chủ kênh đang cho phép ứng dụng xem, tải lên và sửa video của kênh. Muốn thu lại thì bấm **Ngắt kết nối** trong Cài đặt, hoặc chủ kênh gỡ ứng dụng ở [trang kết nối của Tài khoản Google](https://myaccount.google.com/connections).

File khoá và phiếu đăng nhập nằm ở `app/data/google-client.json` và `app/data/youtube-token.json`, không vào git. Đừng gửi hai file đó vào kho mã hay khung chat. Code: `scripts/lib/youtube.mjs` (gọi API), `app/server/youtube.ts` (nối kênh); `npm run youtube:check` kiểm phần gọi API với một máy chủ Google giả, không cần mạng.

### Giao diện của trang (cho người viết code)

- **Bộ thành phần ở `src/ui/`** (shadcn/ui trên Radix, kiểu bằng Tailwind CSS 4). Danh sách và cách dùng từng thành phần ở đầu `src/ui/index.ts`; màu, bo góc, phông và vài luật cho cả trang (cỡ chữ gốc 17px, viền khi chọn bằng bàn phím) ở `src/ui/theme.css`. Trang không còn stylesheet nào khác: `app/web/src/index.css` chỉ nạp Tailwind (cả phần đặt lại kiểu, preflight) và `src/ui/theme.css`.
- **Một trang dùng bộ:** `import { Button, Section, Problem } from "@/ui"` (từ `app/web/src` lẫn `src/formats/<dạng>/review`); khung trang là `Page` trong `app/web/src/ui.tsx` (tên trang, nút bên phải, `sub` = dòng dưới tên, `stickyHead` = đầu trang luôn trong tầm nhìn), lúc đang tải dùng `PageLoading` hoặc `Skeleton`, lỗi dùng `Problem`, chỗ trống dùng `EmptyState`. Bố cục và khoảng cách viết bằng lớp Tailwind ngay trong trang; Nút nào bấm xong mà kết quả không hiện ngay chỗ bấm thì báo bằng `app/web/src/notify.ts`: `say` (xong), `sayQueued` (việc vừa vào hàng đợi), `sayProblem` (lỗi, khi `Problem` của trang có thể nằm ngoài tầm nhìn); việc kết thúc thì `App.tsx` tự báo. Một mẩu dùng từ hai chỗ trở lên thì đưa vào `src/ui/` và xuất ở `index.ts`. `src/ui/` không import gì từ `app/` hay `src/formats/`; video (`src/Root.tsx` và những gì nó dùng) không import `src/ui/` hay Tailwind.
- **Chữ trên trang không đổi** khi sửa giao diện: mọi nhãn, câu báo, tên nút giữ đúng từng chữ (`HUONG-DAN-SU-DUNG.md` trích chúng). Đổi giao diện thì so `innerText` của `main` trước và sau ở các trạng thái chính.
- **Thêm một thành phần shadcn:** `npx shadcn@4.24.1 add <tên>` ở `dancing-abc/` (theo `components.json`, file vào `src/ui/components/`), rồi chỉnh cho hợp màu và cỡ của ứng dụng, bỏ lớp `dark:` (chỉ có giao diện sáng), chữ tiếng Việt, và xuất nó từ `src/ui/index.ts` kèm một dòng chú thích; thêm nó vào trang mẫu.
- **Trang mẫu `#/ui`:** chạy `npm run app:dev` (cùng `npm run app`) rồi mở `#/ui`: mọi thành phần ở các trạng thái, Tab để thấy viền chọn. Không có trong bản build.

## Lệnh
| Lệnh | Việc |
|---|---|
| `npm run app` | mở ứng dụng web (như bấm đúp file mở ứng dụng); tự build trang khi chưa có hoặc đã cũ |
| `npm run app:build` | chỉ build trang (`app/web/dist/`); dùng để xem lỗi build |
| `npm run app:dev` | trang chạy với Vite, sửa code thấy ngay; cần `npm run app` chạy song song. Máy chủ in cổng khác 4173 thì chạy `APP_PORT=<cổng> npm run app:dev` |
| `npm run dev` | mở Remotion Studio |
| `npm run render -- <dạng> <kịch bản> [--set <bộ\|a,b\|all\|auto>] [--draft] [--new-only] [--concurrency <n>] [--json]` | render; ra `out/<dạng>-<kịch bản>-<bộ>[-draft].mp4` |
| `npm run thumbnail -- <dạng> <kịch bản> [--set <bộ\|a,b\|all>]` | chỉ làm ảnh bìa YouTube; ra `out/<dạng>-<kịch bản>-<bộ>.jpg` (3840×2160). Render bản 1080p thì tự có |
| `npm run make -- song <file.mp3> [--lyrics <lời.txt>] [--set …] [--final] [--concurrency <n>] [--json]` | nhập bài hát rồi render (bản nháp, trừ khi có `--final`) |
| `npm run song -- <file.mp3> [--lyrics …] [--id …] [--force]` | chỉ nhập bài hát |
| `npm run loop -- <songId>` | nối bài thành bản dài (bài riêng `-x2`; video thì dùng `--twice`) |
| `npm run song:stills -- <songId> <bộ> <biên đạo \| tuỳ chọn JSON> <thư mục> <mốc…>` | xuất ảnh của video bài hát tại vài thời điểm (tuỳ chọn JSON như `'{"choreo":"mix","scenes":{"letter":["balloon"]}}'`) |
| `npm run song:check [-- -v] [songId…]` | kiểm cách nhập bài (không nghe lại): bộ đọc lời trên các mẫu câu, rồi lập lại bản đồ của mỗi bài có lời và lời máy nghe trong `sets-src/songs/` và so với bản đồ đã soát tay (`-v`: liệt kê từng chỗ khác) |
| `npm run lint` | kiểm tra kiểu và lỗi code |
| `npm run measure`, `npm run sheets`, `npm run cut:set` | công cụ làm bộ chữ (xem mục "Bộ chữ") |

- `<kịch bản>` là tên một file trong thư mục kịch bản của dạng (bài hát: `src/formats/song/songs/`), hoặc đường dẫn tới một file `.json` bất kỳ.
- `--set` nhận một bộ, nhiều bộ cách nhau dấu phẩy, `all`, hoặc `auto` (mặc định: dự án tự chọn). Một bộ lỗi không làm dừng các bộ còn lại. `--new-only` bỏ qua những bộ đã có video.
- `--draft`: bản nháp 960×540, 15 hình/giây, nhanh hơn nhiều. Không có `--draft` là bản 1080p để đăng.
- `--concurrency <n>`: số luồng cho riêng lần render này, thay cho số đã đặt ở trang Cài đặt. `--json`: tiến độ dạng dòng JSON cho ứng dụng (mục "Ứng dụng web").
- Bản thử thứ hai (cho người viết code, chạy cạnh ứng dụng đang mở): `ABC_PORT=4181 ABC_DATA=/tmp/thu/data ABC_DIST=/tmp/thu/dist npm run app`. `ABC_PORT` là cổng (chỉ đúng cổng đó, không tự mở trình duyệt), `ABC_DATA` thay `app/data/` (khoá `server.lock`, hàng đợi, danh sách video, `originals/`, `inbox/`, `machine.json`; các việc render của bản thử dùng chung thư mục này), `ABC_DIST` thay `app/web/dist/`; đường dẫn tương đối tính từ `dancing-abc/`. Thư mục `out/` vẫn dùng chung. Trang chạy với Vite cho bản thử: `ABC_PORT=4181 npx vite app/web --port 5181`. Không có ba biến này thì ứng dụng chạy y như cũ.
- Gõ sai tên dạng, kịch bản, bộ chữ hay tuỳ chọn, gõ thừa một đối số, hoặc kịch bản có trường sai thì lệnh dừng ngay, trước khi render, và nói rõ chỗ sai.
- Đường dẫn file `.json` nên ghi đầy đủ (tuyệt đối): đường dẫn tương đối được tính từ thư mục `dancing-abc/`.

## Dạng bài hát (`song`)
Video chạy theo bài hát: mỗi câu hát là một cảnh. Kịch bản là **bản đồ bài hát** (`src/formats/song/songs/<songId>.json`): câu nào được hát lúc nào, thuộc chữ nào, từ nào.

Tuỳ chọn riêng của dạng: `--choreo <tên>` (bộ biên đạo) và `--allow-missing` (cho xuất 1080p dù bài không hát đủ 26 chữ). Các tuỳ chọn sau (`src/formats/song/options.ts`) không có thì video y như trước; trang hiện chúng dưới "Tuỳ chỉnh":
- `--scenes <loại:kiểu+kiểu,…>`: kiểu cảnh thay cho của bộ biên đạo ở những loại câu được nêu, ví dụ `--scenes letter:drop+balloon,group:circle` (nhiều kiểu thì xoay vòng như `mix`). Đếm ngược mở đầu trên trang là `intro:countdown`.
- `--place <plain|garden|beach|forest|snow|space|city|farm|undersea|desert|mountain|candy|castle|playground|rainbowSky|jungleRiver|circus|park|jungle|road|stars|party>`, `--time <day|sunset|night>`: nền thay cho `places` của bài (`plain` = nền riêng của bộ, bỏ cả nơi chốn của bài; chỉ có buổi thì mọi nơi của bài đổi sang buổi đó, bài không có nơi nào thì ở `park`). Mười sáu nơi đầu (từ `garden` tới `circus`) là nơi dùng chung (`src/kit/scenery/`: `places.ts` tên, `colors.ts` màu theo buổi, `Scenery.tsx` vẽ, `Backdrop.tsx` chọn giữa nền của bộ và nơi dùng chung) — mọi bộ chữ đứng được ở đó, mỗi nơi có ngày, hoàng hôn, đêm. Năm nơi sau chỉ bộ có `places.ts` (Zoomies) vẽ; bộ khác giữ nền riêng. `--place-cycle` ("Đổi nơi theo đoạn"): nền sang nơi kế tiếp mỗi khi bắt đầu một đoạn hát chung (`cyclePlaces` trong `options.ts`). Ảnh nhỏ của nơi: `public/choices/song/place-<id>.jpg`.
- `--no-word-card` (không thẻ từ, không hình của từ), `--no-strip` (không dải chữ A–Z), `--lyric-line` (câu đang hát ở cuối khung).
- `--mix-sets <bộ,bộ,…>`, `--mix-seed <số>` (trang hiện ở bước Bộ chữ khi chọn "Trộn bộ", `at: "set"`): chỉ dùng cho video có bộ `mix` (`src/sets/mixed.ts`); không có thì trộn mọi bộ đủ 26 chữ, hạt 0. Video bộ khác không giữ hai tuỳ chọn này.
- `--speed <0.85|1.15|1.25>` và `--twice` (trang hiện ở bước Bài hát, `at: "script"`): bài hát nhanh/chậm hơn (ffmpeg atempo, giữ cao độ) và/hoặc hai lượt. `--twice-text <again|sing-again|sing-with-me|one-two-three|none>` (trang: "Chữ giữa hai lượt") đổi dòng chữ hiện khi lượt hai bắt đầu (mặc định "One more time!"; `none` = không hiện). Lượt hai là buổi tối, kể cả khi video chọn `--place` (bản đồ biến thể ghi `secondAt`; chọn `--time` thì giữ buổi đó cả bài). Không tạo bài mới: lúc render, `scripts/lib/derive.mjs` làm nhạc biến thể (một lần, giữ ở `public/variants/`, git bỏ qua; tên file gồm mã của bài + nhạc gốc và mã của lựa chọn, bài gốc đổi thì làm lại và xoá bản cũ) và bản đồ biến thể (`src/formats/song/variant.ts`: mọi mốc giây chia cho tốc độ, bpm nhân theo). Hai lượt: điểm cắt đo tay trong `HAND_CUTS` (`src/formats/song/import/loop.ts`, hiện có zoomies-sing-it) thắng; bài khác dùng `autoCut`: hát lại từ một phách trước câu đầu, lùi thêm cho đủ số ô nhịp (4 phách) so với điểm cắt nếu còn chỗ; cắt ở đầu câu hát chung cuối (câu chào, hát một lần ở cuối), bài kết bằng câu của một chữ thì cắt ở cuối bài; nối bằng 40 ms hoà tiếng; lượt hai có thẻ "One more time!" và (bài có `places`) buổi tối. Hợp đồng dạng: `FormatCli.derive`. Trang soát lời vẫn soát bài gốc.

### Một lệnh từ file nhạc ra bản nháp
```
npm run make -- song <file.mp3> --lyrics <lyrics.txt>
```
- Chạy lần lượt: nhập bài (bước 1 bên dưới, in bảng báo cáo) rồi render bản nháp `out/song-<songId>-<bộ>-draft.mp4`.
- Thêm `--final` để ra bản 1080p, `--choreo classic` để chỉ dùng kiểu cảnh cũ, `--id <songId>` để đặt tên bài.
- Chạy lại với bộ chữ khác thì bước nhập dùng lại kết quả cũ (vài giây); bản đồ đã sửa tay được giữ nguyên, trừ khi thêm `--force`.
- Không ghi `--set` thì dự án tự chọn bộ chữ: ưu tiên bộ ảnh có hình vẽ đúng các từ của bài; không có thì lấy một bộ vẽ bằng code (mỗi bài một bộ khác nhau, chạy lại vẫn ra cùng bộ). Bảng báo cáo lúc nhập bài in mục "Bộ chữ hợp với bài".

### Từng bước
**1. Nhập bài hát** (cần Node 24+, ffmpeg; lần đầu tải model nghe lời ~590 MB):
```
npm run song -- <file.mp3> --id <songId> --lyrics <lyrics.txt>
```
- Chuẩn hoá âm lượng về −14 LUFS → `public/songs/<songId>.mp3`; dò BPM, phách đầu, chỗ hết tiếng.
- Nghe lời (kết quả ở `sets-src/songs/<songId>/transcript.json`), dò từng câu của lời trong đó → ghi `src/formats/song/songs/<songId>.json` và in bảng báo cáo.
- Có lời (`--lyrics`) thì **lời quyết định hát gì** (chữ, từ, câu chữ), tiếng hát chỉ cho biết **lúc nào**. Các câu của lời được dò theo đúng thứ tự trong lời máy nghe, nên bài đi qua bảng chữ cái hai lần không bao giờ lấy tiếng của lượt 1 cho câu của lượt 2. Dòng trống và nhãn `[Chorus]` ngắt đoạn; đoạn viết một lần mà hát nhiều lần (điệp khúc, kể cả điệp khúc có câu chữ như "A is for apple…", hay cả bài hát hai lượt) thì mỗi lần hát có câu riêng, và báo cáo ghi "bài hát lại …". Đoạn nghe gần giống lời mà máy không chắc thì không được đưa vào bản đồ, nhưng báo cáo ghi giờ để bạn nghe thử. Lời không khớp với bài (máy tìm thấy chưa tới một nửa) thì không có câu đoán nào được đặt. Không có lời vẫn chạy, nhưng mọi câu của chữ bị đánh dấu ĐOÁN.
- Câu có trong lời mà máy không nghe ra (máy hay bỏ sót cả một đoạn): máy nghe lại riêng đoạn đó (vài giây mỗi đoạn, tối đa 3 phút cả bài; kết quả ở `sets-src/songs/<songId>/relisten.json`). Vẫn không ra thì các câu đó được đặt đều vào chỗ trống, đúng nhịp, và đánh dấu ĐOÁN. Chỗ trống không đủ dài cho chúng (mỗi câu ít nhất 2 phách) thì bảng báo cáo ghi "không tìm thấy câu …".
- Giờ bắt đầu: lời máy nghe thường trễ chừng 0,1–0,3 giây, mỗi bài một mức đều. Máy tự đo mức trễ của bài rồi đặt mỗi câu vào phách gần nhất (khi có phách cách không quá 0,15 giây); không có phách nào gần thì giữ giờ máy nghe.
- Chạy lại lệnh **không ghi đè** bản đồ đã có (kết quả mới ra `<songId>.new.json`); thêm `--force` để ghi đè. Nếu file nhạc đã đổi mà trùng `--id`, lệnh dừng lại và không đụng vào gì: dùng `--force` để nhập lại từ đầu hoặc `--id` khác.

**2. Kiểm tra và sửa tay:** khai một cặp ghép cho bài (bước 3), chạy `npm run dev`, mở `song-<songId>-<bộ>` và bật `debug`. Câu máy đoán hiện nền đỏ. Sửa thẳng trong file bản đồ, Studio tự nạp lại:
- `start` (giây) của từng câu, `letter`, `word`; sửa xong thì xoá `"status": "guess"`.
- Máy nhận ra các kiểu câu của chữ trong lời: "A is for apple", "A goes…", "A, A, apple…". Một dòng dạy nhiều chữ ("A is for apple, B is for bear,") thành mỗi chữ một câu với phần lời của nó (nếu hát quá nhanh, dưới 2 phách mỗi chữ, thì giữ một câu và bảng báo cáo ghi lại); một dòng nhắc một chữ nhiều lần ("A is for Apple, A-A-Apple…") là một câu.
- Từ của câu là từ đứng sau tên chữ, chỉ khi nó bắt đầu bằng chữ đó (riêng X: từ có chữ x, như "fox"); từ hai chữ được nhắc lại trong dòng giữ nguyên ("ice cream", "xmas tree"). "A, A, This is letter A!" hay "D is for goat." thì câu không có từ.
- 3 loại câu: `recite` (đọc tên các chữ liền nhau, ví dụ "L, M, N, O, P" hay cả A→Z; các dòng đọc tên chữ liền nhau gộp thành một câu; mỗi chữ có giờ riêng, chữ máy không nghe ra thì chia đều giữa hai chữ bên cạnh), `letter` (câu của một chữ), `group` (câu chung, ví dụ "Let's all shout…"; các dòng chung liền nhau trong một đoạn gộp thành một câu).
- Chữ được đọc tên trong câu `recite` cũng tính là bài đã hát chữ đó ("Thiếu" chỉ kể chữ không có ở câu nào).
- Sửa sai thì biết ngay: câu sai thứ tự, câu của chữ ngắn hơn 2 phách, hoặc trường viết sai sẽ hiện băng đỏ ngay trên khung hình, ghi rõ chỗ cần sửa. Một bản đồ hỏng không làm mất các composition khác.
- Ép kiểu cảnh cho một câu: thêm `"scene": "slide"`.

**3. Khai một cặp bài + bộ chữ để xem trong Studio:** thêm một dòng vào `src/formats/song/songs/pairings.ts`, và nếu là bài mới thì thêm bản đồ của nó vào `MAPS` trong `songs/registry.ts`. Cặp đó thành composition `song-<songId>-<bộ>`, và lệnh render tự lấy biên đạo của cặp. Render thì không cần khai báo gì. (Composition `song` là cái lệnh render dùng: nó nhận cả bản đồ qua props, không tiện để sửa tay.)

**4. Render:**
```
npm run render -- song <songId> --set <bộ> --draft    # out/song-<songId>-<bộ>-draft.mp4
npm run render -- song <songId> --set <bộ>            # bản 1080p; bị từ chối nếu còn thiếu chữ nào của A→Z
```
Bộ ảnh (zoomies, ocean, sprout) ghép được với bài bất kỳ nhưng lệnh sẽ cảnh báo những chữ có từ khác với hình.

### Kiểu cảnh và bộ biên đạo
| Loại câu | Kiểu có sẵn |
|---|---|
| `intro` | `title` (tên bộ chữ và ba bạn nhảy ra), `countdown` (ba bạn đứng vạch xuất phát, số 3-2-1 rồi "GO!") |
| `letter` | `drop` (rơi xuống), `slide` (chạy vào từ trái, chạy ra bên phải), `pop` (bật ra từ chùm sao), `balloon` (bay vào dưới quả bóng bay, đáp xuống, rồi bóng kéo đi sang phải); `actDrop`, `actRun`, `actPop` (nhân vật đứng giữa khung và diễn đúng động tác trong lời hát) |
| `group` | `row` (rơi thành hàng rồi nhảy), `wave` (chạy vào, làm sóng trái→phải), `circle` (đứng thành vòng trên sàn, vòng xoay chậm, chữ đi qua phía trước thì nhảy lên đúng phách; tối đa 13 chữ một lượt, nhóm lớn hơn chia lượt), `parade` (bước theo nhịp đi ngang khung, đọc A→Z từ trái sang; quá 13 chữ thì hai hàng ngược chiều; câu ngắn thì ít chữ hơn cho khỏi vội), `zoomChorus` (lao ngang hai lần, ba chữ đầu bật to, cả hàng chạy vào, vẫy rồi bật đi) |
| `recite` | `rows` (mỗi chữ đáp xuống đúng lúc tên nó được hát) |
| `intro` (thêm) | `curtain` (mở đầu bằng màn đỏ có tên bộ chữ, màn kéo sang hai bên, ba bạn nhảy ra), `runBy` (một hàng chữ A, B, C… chạy ngang qua khi tên bộ chữ hiện dần; phần mở đầu từ 8 phách thì ba bạn nhảy ra sau đó) |
| `recite` (thêm) | `train` (đoàn tàu, mỗi toa ghi một chữ, chữ nhảy lên khỏi toa đúng lúc tên nó; quá 9 chữ thì hai, ba đoàn), `boxes` (hộp quà bật nắp, chữ nhảy lên đứng trên hộp; quá 9 chữ thì hai, ba hàng), `rainbow` (cầu vồng vẽ dần, chữ đáp lên cầu vồng; quá 13 chữ thì nửa sau đứng dưới chân cầu vồng) |
| `letter` (thêm) | `door` (cửa màu của chữ mở ra, chữ bước ra; hết câu chữ quay vào, cửa đóng), `chute` (trượt cầu tuột từ xa xuống, to dần), `far` (từ một chấm nhỏ ở xa chạy tới, hết câu chạy ngược về xa) |
| `group` (thêm) | `ferris` (vòng đu quay, chữ qua chỗ thấp nhất thì vẫy và nhảy đúng phách; tối đa 12 chữ một lượt, như `circle`), `jumpRope` (dây quay quanh hàng chữ, cả hàng nhảy qua dây mỗi phách; quá 9 chữ thì hai hàng hai dây) |
| `finale` (thêm) | `groups` (26 chữ ra từng hàng A–I, J–R, S–Z, mỗi hàng đứng xuống là vẫy chào, rồi cùng nhảy và lời chào), `liftoff` (26 chữ nhảy, rồi từng hàng từ sau ra trước cầm bóng bay bay lên trời, chỉ còn lời chào) |
| `intro` (thêm nữa) | `sunrise` (mặt trời mọc sau đồi, ba bạn lần lượt hiện lên, tên bộ chữ rơi vào), `giftBox` (hộp quà to rung lắc, mở nắp, tên bộ chữ rơi vào và ba bạn nhảy ra) |
| `recite` (thêm nữa) | `stairs` (cầu thang đi lên từ trái sang phải, chữ đáp lên bậc của nó; quá 13 chữ thì hai cầu thang), `bubbles` (mỗi chữ bay lên trong bong bóng, hát tới tên thì bóng nổ và chữ đáp vào hàng; quá 9 chữ thì nhiều hàng), `piano` (hàng phím đàn, hát tới tên thì phím sáng và chữ nhảy lên đứng; quá 13 chữ thì hai hàng phím) |
| `letter` (thêm nữa) | `spotlight` (sân khấu hơi tối, đèn rọi theo chữ đi vào từ bên phải), `rocket` (chữ đi tên lửa nhỏ xuống, nhảy xuống đứng cạnh hình; hết câu nhảy lên tên lửa bay đi), `umbrella` (chữ cầm dù bay xuống, dù gập lại; hết câu mở dù bay lên) |
| `group` (thêm nữa) | `seesaw` (chữ ngồi trên vài chiếc bập bênh, mỗi phách một đầu hạ xuống; tối đa 12 chữ một hàng bập bênh, nhiều hơn thì hai hàng), `conga` (hàng chữ dài uốn lượn đi vào từ bên phải, A đứng đầu; quá 13 chữ thì hai hàng), `hideSeek` (mỗi chữ núp sau một bụi cây, lần lượt thò ra, rồi cùng nhảy ra trước bụi; quá 9 chữ thì nhiều hàng) |
| `finale` (thêm nữa) | `bus` (xe buýt hai tầng chở cả 26 chữ chạy vào, chữ vẫy chào trong cửa sổ và trên nóc, lời chào, xe chạy đi), `stageBow` (26 chữ trên sân khấu, nhảy rồi cúi chào hai lần, màn khép lại, hiện lời chào) |
| `finale` | `party` (cả 26 chữ, pháo giấy, lời chào), `fireworks` (trời tối đi một chút, cả 26 chữ nhảy, pháo hoa nổ mỗi phách, rồi lời chào), `zoomParty` (nhảy, làm sóng, chào đúng câu hát, rồi cả nhóm lao khỏi khung ở tiếng "Zoom!") |

- Bộ biên đạo (`src/formats/song/choreo.ts`) liệt kê những kiểu một video được dùng: `classic` (chỉ kiểu cũ), `mix` (các kiểu chung), `festival` (bóng bay, vòng tròn, diễu hành, pháo hoa), `zoom` (bài hát có động tác theo lời; điệp khúc giới thiệu trước 8 chữ sắp hát; dải chữ trên cùng làm sóng ở điệp khúc và chữ hát lại thì nhún), `playground` (Sân chơi: chạy qua, hộp quà, cầu tuột/cửa/chạy ngang, nhảy dây/sóng, chào từng nhóm), `fair` (Hội chợ: kéo màn, đoàn tàu, bóng bay/từ xa/bật ra, đu quay/vòng tròn, pháo hoa), `sky` (Bầu trời: cầu vồng, từ xa/bóng bay/rơi xuống, diễu hành/sóng, bay lên trời), `surprise` (Bất ngờ: kéo màn, hộp quà, cửa/bật ra/cầu tuột, nhảy dây/đu quay, chào từng nhóm), `stage` (Sân khấu: hộp quà, phím đàn, đèn rọi/bật ra, rồng rắn/xếp hàng, cúi chào), `trip` (Chuyến đi: chạy qua, đoàn tàu/cầu thang, tên lửa/từ xa/chạy ngang, diễu hành/rồng rắn, xe buýt), `weather` (Nắng mưa: mặt trời mọc, cầu vồng/bong bóng, dù/bóng bay/rơi xuống, sóng/bập bênh, bay lên trời), `garden` (Vườn chơi: mặt trời mọc, bong bóng/hộp quà, cửa/cầu tuột/dù, trốn tìm/bập bênh/nhảy dây, chào từng nhóm). Kiểu được xoay vòng cố định: hai chữ liền nhau không bao giờ cùng kiểu, chữ lặp lại mỗi lần một kiểu.
- Mỗi loại câu hiện có 20 kiểu. Đợt thêm gần nhất (mô tả từng kiểu ở `STYLES` của `options.ts`, file cảnh tên `<Loại><Kiểu>.tsx`):
  - `intro`: `balloons`, `book`, `train`, `rocket`, `egg`, `rainbow`, `knock`, `bubbles`, `magicHat`, `hotAir`, `chalk`, `blocks`, `lights`, `flowers`.
  - `recite`: `clothesline`, `balloons`, `flowers`, `windows`, `stars`, `lilyPads`, `eggs`, `conveyor`, `clouds`, `drums`, `boats`, `lanterns`, `cards`.
  - `letter`: `car`, `spring`, `cloud`, `skate`, `boat`, `frame`, `swing`.
  - `group`: `pyramid`, `carousel`, `coaster`, `trampoline`, `band`, `tugOfWar`, `kites`, `disco`, `rowBoat`, `swings`.
  - `finale`: `train`, `cake`, `photo`, `goodnight`, `rocket`, `hotAir`, `ship`, `rainbow`, `starShower`, `marching`, `trophy`, `bubbles`, `lanterns`.
  - Quy tắc cho mọi kiểu: khi chữ đã vào chỗ thì đọc được cả chữ; đạo cụ hay chữ bên cạnh chỉ được che chân hoặc một mép nhỏ.
  - Tám bộ biên đạo dùng các kiểu này: `sea`, `circus`, `birthday`, `spaceTrip`, `bedtime`, `storybook`, `spring`, `wheels`.
  - Một kiểu cảnh hay nơi chốn chưa xong thì ghi tên vào `NOT_READY` (trong `options.ts` cho kiểu cảnh, `src/kit/scenery/places.ts` cho nơi chốn): trang không đưa ra, nhưng vẫn vẽ được khi gọi đúng tên.
- Nơi chốn dùng chung có 50 nơi (`src/kit/scenery/places.ts`). 34 nơi thêm sau vẽ theo nhóm: `Nature1.tsx`, `Nature2.tsx`, `Town1.tsx`, `Town2.tsx`, `Indoor.tsx`, mỗi file kèm một file `<Nhóm>Looks.ts` giữ màu ban ngày và bầu trời riêng; các hình dùng chung ở `parts.tsx`.
- **Thêm kiểu cảnh mới:** viết một file cảnh trong `src/formats/song/scenes/` (nhận `{ shot, t }`), đăng ký một dòng trong `scenes/registry.ts`, thêm tên và một dòng mô tả vào `STYLES` của `options.ts` (trang hiện chúng ở "Tuỳ chỉnh"), làm ảnh nhỏ `public/choices/song/<loại>-<kiểu>.jpg` (320×180, dưới 30 kB: một ảnh của `npm run song:stills` với `{"choreo":"classic","scenes":{"<loại>":["<kiểu>"]}}`, rồi `ffmpeg -i <ảnh>.jpg -vf scale=320:180 -q:v 6 <ảnh nhỏ>.jpg`), rồi nếu muốn thêm tên vào một bộ biên đạo.

### Các trường không bắt buộc của bản đồ bài hát
- `places`: `[{ "at": <giây>, "place": "<nơi>", "time": "day|sunset|night" }]`. Nền đổi sang nơi đó (mờ dần trong 1 phách). Nơi dùng chung (garden, beach, forest, snow, space, city, farm, undersea) thì mọi bộ vẽ; nơi riêng (park, jungle, road, stars, party) thì bộ nào không vẽ được giữ nền cũ.
- `cues` trong một câu: mốc giây cho cảnh của câu đó. Câu chữ cái: `act` (lúc bắt đầu động tác), `pose` (lúc đổi sang tư thế động tác). Câu kết: `goodbye` (lúc hiện lời chào), `zoom` (lúc cả nhóm lao đi).
- `card`: dòng chữ bật lên khi câu đó bắt đầu ("One more time!").
- `tailSec`: số giây hình còn giữ sau khi hết nhạc (mặc định 0,5).

### Bản dài của một bài (`npm run loop`)
Không cần nữa cho video: tuỳ chọn `--twice` (trang: "Hát hai lượt") hát bài nào cũng hai lượt mà không tạo bài mới. Lệnh cũ vẫn còn: `npm run loop -- zoomies-sing-it` ghi một bài riêng `zoomies-sing-it-x2` (`public/songs/…-x2.mp3` và `src/formats/song/songs/…-x2.json`, file riêng của máy, ứng dụng liệt kê như một bài thêm). Điểm cắt đo tay nằm trong `HAND_CUTS` của `src/formats/song/import/loop.ts` (dùng chung với `--twice`).

## Bộ chữ
Mỗi bộ là một thư mục `src/sets/<bộ>/` có `set.ts` (26 chữ: từ, câu động tác, màu; kiểu nhân vật; bảng màu; lời chào) và `Background.tsx` (nền). Đăng ký trong `src/sets/registry.ts`.

- Ba kiểu nhân vật: `sprite` (ảnh vẽ, mỗi chữ 6 tư thế: đứng, vẫy, nhảy, nghiêng, xoay, động tác), `glyph` (vẽ bằng code từ một font), `solid` (chữ 3D phồng).
- Bộ ảnh khai thêm `words.ts`: 26 từ mà hình đã vẽ. Lệnh render dùng nó để chọn bộ hợp với bài và cảnh báo chỗ lệch.
- Bộ vẽ được nơi chốn khai thêm `places.ts` (xem bộ Zoomies: `Scenery.tsx` vẽ, `sceneryColors.ts` giữ màu; màu nền phải nhạt hơn nhân vật).
- **Động tác theo lời** (`move` trong `set.ts`, xem `src/sets/zoomies/set.ts`): mỗi chữ một `MoveDef` gồm `kind` (`reach` vươn, `bounce` nảy, `tuck` cuộn, `run` chạy, `shake` rung, `spin` xoay, `swing` đu, `stomp` giậm; cùng các động tác `nod`, `tiptoe`, `sway`, `circle`, `glide`, `peekaboo`, `float`, `bow`, `hopSides`, `puff`, `flip`, `wiggle`, và `twirlJump` nhảy xoay nửa vòng, `march` giậm chân bước, `rock` lắc như thuyền, `shiver` run, `stretch` vươn cao, `squash` ép thấp rồi bật, `zigzag` bước trái-phải, `lean` nghiêng hẳn một bên, `pendulum` đu như quả chuông, `hopForward` nhảy về phía người xem, `tumble` lăn một vòng chậm, `cheer` hai cú nhảy reo mừng) và tuỳ chọn `dir`, `pace`, `roll`, `hang`, `laps`, `prop` (`glint`, `dust`, `zz`, `wave`, `beep`, `hearts`, `notes`, `stars`, `bubbles`, `rays`, `wind`, `confetti`, `sparkles`, `raindrops`, `snowflakes`, `leaves`, `balloons`). Ảnh không bao giờ bị lật: chữ nào trong ảnh nhìn sang trái thì cho chạy sang trái. Bộ không khai `move` thì nhân vật chỉ đứng nhún.
- **Cắt ảnh tư thế:** `npm run cut:set -- <bộ> [chữ…]` đọc ảnh lưới ở `../sets-src/<bộ>/raw/` và ghi vào `public/sets/<bộ>/`. Ảnh của bộ Sprout nằm ở `public/letters/actions/` (cắt bằng `node scripts/art/cut-actions.mjs`).
- **Bộ vẽ bằng code (`glyph`):** kiểu thân (`body`) vẽ trong `src/kit/characters/glyphBodies.tsx`, mỗi kiểu một `case`; kiểu mới thì thêm tên vào `GlyphStyle` (`src/kit/types.ts`) và một `case` ở đó. Mắt (`face.eye`) có `dot`, `sparkle`, `pixel`, `bright`, `googly` (tròn lồi), `button` (cúc áo). `topper` (không bắt buộc) đặt thứ đứng trên đầu chữ, sau thân: `antenna` (một ăng-ten) hoặc `horns` (mỗi đỉnh chữ một sừng); chỗ đỉnh của từng chữ nằm trong `glyphToppers.tsx`. Thân chữ không nhận nhịp: chuyển động theo nhịp thuộc về nền.
- **Font mới cho bộ vẽ bằng code:** khai trong `src/tools/fontCatalog.ts`, chạy `npm run measure -- <fontId>` (ghi `src/kit/characters/fonts/<fontId>.ts`), xem bằng `npm run sheets -- font:<fontId>`.
- **Ảnh nhỏ của bộ** (hiện trên ô bộ ở bước Bộ chữ và cạnh tên bộ ở danh sách Trộn bộ): sau khi đăng ký bộ, chạy `npm run sets:thumbs -- <bộ>` (không ghi bộ nào thì làm cho mọi bộ). Lệnh chụp composition `set-thumb` (`src/kit/acts/SetThumb.tsx`: nền của bộ và ba chữ của `texts.introCast`) ra `public/choices/sets/<bộ>.webp`, 320×180, rồi nhớ commit file đó. Bộ chưa có ảnh thì ô vẫn hiện, chỉ không có hình.
- Ảnh lưới gốc đã xoá sau khi cắt cho nhẹ máy; video chỉ cần ảnh tư thế đã cắt.

## Hình của từ
Một kho hình chung cho mọi dạng và mọi bộ chữ: `public/words/1/<từ>.svg` hoặc `.png`, mỗi từ một hình (tên là từ viết thường, chỉ `a–z` và `-`, dài 1–24; có cả hai thì `.svg` được dùng). Câu hát có từ mà từ đó có hình thì hình hiện trên một thẻ tròn cạnh nhân vật, vào cùng lúc thẻ từ và đi cùng nó (cảnh rơi, chạy ngang, bật ra: giữa chữ "Aa" và nhân vật, trên thẻ từ; cảnh diễn giữa sân khấu: bên phải nhân vật, ngang thẻ "Aa"). Từ chưa có hình thì video y như trước.

- Hai lớp: hình của dự án nằm ở `public/words/1/` (đi theo git, ứng dụng không bao giờ ghi vào); hình vẽ, chọn hay bỏ trong ứng dụng nằm ở `public/words/local/` của từng máy (git bỏ qua) và thắng hình cùng tên của dự án. "Bỏ hình" một hình của dự án chỉ để lại `local/<từ>.none`. Nhờ vậy cập nhật ứng dụng không bao giờ vướng hình của máy.
- `public/words/index.json` là danh sách các từ đã có hình, gộp hai lớp (hình của dự án ghi là `1/<file>`, hình của máy ghi là `local/<file>`). Git bỏ qua file này: máy chủ ứng dụng, `npm run render`, `npm run song:stills`, Remotion Studio/`npx remotion …`, việc build trang và `npm run lint` tự ghi lại nó trước khi dùng. Thêm, thay hay bỏ hình bằng tay xong thì chạy `npm run words` để ghi lại danh sách (file sai luật tên ở cả hai lớp được báo và bỏ qua).
- Có sẵn hình vẽ bằng tay cho các từ của `src/sets/basicWords.ts` và cho các từ trong những bài hát đi kèm dự án (khung 512, nét đậm bo tròn, nền trong suốt); thay cái nào không ưng bằng file cùng tên.
- **Ba bộ hình:** `public/words/1/` là bộ 1; `public/words/2/` và `public/words/3/` là hình thứ hai và thứ ba của cùng từ (cùng luật đặt tên). Video bài hát chọn bộ bằng `--pictures 2|3` (tuỳ chọn `pictures`); từ nào bộ đó chưa có hình thì dùng hình bộ 1, và hình của máy (`local/`) thắng mọi bộ. Danh sách hai bộ này là `public/words/sets.json`, được ghi cùng lúc với `index.json` và git cũng bỏ qua. Thêm một từ mới thì nên vẽ đủ ba hình.
- Video làm trước khi hình của một từ trong bài được đổi (hoặc trước khi một hình được thêm hay bỏ) được trang video đánh dấu "làm trước khi hình của từ được đổi".

## Thêm một dạng video
Một dạng mới (ví dụ đố tìm chữ, id `quiz`) gồm một thư mục và hai dòng đăng ký. Không sửa gì ở `kit/`, ở dạng khác, hay ở hai lệnh `render` và `make`.

1. **`src/formats/quiz/index.tsx`**: khai một `Format` (xem `src/formats/types.ts`, mẫu là `src/formats/song/index.tsx`):
   - `schema`: kiểm tra file kịch bản; `sample`: kịch bản nhỏ nhất hợp lệ; `problems`: các lỗi người dùng sửa được (`Root.tsx` tự vẽ chúng thành băng đỏ trên video, dạng không phải tự vẽ).
   - `options`, `defaultOptions`: tuỳ chọn riêng của dạng.
   - `durationFrames`: độ dài video theo kịch bản.
   - `Video`: nhận `{ script, set, options, debug }` và vẽ video.
   - `Thumbnail` (không bắt buộc, kèm `thumbnail: true` và `thumbnailFiles` trong `cli.ts`): ảnh bìa YouTube, xem mục "Ảnh bìa YouTube". `thumbnailFiles` liệt kê các file vẽ ra ảnh bìa; ảnh trong `out/` cũ hơn các file đó thì ứng dụng coi như chưa có, để mẫu cũ không lên YouTube.
   - `library`: các kịch bản có sẵn, mỗi cái thành composition `quiz-<kịch bản>-<bộ>` trong Studio.
2. **`src/formats/quiz/cli.ts`**: khai một `FormatCli` (xem `src/formats/cliTypes.ts`, mẫu là `src/formats/song/cli.ts`). File này là TypeScript thuần: không JSX, không import JSON, import tương đối ghi cả đuôi `.ts`.
   - `schema`: cùng schema với `index.tsx` (để lệnh kiểm tra kịch bản trước khi làm gì khác); `scriptsDir`: thư mục kịch bản.
   - `flags`: tuỳ chọn riêng trên dòng lệnh; `checkFlags`: báo giá trị gõ sai trước mọi bước chậm.
   - `gate`: kiểm tra trước khi render; `pickSet`: bộ chữ cho `--set auto`; `defaultOptions`.
   - `prepare` (không bắt buộc): bước tạo kịch bản từ thứ khác, để dùng được `npm run make`; `files` là những file nó sẽ đọc, lệnh `make` kiểm tra chúng có thật trước khi chạy.
3. Thêm dạng vào `FORMATS` trong `src/formats/registry.ts` và vào `FORMAT_CLIS` trong `src/formats/cli.ts`.

**Để dạng mới hiện trong ứng dụng** (`npm run app`): ứng dụng không viết sẵn chữ nào về một dạng, mọi chữ nó hiện về dạng đều lấy từ `cli.ts` của dạng đó.
- `title`: tên dạng trên trang ("Bài hát A→Z"). Khi dự án có từ hai dạng, trang làm video mới cho chọn dạng theo tên này, mỗi nhóm trên bảng video ghi tên dạng và đầu bảng có bộ lọc theo dạng.
- `words`: các từ trang dùng để nói về kịch bản của dạng, viết thường (trang tự viết hoa chữ đầu câu): `script` ("bài hát"), `short` ("bài", dùng trong câu: "Bài mới", "Tên bài", "Thêm bài: …"), `newScript` ("thêm bài hát", chặng đầu trên trang video), `content` ("lời": "lời được sửa", "hình khác lời ở"), `machine` ("máy nghe": "Trả về bản máy nghe"). Dạng có bước soát khai thêm `review` ("soát lời") và `line` ("câu": "còn 3 câu cần xem"). Ý nghĩa từng mục ghi ở `FormatWords` trong `src/formats/cliTypes.ts`.
- `prepare.source`: file người dùng đưa vào (đuôi file nhận, tên gọi như "file nhạc", lời khuyên khi file quá lớn); máy chủ từ chối file có đuôi khác. `prepare.text` (không bắt buộc): ô dán chữ đi kèm, ghi thành file cho tuỳ chọn `flag` (bài hát: lời, vào `--lyrics`). `prepare.steps`: máy làm gì ở bước này ("nghe bài, dò nhịp"). Dạng không có `prepare` thì trang chỉ cho chọn kịch bản đã có trong `scriptsDir`.
- `forget` (không bắt buộc): file node (từ gốc dự án) mà nút "Xoá" của trang "Bài hát & bộ đố" chạy với id kịch bản, để gỡ kịch bản khỏi những danh sách khai tay (bài hát: `import` trong `songs/registry.ts` và hàng ghép trong `songs/pairings.ts`; bộ đố: `import` và `library` trong `quiz/index.tsx`). Không báo lỗi với kịch bản chưa được khai. Dạng không khai tay ở đâu thì bỏ trống. Trang xoá kịch bản, video của nó và file của nó (`scriptFiles`) trên máy; trang "Làm video mới" chỉ chọn kịch bản đã có.
- `review` (không bắt buộc): `pending` và `problems` cho bảng video và trang soát. Màn hình soát (React) đăng ký trong `REVIEWS` ở `src/formats/review.ts`, không ở `registry.ts`, để gói render không kéo theo nó. Dạng không có `review` thì không có nút và chặng soát.
- `needs` của một mục trong `flags`: tên công tắc mà thiếu nó thì mục này không có tác dụng (`--twice-text` cần `--twice`); trang chỉ hiện mục đó khi công tắc đang bật. `seconds(script)` (không bắt buộc): video dài bao lâu khi nó khác độ dài của tiếng (bài hát còn hình sau khi hết nhạc).
- Nhãn tuỳ chọn ở bước Bản nháp và trên trang video (`app/web/src/FormatOptions.tsx`): `label` và `choices` của mỗi mục trong `flags`; công tắc (`valued: false`) hiện bằng `label`, không có thì dòng `help` của nó. Mục có `more` nằm dưới nút "Tuỳ chỉnh" (đóng sẵn), riêng công tắc có `more` và `toggle` của một phần thì hiện ngay phía trên nút đó, và khi làm nhiều bộ chữ cùng lúc thì chung cho mọi video (không chia ngẫu nhiên); `negated` là công tắc tắt một thứ (trang hiện `label` có dấu tick khi công tắc vắng); `parts` là tuỳ chọn gồm nhiều phần, mỗi phần chọn một hay nhiều `choices` có ảnh nhỏ (`image`, file trong `public/`), giá trị `phần:a+b,phần2:c`; `presetOf` nói nó tinh chỉnh tuỳ chọn nào (mỗi lựa chọn ở đó mang `parts` của nó, `fallback` là lựa chọn khi để mặc định, `option` là khoá trong options của video để trang video đọc lựa chọn đang dùng). Ý nghĩa từng trường ở `FlagDef` trong `src/formats/cliTypes.ts`.
- `suggest` (không bắt buộc): khi làm video mới với một bộ chữ đã có video trên máy, bước Bản nháp chọn sẵn các giá trị nó trả về và hiện câu `why` dưới ô đầu (`app/server/suggest.ts`, `GET /api/suggest`; trang: `app/web/src/useSuggestion.ts`). Chỉ là chọn sẵn: người dùng tự chọn thì không đổi theo nữa; video đã có không bị đụng tới. Dạng bài hát: `src/formats/song/suggest.ts`.
- Thử: chạy `npm run app`, vào "Làm video mới", chọn dạng mới, chọn một kịch bản của nó và làm một bản nháp; xem thẻ trên bảng, trang video và "Xem thử". Rồi chạy `npm run lint`.

**Đồ có sẵn trong `kit/` để dựng hình:**
- `Show` bọc ngoài cùng: nhận bộ chữ, BPM, phách đầu, file tiếng, màu sân khấu và nơi chốn theo phách. Bên trong, `useBeat()` cho phách và giây hiện tại, `useSet()` cho bộ chữ.
- `characters/Character` (`Actor`): vẽ một nhân vật chữ ở một tư thế, dùng được với cả ba kiểu nhân vật.
- `acts/`: `LetterScene` (một chữ rơi xuống, hiện chữ hoa + chữ thường + từ, nhảy, rời đi), `Chorus` (một nhóm chữ nhảy), `Finale` (cả 26 chữ và lời chào), `Intro` (tiêu đề và ba bạn), `Card` (thẻ chữ bật lên), `TitleBanner`, `Problems`.
- `motion`, `poses`, `moves`: các chuyển động (rơi, nảy, chạy, rời đi) và tư thế theo phách.
- `fx/`: `Confetti`, `Puff`, `Sparkle`, `Shadow`.
- `places`, `stageColor`: nơi chốn và màu sân khấu theo thời gian.

## Ảnh bìa YouTube
Composition `thumbnail` (`src/formats/ThumbnailStill.tsx`) vẽ nền của bộ chữ rồi `Thumbnail` của dạng lên trên, khung 1920×1080. `scripts/lib/thumbnail.mjs` chụp nó ở cỡ gấp đôi: `render.mjs` gọi sau mỗi bản 1080p, `scripts/thumbnail.mjs` làm riêng (nút **Làm ảnh bìa**). Ảnh bìa hỏng không làm hỏng video.

- **Mẫu của một bài hát**: `src/formats/song/Thumbnail.tsx`. Bốn bài của dự án có mẫu riêng theo id; bài khác dùng ba thẻ hình A, B, C với từ trong bài và tên bài. Thêm mẫu: viết một component rồi thêm một `case` cho id của bài. Bộ đố: `src/formats/quiz/Thumbnail.tsx`.
- **Đồ dựng sẵn**: `src/kit/thumb.tsx` (`Big` chữ to có viền, `Star` nhân vật viền trắng, `Picture` hình của từ, `Badge` tên bộ chữ, font).
- **Bộ chữ mới**: thêm hai màu nền vào `SKY` trong `src/sets/thumbs.ts`, khác màu các bộ đã có. Không thêm thì lấy màu sân khấu của bộ.
- Góc dưới bên phải để trống (YouTube ghi độ dài ở đó), và chỉ vẽ thứ có trong video. Xem cả các bộ: `npm run thumbnail -- song <bài> --set all`.

## Render trên máy này
- Số luồng render là của từng máy: đặt ở trang Cài đặt (lưu trong `app/data/machine.json`), mặc định `min(6, số nhân − 2)`. Một lần render riêng thì thêm `--concurrency <n>`. Studio (`npm run dev`) cũng dùng số đó. Đo trên Apple M2, 16 GB: 6 luồng là nhanh nhất.
- Các thông số khác ở `render.settings.mjs`, dùng chung cho Studio và lệnh render: OpenGL `angle`, ảnh JPEG chất lượng 92, CRF 18; bản nháp thu nửa kích thước, CRF 28, 15 hình/giây (vẽ khung hình là phần tốn thời gian, nên bớt khung hình mới làm nháp nhanh hơn). Video 30 fps.
- Chỉnh sửa thì xem trong `npm run dev`, không cần render lại mỗi lần.

## Đã gỡ ngày 14/12/2026
Để dự án gọn, những thứ sau đã bị xoá. Lấy lại từ git ở commit `7e2887a` (commit cuối trước khi dọn), ví dụ `git checkout 7e2887a -- dancing-abc/src/circle`.

- Bốn video làm thử viết riêng: `DancingABC`, `SproutABC`, `LetterCircle`, `ZoomiesABC`, cùng các lệnh `render:circle`, `render:sprout`, `render:zoomies`.
- Khung video câm theo mốc điền tay (composition `Set-<bộ>`, lệnh `render:set`). Muốn xem một bộ chữ thì ghép nó với một bài hát.
- Lệnh `render:song` (nay là `npm run render -- song`), lệnh `bpm` (bước nhập bài đã tự dò nhịp).
- Sổ công thức so sánh video (`recipes.json`).

Ngày 14/12/2026 cũng đã xoá bộ test, tài liệu thiết kế (`docs/`), bài phân tích kênh và ảnh tham khảo (`refs/`). Lấy lại từ commit `e1623b3`.
