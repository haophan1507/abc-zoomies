# Video chữ cái (Remotion)

Dự án làm video chữ cái cho trẻ nhỏ. Mỗi video = một **dạng video** + một **kịch bản** + một **bộ chữ**.

- **Dạng video** (format): một kiểu video, ví dụ bài hát A→Z. Hiện có một dạng: `song`.
- **Kịch bản** (script): một file JSON mô tả một video của dạng đó. Với bài hát, đó là bản đồ bài hát.
- **Bộ chữ** (set): 26 nhân vật chữ cái cùng nền của chúng. Hiện có 16 bộ.

## Ứng dụng web
Làm video từ trình duyệt, không cần gõ lệnh. Cách cài, mở và dùng từng trang cho người không biết code: [`../HUONG-DAN-SU-DUNG.md`](../HUONG-DAN-SU-DUNG.md) (ở gốc kho mã, cạnh hai file bấm đúp). Danh sách chạy thử lần đầu trên Windows: [`app/NGHIEM-THU-WINDOWS.md`](app/NGHIEM-THU-WINDOWS.md).

Cho người sửa code:
- `Mo-ung-dung.command` (macOS) và `Mo-ung-dung.bat` (Windows, lưu UTF-8 không BOM, CRLF) kiểm Node (cần bản 24 trở lên; thiếu thì báo "Cần cài Node 24" và dừng), tự chạy `npm install` khi chưa có `node_modules` hoặc `package-lock.json` đã đổi (mỗi lúc một cửa sổ cài, giữ khoá `app/data/install.lock`; khoá quá 15 phút coi là bỏ dở), rồi chạy `npm run app`: trang mở ở `http://127.0.0.1:4173` (cổng bận thì 4174, 4175…).
- Bấm đúp lần nữa khi ứng dụng đang chạy thì chỉ mở lại trang, không chạy thêm máy chủ thứ hai.
- Cập nhật trong trang Cài đặt = `git pull --ff-only` rồi `npm install`, chỉ khi không có thay đổi chưa lưu (file đã theo dõi) và không có việc đang chạy hoặc chờ.

Dữ liệu riêng của máy nằm ở `dancing-abc/app/data/` (không vào git): cài đặt (số luồng, cổng), hàng đợi và lịch sử việc, file nhạc vừa kéo thả (`inbox/`), `server.lock` (máy chủ đang chạy). Xoá thư mục này thì mất hàng đợi và cài đặt, không mất video hay bài đã nhập.

Ứng dụng chạy các lệnh `render` và `make` bên dưới với `--json`: mỗi dòng in ra là một JSON (bước, phần trăm, lời báo, file đã xong, dòng `done` cuối cùng; xem `scripts/lib/events.mjs`) thay cho chữ cho người đọc. Không có `--json` thì lệnh in như cũ.

## Cấu trúc
```
src/
  kit/                 đồ dùng chung, không biết về dạng video nào
    characters/        nhân vật: ảnh vẽ (sprite), vẽ bằng code (glyph), 3D (solid)
    fx/                pháo giấy, khói, sao, bóng đổ
    acts/              các màn diễn dùng lại được: một chữ lên sân khấu, nhóm nhảy, tiệc cuối, thẻ chữ, tiêu đề, băng báo lỗi
    Show.tsx           vỏ chung của một video: nền, đồng hồ phách, mờ dần ở cuối, tiếng
    motion poses moves stage word theme stageColor places SetContext types
  sets/                16 bộ chữ, mỗi bộ một thư mục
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

### Giao diện của trang (cho người viết code)

- **Bộ thành phần ở `src/ui/`** (shadcn/ui trên Radix, kiểu bằng Tailwind CSS 4). Danh sách và cách dùng từng thành phần ở đầu `src/ui/index.ts`; màu, bo góc, phông và vài luật cho cả trang (cỡ chữ gốc 17px, viền khi chọn bằng bàn phím) ở `src/ui/theme.css`. Trang không còn stylesheet nào khác: `app/web/src/index.css` chỉ nạp Tailwind (cả phần đặt lại kiểu, preflight) và `src/ui/theme.css`.
- **Một trang dùng bộ:** `import { Button, Section, Problem } from "@/ui"` (từ `app/web/src` lẫn `src/formats/<dạng>/review`); khung trang là `Page` trong `app/web/src/ui.tsx` (tên trang, nút bên phải, `sub` = dòng dưới tên, `stickyHead` = đầu trang luôn trong tầm nhìn), lúc đang tải dùng `PageLoading` hoặc `Skeleton`, lỗi dùng `Problem`, chỗ trống dùng `EmptyState`. Bố cục và khoảng cách viết bằng lớp Tailwind ngay trong trang; một mẩu dùng từ hai chỗ trở lên thì đưa vào `src/ui/` và xuất ở `index.ts`. `src/ui/` không import gì từ `app/` hay `src/formats/`; video (`src/Root.tsx` và những gì nó dùng) không import `src/ui/` hay Tailwind.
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
| `npm run make -- song <file.mp3> [--lyrics <lời.txt>] [--set …] [--final] [--concurrency <n>] [--json]` | nhập bài hát rồi render (bản nháp, trừ khi có `--final`) |
| `npm run song -- <file.mp3> [--lyrics …] [--id …] [--force]` | chỉ nhập bài hát |
| `npm run loop -- <songId>` | nối bài thành bản dài |
| `npm run song:stills -- <songId> <bộ> <biên đạo> <thư mục> <mốc…>` | xuất ảnh của video bài hát tại vài thời điểm |
| `npm run lint` | kiểm tra kiểu và lỗi code |
| `npm run measure`, `npm run sheets`, `npm run cut:set` | công cụ làm bộ chữ (xem mục "Bộ chữ") |

- `<kịch bản>` là tên một file trong thư mục kịch bản của dạng (bài hát: `src/formats/song/songs/`), hoặc đường dẫn tới một file `.json` bất kỳ.
- `--set` nhận một bộ, nhiều bộ cách nhau dấu phẩy, `all`, hoặc `auto` (mặc định: dự án tự chọn). Một bộ lỗi không làm dừng các bộ còn lại. `--new-only` bỏ qua những bộ đã có video.
- `--draft`: bản nháp 960×540, nhanh hơn nhiều. Không có `--draft` là bản 1080p để đăng.
- `--concurrency <n>`: số luồng cho riêng lần render này, thay cho số đã đặt ở trang Cài đặt. `--json`: tiến độ dạng dòng JSON cho ứng dụng (mục "Ứng dụng web").
- Bản thử thứ hai (cho người viết code, chạy cạnh ứng dụng đang mở): `ABC_PORT=4181 ABC_DATA=/tmp/thu/data ABC_DIST=/tmp/thu/dist npm run app`. `ABC_PORT` là cổng (chỉ đúng cổng đó, không tự mở trình duyệt), `ABC_DATA` thay `app/data/` (khoá `server.lock`, hàng đợi, danh sách video, `originals/`, `inbox/`, `machine.json`; các việc render của bản thử dùng chung thư mục này), `ABC_DIST` thay `app/web/dist/`; đường dẫn tương đối tính từ `dancing-abc/`. Thư mục `out/` vẫn dùng chung. Trang chạy với Vite cho bản thử: `ABC_PORT=4181 npx vite app/web --port 5181`. Không có ba biến này thì ứng dụng chạy y như cũ.
- Gõ sai tên dạng, kịch bản, bộ chữ hay tuỳ chọn, gõ thừa một đối số, hoặc kịch bản có trường sai thì lệnh dừng ngay, trước khi render, và nói rõ chỗ sai.
- Đường dẫn file `.json` nên ghi đầy đủ (tuyệt đối): đường dẫn tương đối được tính từ thư mục `dancing-abc/`.

## Dạng bài hát (`song`)
Video chạy theo bài hát: mỗi câu hát là một cảnh. Kịch bản là **bản đồ bài hát** (`src/formats/song/songs/<songId>.json`): câu nào được hát lúc nào, thuộc chữ nào, từ nào.

Tuỳ chọn riêng của dạng: `--choreo <tên>` (bộ biên đạo) và `--allow-missing` (cho xuất 1080p dù bài không hát đủ 26 chữ).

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
- Nghe lời, tách thành từng câu, đối chiếu với lời → ghi `src/formats/song/songs/<songId>.json` và in bảng báo cáo.
- Lời (`--lyrics`) không cần khớp hoàn toàn: tiếng hát quyết định câu nào được hát và lúc nào, lời chỉ dùng để sửa từ máy nghe sai. Dòng trống và nhãn `[Chorus]` bị bỏ qua; điệp khúc viết một lần là đủ. Không có lời vẫn chạy, nhưng mọi từ bị đánh dấu ĐOÁN.
- Chạy lại lệnh **không ghi đè** bản đồ đã có (kết quả mới ra `<songId>.new.json`); thêm `--force` để ghi đè. Nếu file nhạc đã đổi mà trùng `--id`, lệnh dừng lại và không đụng vào gì: dùng `--force` để nhập lại từ đầu hoặc `--id` khác.

**2. Kiểm tra và sửa tay:** khai một cặp ghép cho bài (bước 3), chạy `npm run dev`, mở `song-<songId>-<bộ>` và bật `debug`. Câu máy đoán hiện nền đỏ. Sửa thẳng trong file bản đồ, Studio tự nạp lại:
- `start` (giây) của từng câu, `letter`, `word`; sửa xong thì xoá `"status": "guess"`.
- Máy nhận ra các kiểu câu của chữ: "A is for apple", "A goes…", và "A, A, apple…". Chữ nào máy nghe sai tên thì lời sẽ kéo lại đúng chỗ; bảng báo cáo ghi rõ từng chỗ đã sửa hoặc chèn.
- 3 loại câu: `recite` (đọc liền A→Z), `letter` (câu của một chữ), `group` (câu chung, ví dụ "Let's all shout…").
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
| `letter` | `drop` (rơi xuống), `slide` (chạy vào từ trái, chạy ra bên phải), `pop` (bật ra từ chùm sao); `actDrop`, `actRun`, `actPop` (nhân vật đứng giữa khung và diễn đúng động tác trong lời hát) |
| `group` | `row` (rơi thành hàng rồi nhảy), `wave` (chạy vào, làm sóng trái→phải), `zoomChorus` (lao ngang hai lần, ba chữ đầu bật to, cả hàng chạy vào, vẫy rồi bật đi) |
| `recite` | `rows` (mỗi chữ đáp xuống đúng lúc tên nó được hát) |
| `finale` | `party` (cả 26 chữ, pháo giấy, lời chào), `zoomParty` (nhảy, làm sóng, chào đúng câu hát, rồi cả nhóm lao khỏi khung ở tiếng "Zoom!") |

- Bộ biên đạo (`src/formats/song/choreo.ts`) liệt kê những kiểu một video được dùng: `classic` (chỉ kiểu cũ), `mix` (các kiểu chung), `zoom` (bài hát có động tác theo lời; điệp khúc giới thiệu trước 8 chữ sắp hát; dải chữ trên cùng làm sóng ở điệp khúc và chữ hát lại thì nhún). Kiểu được xoay vòng cố định: hai chữ liền nhau không bao giờ cùng kiểu, chữ lặp lại mỗi lần một kiểu.
- **Thêm kiểu cảnh mới:** viết một file cảnh trong `src/formats/song/scenes/` (nhận `{ shot, t }`), đăng ký một dòng trong `scenes/registry.ts`, rồi thêm tên vào một bộ biên đạo.

### Các trường không bắt buộc của bản đồ bài hát
- `places`: `[{ "at": <giây>, "place": "park|jungle|road|stars|party", "time": "day|night" }]`. Nền đổi sang nơi đó (mờ dần trong 1 phách). Bộ chữ nào không vẽ được nơi đó thì giữ nền cũ.
- `cues` trong một câu: mốc giây cho cảnh của câu đó. Câu chữ cái: `act` (lúc bắt đầu động tác), `pose` (lúc đổi sang tư thế động tác). Câu kết: `goodbye` (lúc hiện lời chào), `zoom` (lúc cả nhóm lao đi).
- `card`: dòng chữ bật lên khi câu đó bắt đầu ("One more time!").
- `tailSec`: số giây hình còn giữ sau khi hết nhạc (mặc định 0,5).

### Video "Zoomies Sing It" (bản dài, ~3:27)
Bài gốc dài 1:56 được nối thành một bài liền 3:25: hát hết lượt 1 đến hết đoạn Y–Z, quay lại điệp khúc đầu, hát lượt 2 đến hết. Lượt 2 lệch đúng 164 phách nên mọi thứ vẫn khớp nhịp.

```bash
npm run loop -- zoomies-sing-it                                   # tạo public/songs/zoomies-sing-it-x2.mp3 và bản đồ zoomies-sing-it-x2.json
npm run render -- song zoomies-sing-it-x2 --set zoomies --draft   # bản nháp 960×540
npm run render -- song zoomies-sing-it-x2 --set zoomies           # bản 1080p
npm run song:stills -- zoomies-sing-it-x2 zoomies zoom <thư mục> 20 b176.4   # ảnh tại giây 20 và phách 176,4
```

- Sửa lời hay mốc giờ ở **bản gốc** `zoomies-sing-it.json`, rồi chạy lại `npm run loop`. Không sửa tay file `-x2.json`: lệnh loop ghi đè nó.
- Điểm cắt và điểm quay lại nằm trong `CUTS` của `scripts/song/loop.mjs` (cắt ở 95,09 s, quay lại 6,52 s, đệm 31 ms).

| Giây (bản dài) | Đoạn | Nơi | Hình |
|---|---|---|---|
| 0 – 6,9 | Lời dạo "Ready, set… go!" | công viên, ngày | tên video, đếm 3-2-1, GO! |
| 6,9 – 15,5 | Điệp khúc | công viên | A–H giới thiệu |
| 15,5 – 32,8 | A–H | công viên | mỗi chữ 4 phách: tên chữ, từ, động tác |
| 32,8 – 58,7 | Điệp khúc, I–P | rừng | |
| 58,7 – 84,7 | Điệp khúc, Q–X | con phố | |
| 84,7 – 95,5 | Y, Z | đồi sao | chậm, có đèn rọi |
| 95,5 – 121,4 | "One more time!", điệp khúc, A–H lượt 2 | công viên, tối | hai bạn hát trước đó nhảy theo ở hai bên |
| 121,4 – 147,3 | Điệp khúc, I–P lượt 2 | rừng, tối | |
| 147,3 – 173,3 | Điệp khúc, Q–X lượt 2 | con phố, tối | |
| 173,3 – 184,1 | Y, Z lượt 2 | đồi sao | |
| 184,1 – 204,8 | Hai điệp khúc cuối, "Zoom!" | bữa tiệc | cả 26 chữ; "See you soon!" ở 199,2 s; lao đi ở 203,5 s; hình giữ thêm 2,5 s |

## Bộ chữ
Mỗi bộ là một thư mục `src/sets/<bộ>/` có `set.ts` (26 chữ: từ, câu động tác, màu; kiểu nhân vật; bảng màu; lời chào) và `Background.tsx` (nền). Đăng ký trong `src/sets/registry.ts`.

- Ba kiểu nhân vật: `sprite` (ảnh vẽ, mỗi chữ 6 tư thế: đứng, vẫy, nhảy, nghiêng, xoay, động tác), `glyph` (vẽ bằng code từ một font), `solid` (chữ 3D phồng).
- Bộ ảnh khai thêm `words.ts`: 26 từ mà hình đã vẽ. Lệnh render dùng nó để chọn bộ hợp với bài và cảnh báo chỗ lệch.
- Bộ vẽ được nơi chốn khai thêm `places.ts` (xem bộ Zoomies: `Scenery.tsx` vẽ, `sceneryColors.ts` giữ màu; màu nền phải nhạt hơn nhân vật).
- **Động tác theo lời** (`move` trong `set.ts`, xem `src/sets/zoomies/set.ts`): mỗi chữ một `MoveDef` gồm `kind` (`reach` vươn, `bounce` nảy, `tuck` cuộn, `run` chạy, `shake` rung, `spin` xoay, `swing` đu, `stomp` giậm) và tuỳ chọn `dir`, `pace`, `roll`, `hang`, `laps`, `prop` (`glint`, `dust`, `zz`, `wave`, `beep`). Ảnh không bao giờ bị lật: chữ nào trong ảnh nhìn sang trái thì cho chạy sang trái. Bộ không khai `move` thì nhân vật chỉ đứng nhún.
- **Cắt ảnh tư thế:** `npm run cut:set -- <bộ> [chữ…]` đọc ảnh lưới ở `../sets-src/<bộ>/raw/` và ghi vào `public/sets/<bộ>/`. Ảnh của bộ Sprout nằm ở `public/letters/actions/` (cắt bằng `node scripts/art/cut-actions.mjs`).
- **Font mới cho bộ vẽ bằng code:** khai trong `src/tools/fontCatalog.ts`, chạy `npm run measure -- <fontId>` (ghi `src/kit/characters/fonts/<fontId>.ts`), xem bằng `npm run sheets -- font:<fontId>`.
- Ảnh lưới gốc đã xoá sau khi cắt cho nhẹ máy; video chỉ cần ảnh tư thế đã cắt.

## Hình của từ
Một kho hình chung cho mọi dạng và mọi bộ chữ: `public/words/<từ>.svg` hoặc `.png`, mỗi từ một hình (tên là từ viết thường, chỉ `a–z` và `-`, dài 1–24; có cả hai thì `.svg` được dùng). Câu hát có từ mà từ đó có hình thì hình hiện trên một thẻ tròn cạnh nhân vật, vào cùng lúc thẻ từ và đi cùng nó (cảnh rơi, chạy ngang, bật ra: giữa chữ "Aa" và nhân vật, trên thẻ từ; cảnh diễn giữa sân khấu: bên phải nhân vật, ngang thẻ "Aa"). Từ chưa có hình thì video y như trước.

- Hai lớp: hình của dự án nằm ở `public/words/` (đi theo git, ứng dụng không bao giờ ghi vào); hình vẽ, chọn hay bỏ trong ứng dụng nằm ở `public/words/local/` của từng máy (git bỏ qua) và thắng hình cùng tên của dự án. "Bỏ hình" một hình của dự án chỉ để lại `local/<từ>.none`. Nhờ vậy cập nhật ứng dụng không bao giờ vướng hình của máy.
- `public/words/index.json` là danh sách các từ đã có hình, gộp hai lớp (hình của máy ghi là `local/<file>`). Git bỏ qua file này: máy chủ ứng dụng, `npm run render`, `npm run song:stills`, Remotion Studio/`npx remotion …`, việc build trang và `npm run lint` tự ghi lại nó trước khi dùng. Thêm, thay hay bỏ hình bằng tay xong thì chạy `npm run words` để ghi lại danh sách (file sai luật tên ở cả hai lớp được báo và bỏ qua).
- Có sẵn 26 hình vẽ bằng tay cho các từ của `src/sets/basicWords.ts` (khung 512, nét đậm bo tròn, nền trong suốt); thay cái nào không ưng bằng file cùng tên.
- Video làm trước khi hình của một từ trong bài được đổi (hoặc trước khi một hình được thêm hay bỏ) được trang video đánh dấu "làm trước khi hình của từ được đổi".

## Thêm một dạng video
Một dạng mới (ví dụ đố tìm chữ, id `quiz`) gồm một thư mục và hai dòng đăng ký. Không sửa gì ở `kit/`, ở dạng khác, hay ở hai lệnh `render` và `make`.

1. **`src/formats/quiz/index.tsx`**: khai một `Format` (xem `src/formats/types.ts`, mẫu là `src/formats/song/index.tsx`):
   - `schema`: kiểm tra file kịch bản; `sample`: kịch bản nhỏ nhất hợp lệ; `problems`: các lỗi người dùng sửa được (`Root.tsx` tự vẽ chúng thành băng đỏ trên video, dạng không phải tự vẽ).
   - `options`, `defaultOptions`: tuỳ chọn riêng của dạng.
   - `durationFrames`: độ dài video theo kịch bản.
   - `Video`: nhận `{ script, set, options, debug }` và vẽ video.
   - `library`: các kịch bản có sẵn, mỗi cái thành composition `quiz-<kịch bản>-<bộ>` trong Studio.
2. **`src/formats/quiz/cli.ts`**: khai một `FormatCli` (xem `src/formats/cliTypes.ts`, mẫu là `src/formats/song/cli.ts`). File này là TypeScript thuần: không JSX, không import JSON, import tương đối ghi cả đuôi `.ts`.
   - `schema`: cùng schema với `index.tsx` (để lệnh kiểm tra kịch bản trước khi làm gì khác); `scriptsDir`: thư mục kịch bản.
   - `flags`: tuỳ chọn riêng trên dòng lệnh; `checkFlags`: báo giá trị gõ sai trước mọi bước chậm.
   - `gate`: kiểm tra trước khi render; `pickSet`: bộ chữ cho `--set auto`; `defaultOptions`.
   - `prepare` (không bắt buộc): bước tạo kịch bản từ thứ khác, để dùng được `npm run make`; `files` là những file nó sẽ đọc, lệnh `make` kiểm tra chúng có thật trước khi chạy.
3. Thêm dạng vào `FORMATS` trong `src/formats/registry.ts` và vào `FORMAT_CLIS` trong `src/formats/cli.ts`.

**Để dạng mới hiện trong ứng dụng** (`npm run app`): ứng dụng không viết sẵn chữ nào về một dạng, mọi chữ nó hiện về dạng đều lấy từ `cli.ts` của dạng đó.
- `title`: tên dạng trên trang ("Bài hát A→Z"). Khi dự án có từ hai dạng, trang làm video mới cho chọn dạng theo tên này, mỗi thẻ trên bảng video ghi tên dạng và đầu bảng có bộ lọc theo dạng.
- `words`: các từ trang dùng để nói về kịch bản của dạng, viết thường (trang tự viết hoa chữ đầu câu): `script` ("bài hát"), `short` ("bài", dùng trong câu: "Bài mới", "Tên bài", "Thêm bài: …"), `newScript` ("thêm bài hát", chặng đầu trên trang video), `content` ("lời": "lời được sửa", "hình khác lời ở"), `machine` ("máy nghe": "Trả về bản máy nghe"). Dạng có bước soát khai thêm `review` ("soát lời") và `line` ("câu": "còn 3 câu cần xem"). Ý nghĩa từng mục ghi ở `FormatWords` trong `src/formats/cliTypes.ts`.
- `prepare.source`: file người dùng đưa vào (đuôi file nhận, tên gọi như "file nhạc", lời khuyên khi file quá lớn); máy chủ từ chối file có đuôi khác. `prepare.text` (không bắt buộc): ô dán chữ đi kèm, ghi thành file cho tuỳ chọn `flag` (bài hát: lời, vào `--lyrics`). `prepare.steps`: máy làm gì ở bước này ("nghe bài, dò nhịp"). Dạng không có `prepare` thì trang chỉ cho chọn kịch bản đã có trong `scriptsDir`.
- `review` (không bắt buộc): `pending` và `problems` cho bảng video và trang soát. Màn hình soát (React) đăng ký trong `REVIEWS` ở `src/formats/review.ts`, không ở `registry.ts`, để gói render không kéo theo nó. Dạng không có `review` thì không có nút và chặng soát.
- Nhãn tuỳ chọn trên trang video: `label` và `choices` của mỗi mục trong `flags`; công tắc (`valued: false`) hiện bằng dòng `help` của nó.
- Thử: chạy `npm run app`, vào "Làm video mới", chọn dạng mới, chọn một kịch bản của nó và làm một bản nháp; xem thẻ trên bảng, trang video và "Xem thử". Rồi chạy `npm run lint`.

**Đồ có sẵn trong `kit/` để dựng hình:**
- `Show` bọc ngoài cùng: nhận bộ chữ, BPM, phách đầu, file tiếng, màu sân khấu và nơi chốn theo phách. Bên trong, `useBeat()` cho phách và giây hiện tại, `useSet()` cho bộ chữ.
- `characters/Character` (`Actor`): vẽ một nhân vật chữ ở một tư thế, dùng được với cả ba kiểu nhân vật.
- `acts/`: `LetterScene` (một chữ rơi xuống, hiện chữ hoa + chữ thường + từ, nhảy, rời đi), `Chorus` (một nhóm chữ nhảy), `Finale` (cả 26 chữ và lời chào), `Intro` (tiêu đề và ba bạn), `Card` (thẻ chữ bật lên), `TitleBanner`, `Problems`.
- `motion`, `poses`, `moves`: các chuyển động (rơi, nảy, chạy, rời đi) và tư thế theo phách.
- `fx/`: `Confetti`, `Puff`, `Sparkle`, `Shadow`.
- `places`, `stageColor`: nơi chốn và màu sân khấu theo thời gian.

## Render trên máy này
- Số luồng render là của từng máy: đặt ở trang Cài đặt (lưu trong `app/data/machine.json`), mặc định `min(6, số nhân − 2)`. Một lần render riêng thì thêm `--concurrency <n>`. Studio (`npm run dev`) cũng dùng số đó. Đo trên Apple M2, 16 GB: 6 luồng là nhanh nhất.
- Các thông số khác ở `render.settings.mjs`, dùng chung cho Studio và lệnh render: OpenGL `angle`, ảnh JPEG chất lượng 92, CRF 18; bản nháp thu nửa kích thước, CRF 28. Video 30 fps.
- Chỉnh sửa thì xem trong `npm run dev`, không cần render lại mỗi lần.

## Đã gỡ ngày 14/12/2026
Để dự án gọn, những thứ sau đã bị xoá. Lấy lại từ git ở commit `7e2887a` (commit cuối trước khi dọn), ví dụ `git checkout 7e2887a -- dancing-abc/src/circle`.

- Bốn video làm thử viết riêng: `DancingABC`, `SproutABC`, `LetterCircle`, `ZoomiesABC`, cùng các lệnh `render:circle`, `render:sprout`, `render:zoomies`.
- Khung video câm theo mốc điền tay (composition `Set-<bộ>`, lệnh `render:set`). Muốn xem một bộ chữ thì ghép nó với một bài hát.
- Lệnh `render:song` (nay là `npm run render -- song`), lệnh `bpm` (bước nhập bài đã tự dò nhịp).
- Sổ công thức so sánh video (`recipes.json`).

Ngày 14/12/2026 cũng đã xoá bộ test, tài liệu thiết kế (`docs/`), bài phân tích kênh và ảnh tham khảo (`refs/`). Lấy lại từ commit `e1623b3`.
