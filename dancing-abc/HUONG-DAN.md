# Video "Chữ cái nhảy múa" (Remotion)

## Gắn nhạc theo "bản đồ bài hát" (cách làm chính cho video có tiếng)
Video chạy theo bài hát: mỗi câu hát là một cảnh. Thiết kế: `../docs/superpowers/specs/2026-12-12-song-map-design.md`.

**Một lệnh từ file nhạc ra bản nháp** (không phải sửa code; bài nào cũng ghép được với bộ chữ nào):
```
npm run make -- <file.mp3> --lyrics <lyrics.txt>
```
- Chạy lần lượt: nhập bài (bước 1 bên dưới, in bảng báo cáo) rồi render bản nháp `out/<songId>-<setId>-draft.mp4`.
- Thêm `--final` để ra bản 1080p (bị từ chối nếu quá giống video gần đây, xem mục "Sổ công thức"), `--choreo classic` để chỉ dùng kiểu cảnh cũ, `--id <songId>` để đặt tên bài.
- Chạy lại với bộ chữ khác thì bước nhập dùng lại kết quả cũ (vài giây); bản đồ đã sửa tay được giữ nguyên, trừ khi thêm `--force`.
- `--set` nhận nhiều bộ cách nhau dấu phẩy (`--set neon,chalk,sticker`) hoặc `--set all`: bài chỉ nhập một lần, rồi render lần lượt từng bộ để chọn. Một bộ lỗi không làm dừng các bộ còn lại. Thêm `--new-only` để bỏ qua những bộ đã có video.
- Không ghi `--set` thì dự án tự chọn bộ chữ: ưu tiên bộ ảnh có hình vẽ đúng các từ của bài; không có thì lấy một bộ vẽ bằng code (mỗi bài một bộ khác nhau, chạy lại vẫn ra cùng bộ). Bảng báo cáo lúc nhập bài in mục "Bộ chữ hợp với bài" để bạn thấy lựa chọn và tự đổi bằng `--set <tên>`.

Các bước bên dưới là từng phần của lệnh trên, dùng khi cần làm riêng.

**1. Nhập bài hát** (cần Node 24+, ffmpeg; lần đầu tải model nghe lời ~590 MB):
```
npm run song -- <file.mp3> --id <songId> --lyrics <lyrics.txt>
```
- Chuẩn hoá âm lượng về −14 LUFS → `public/songs/<songId>.mp3`; dò BPM, phách đầu, chỗ hết tiếng.
- Nghe lời, tách thành từng câu, đối chiếu với lời → ghi `src/songs/<songId>.json` và in bảng báo cáo.
- Lời (`--lyrics`) không cần khớp hoàn toàn: tiếng hát quyết định câu nào được hát và lúc nào, lời chỉ dùng để sửa từ máy nghe sai. Dòng trống và nhãn `[Chorus]` bị bỏ qua; điệp khúc viết một lần là đủ. Không có lời vẫn chạy, nhưng mọi từ bị đánh dấu ĐOÁN.
- Chạy lại lệnh **không ghi đè** bản đồ đã có (kết quả mới ra `<songId>.new.json`); thêm `--force` để ghi đè. Nếu file nhạc đã đổi (nhạc render lại) mà trùng `--id`, lệnh dừng lại và không đụng vào gì: dùng `--force` để nhập lại từ đầu hoặc `--id` khác.

**2. Kiểm tra và sửa tay:** `npm run dev`, mở `Song-<songId>-<setId>`, bật `showCues`. Câu máy đoán hiện nền đỏ. Sửa thẳng trong `src/songs/<songId>.json`:
- `start` (giây) của từng câu, `letter`, `word`; sửa xong thì xoá `"status": "guess"`.
- Máy nhận ra các kiểu câu của chữ: "A is for apple", "A goes…", và "A, A, apple…" (đọc tên chữ hai ba lần rồi tới từ). Chữ nào máy nghe sai tên thì lời sẽ kéo lại đúng chỗ; bảng báo cáo ghi rõ từng chỗ đã sửa hoặc chèn.
- 3 loại câu: `recite` (đọc liền A→Z), `letter` (câu của một chữ), `group` (câu chung, ví dụ "Let's all shout…").
- Sửa sai thì biết ngay: câu sai thứ tự, câu của chữ ngắn hơn 2 phách, hoặc trường viết sai sẽ hiện băng đỏ ngay trên khung hình, ghi rõ chỗ cần sửa. Một bản đồ hỏng không làm mất các composition khác.
- Ép kiểu cảnh cho một câu: thêm `"scene": "slide"`.

**3. Xem trong Studio (không bắt buộc):** composition `Song` nhận bản đồ, bộ chữ và bộ biên đạo qua bảng props. Muốn một cặp có tên riêng `Song-<songId>-<setId>` trong danh sách thì thêm một dòng vào `PAIRINGS` trong `src/songs/registry.ts`. Render thì không cần khai báo gì. Bộ ảnh (zoomies, ocean) ghép được nhưng sẽ cảnh báo những chữ có từ khác với hình.

**4. Render:**
```
npm run render:song -- <songId> <setId> --draft    # out/<songId>-<setId>-draft.mp4
npm run render:song -- <songId> <setId>            # bản 1080p; bị từ chối nếu còn thiếu chữ nào của A→Z
```
Bài thật sự không hát đủ 26 chữ thì thêm `--allow-missing`.

**Kiểu hoạt cảnh và bộ biên đạo**
| Loại câu | Kiểu có sẵn |
|---|---|
| `intro` | `title` (tên bộ chữ và ba bạn nhảy ra), `countdown` (ba bạn đứng vạch xuất phát, số 3-2-1 rồi "GO!") |
| `letter` | `drop` (rơi xuống), `slide` (chạy vào từ trái, chạy ra bên phải), `pop` (bật ra từ chùm sao); `actDrop`, `actRun`, `actPop` (nhân vật đứng giữa khung và diễn đúng động tác trong lời hát) |
| `group` | `row` (rơi thành hàng rồi nhảy), `wave` (chạy vào, làm sóng trái→phải), `zoomChorus` (lao ngang hai lần, ba chữ đầu bật to, cả hàng chạy vào, vẫy rồi bật đi) |
| `recite` | `rows` (mỗi chữ đáp xuống đúng lúc tên nó được hát) |
| `finale` | `party` (cả 26 chữ, pháo giấy, lời chào), `zoomParty` (nhảy, làm sóng, chào đúng câu hát, rồi cả nhóm lao khỏi khung ở tiếng "Zoom!") |

- Bộ biên đạo (`src/engine/song/choreo.ts`) liệt kê những kiểu một video được dùng: `classic` (chỉ kiểu cũ), `mix` (các kiểu chung), `zoom` (bài hát có động tác theo lời: `countdown`, ba kiểu `act…`, `zoomChorus`, `zoomParty`; điệp khúc giới thiệu trước 8 chữ sắp hát; dải chữ trên cùng làm sóng ở điệp khúc và chữ hát lại thì nhún). Kiểu được xoay vòng cố định: hai chữ liền nhau không bao giờ cùng kiểu, chữ lặp lại (điệp khúc) mỗi lần một kiểu.
- **Thêm kiểu mới:** viết một file cảnh trong `src/engine/scenes/` (nhận `{ shot, t }`), đăng ký một dòng trong `src/engine/scenes/registry.ts`, rồi thêm tên vào một bộ biên đạo. Test sẽ báo nếu quên một trong ba bước.

Bài mẫu: `Song-zoomies-theme-sticker` (lời ở `../sets-src/songs/zoomies-theme/lyrics.txt` là lời dựng lại từ máy nghe, thay bằng lời thật rồi chạy lại với `--force`).

## Sổ công thức (tránh video na ná nhau)
YouTube hạn chế nội dung làm hàng loạt theo một khuôn. File `recipes.json` ghi lại mỗi bản 1080p đã xuất gồm những gì, và lệnh render so video mới với **5 video gần nhất** trước khi chạy. Thiết kế: `../docs/superpowers/specs/2026-12-14-recipe-ledger-design.md`.

| Lớp | Ghi lại | Coi là khác khi |
|---|---|---|
| 1. Dạng video | hiện chỉ có `song-az` (bài hát A→Z) | tên khác |
| 2. Nội dung | 26 từ hiện trên hình | khác từ 9 từ trở lên |
| 3. Thế giới | nền của bộ chữ và các nơi chốn có dùng | nền khác, hoặc danh sách nơi chốn khác |
| 4. Nhân vật | bộ chữ | bộ khác |
| 5. Biên đạo | bộ biên đạo | bộ khác |

- **Luật:** video mới phải khác từng video trong 5 video gần nhất ở ít nhất 3 lớp, trong đó có lớp 1 hoặc lớp 2. Đổi bộ chữ và biên đạo trên cùng một bài là chưa đủ.
- Bản nháp chỉ in bảng so sánh và cảnh báo. Bản 1080p (`--final`, hoặc `render:song` không có `--draft`) bị từ chối trước khi render; vẫn muốn xuất thì thêm `--allow-similar`.
- Bản 1080p render xong thì tự được ghi vào sổ. Xuất lại cùng bài cùng bộ chữ thì dòng cũ được thay.
- Bài hát không tính là một lớp, nhưng dùng lại bài trong 5 video gần nhất sẽ có một dòng cảnh báo.
- `npm run recipes`: xem sổ và gợi ý bộ chữ, biên đạo lâu chưa dùng.
- Video đã render nhưng không đăng: xoá mục của nó trong `recipes.json`. Sổ sửa tay bị hỏng thì bản 1080p dừng lại và báo chỗ sai, file không bị ghi đè.
- Bốn video dạng cũ (Dancing ABC, Sprout ABC, Vòng tròn chữ cái, Zoom Zoom ABC) không tự vào sổ. Nếu đã đăng, thêm tay mỗi video một mục, `format` đặt tên riêng (ví dụ `"circle"`), `words` đủ 26 từ.
- Bộ chữ vẽ được nơi chốn thì khai trong `src/sets/<bộ>/places.ts` (xem bộ Zoomies).
- Ba con số của luật (5 video, 3 lớp, 9 từ) nằm ở `RULE` trong `src/recipes/recipe.ts`.

## Cấu trúc video (tính theo phách nhạc)
| Đoạn | Độ dài | Nội dung |
|---|---|---|
| Hook | `introBeats` (mặc định 8 phách) | A, B, C nhảy vào đúng phách 1-2-3, nhảy rồi bay đi |
| Diễu hành | 26 × `beatsPerLetter` (mặc định 2 phách/chữ) | Từng cặp Aa, Bb… lên sân khấu, nhảy, rồi bay vào dải tiến độ ở trên |
| Party | phần còn lại của bài | Cả 26 chữ bay xuống sàn nhảy, nhảy đồng loạt (đổi điệu mỗi 8 phách); đèn spotlight nhảy từ A→Z theo từng phách |
| Kết | `outroBeats` (4 phách) | Cả nhóm nhảy lên rồi giữ dáng "ta-da", không có outro dài |

5 điệu nhảy: `hop` (bật nhảy), `sway` (lắc lư), `jacks` (dang tay chân), `twist` (uốn éo), `spin` (xoay vòng mỗi 4 phách).

## Video "ABC Song – Sprout Friends" (composition `SproutABC`, ~2:07)
Dùng 26 nhân vật Sprout Jelly (ảnh Gemini), mỗi chữ có 6 tư thế: đứng, nháy mắt, nháy một mắt, nhảy, xoay, vẫy tay.
| Đoạn | Phách (110 BPM) | Nội dung |
|---|---|---|
| Intro | 0–8 (0–4s) | Tiêu đề "ABC Song", A, B, C nhảy vào chào rồi bay đi |
| A→Z | 8 phách/chữ (~4.4s) | Nhảy vào sân khấu → hiện "Aa" + "A is for Apple" → nháy mắt, nháy một mắt → nhảy cao + nổ màu → xoay → vẫy tay → bay lên thanh chữ cái phía trên |
| Kết | 16 phách (~9s) | Cả 26 chữ xuống sân khấu nhảy cùng nhau, "Yay! A to Z!", rồi "Bye bye! See you!" |

- Đổi từ ví dụ (Apple, Ball…) và màu chữ: `src/sprout/data.ts` (`LETTERS`). Muốn dùng J kiểu mới: đặt `SHEET = { J: "J2" }`.
- Ảnh tư thế: `public/letters/actions/` (cắt từ `public/letters/raw/actions/` bằng `node scripts/cut-actions.mjs`).
- Có nhạc: điền `musicFile`, `bpm`, `firstBeatSec` ở panel props (hoặc `defaultSproutProps`), dò bằng `node scripts/detect-bpm.mjs`.
- Lệnh: `npm run render:sprout:draft` (nháp) / `npm run render:sprout` (1080p → `out/sprout-abc.mp4`)

## Video "Vòng tròn chữ cái" (composition `LetterCircle`, ~1:58)
Mốc thời gian tính ở 110 BPM:
| Đoạn | Thời gian | Nội dung |
|---|---|---|
| Conga | 0–17s | Chữ nhảy vào từ bên phải, nối đuôi, uốn thành vòng lớn. Mỗi chữ vào thì chữ to ở giữa bật ra kèm hiệu ứng nổ màu |
| Solo | 18–75s | Vòng xoay chậm. Lần lượt A→Z nhảy vọt vào giữa, to lên 2.5 lần, chữ thường hiện bên cạnh (Aa), nổ màu, nền chớp màu chữ, cả vòng giơ tay cổ vũ; 4 phách/chữ rồi nhảy về chỗ |
| Party | 75–116s | Vòng xoay nhanh rồi đổi chiều, đổi điệu nhảy mỗi 8 phách, 2 làn sóng A→Z (từng chữ bật cao + nổ màu), spotlight chữ phía trước |
| Kết | 116–118s | Vòng dừng, cả nhóm nhảy "ta-da" |

- Hàng chữ phía trước luôn đọc A→Z từ trái sang phải.
- Độ dài: `totalBeats` (mặc định 216 phách ≈ 1:58 ở 110 BPM, tối thiểu 180). Nhạc dài hơn sẽ bị cắt và tự giảm âm lượng 2 giây cuối.
- Chỉnh tốc độ xoay hoặc thời điểm đổi chiều trong `speedKeys` (file `src/circle/LetterCircle.tsx`).
- Lệnh: `npm run render:circle:draft` (nháp) / `npm run render:circle` (1080p → `out/letter-circle.mp4`)

## Khi có nhạc
1. Chép file nhạc vào `public/`, ví dụ `public/music.mp3`
2. Dò BPM và phách đầu:
   ```
   node scripts/detect-bpm.mjs public/music.mp3
   ```
3. Điền kết quả vào `defaultSongProps` trong `src/song.ts`:
   ```ts
   musicFile: "music.mp3",
   bpm: 112,            // từ bước 2
   firstBeatSec: 0.52,  // từ bước 2
   ```
   Độ dài video tự khớp với độ dài bài hát.
4. Xem thử: `npm run dev` (mở Remotion Studio, chỉnh props ngay ở panel bên phải)

Nếu chữ nhảy nhanh/chậm gấp đôi so với nhạc → dùng `bpm/2` hoặc `bpm*2`.
Nếu bài hát có lời đọc A, B, C… thì chỉnh `introBeats` và `beatsPerLetter` để chữ cái xuất hiện đúng lúc hát.

## Render tối ưu cho máy này
Máy: i5-10210U (4 nhân/8 luồng), RAM 8 GB, GPU Intel UHD. Cấu hình đã đặt sẵn trong `remotion.config.ts`:

| Thiết lập | Giá trị | Lý do |
|---|---|---|
| FPS | 30 | Đủ cho YouTube; 60 fps tốn gấp đôi thời gian |
| OpenGL | `angle` (dùng GPU onboard) | Nhanh hơn ~13% so với mặc định (benchmark) |
| Số luồng | 3 | Tăng luồng không nhanh hơn (CPU laptop bị giới hạn nhiệt) mà tốn RAM |
| JPEG quality | 92 | Tránh vệt màu trên nền gradient |
| CRF | 18 | Bản master đẹp để YouTube nén lại |

Lệnh:
```
npm run render:draft   # bản nháp 960x540, nhanh ~3 lần → out/draft.mp4
npm run render         # bản 1080p để đăng → out/dancing-abc.mp4
```

Mẹo khi render:
- Đóng Chrome/Zalo/app nặng trước khi render (máy chỉ còn ~2 GB RAM trống).
- Cắm sạc, chọn chế độ nguồn "Best performance" của Windows: CPU laptop chạy chậm hẳn khi dùng pin.
- Chỉnh sửa thì xem trong `npm run dev` (Studio), không cần render lại mỗi lần.

## Video "Zoom Zoom ABC" (composition `ZoomiesABC`, 2:00, bản xem thử chưa gắn nhạc)
Thứ tự: intro → nhóm A–G nhảy chung → từng chữ A…G → nhóm H–P → H…P → nhóm Q–V → Q…V → nhóm W–Z → W…Z → cả 26 chữ + "See you soon!". Nhóm chữ sửa ở `GROUPS` trong `src/zoomies/data.ts` (bảng mốc giây bên dưới là của bản cũ theo bài hát).
Dùng bộ chữ Zoomies (2D phẳng, thân chữ là con vật/đồ vật trong bài) và bài `public/zoomies-song.mp3` (100 BPM, phách đầu 0,603s).
| Đoạn | Thời gian | Nội dung |
|---|---|---|
| Intro | 0–5s | Tiêu đề "Zoom Zoom ABC" rơi từng chữ, A-O-X rơi xuống, vẫy rồi tan thành sao |
| Điệp khúc 1/2/3 | 5–15s, 34–44s, 63–73s | Hàng 8 chữ sắp tới rơi xuống nhảy, điểm danh từng chữ |
| A–H, I–P, Q–X | 15–34s, 44–63s, 73–92s | Mỗi chữ 1 ô nhịp: rơi xuống nảy → "Aa" → từ → vẫy → động tác → bật lên tan thành sao |
| Y, Z | 92–97s | Bridge |
| Điệp khúc cuối + "Zoom!" | 97–110s | Cả 26 chữ nhảy, pháo giấy, "See you soon!" |
- Mốc đoạn bài hát: `SEC` trong `src/zoomies/data.ts`; từ, động tác, màu: `LETTERS` cùng file.
- Ảnh tư thế: `public/sets/zoomies/` (cắt bằng `node scripts/cut-set.mjs zoomies [chữ]` từ `../sets-src/zoomies/raw/zoomies_<chữ>.png` hoặc `zm_<chữ>.png`). Đủ 26 chữ; chữ nào chưa có ảnh sẽ tự hiện bản chữ tròn thay thế.
- Muốn gắn nhạc: đổi `musicFile` thành `"zoomies-song.mp3"` (trong Studio hoặc `defaultZoomiesProps`).
- Lệnh: `npm run render:zoomies:draft` (nháp) / `npm run render:zoomies` (1080p → `out/zoomies-abc.mp4`)

## Video "Zoomies Sing It" (bản dài, ~3:27)
Bài gốc dài 1:56 được nối thành một bài liền 3:25: hát hết lượt 1 đến hết đoạn Y–Z, quay lại điệp khúc đầu, hát lượt 2 đến hết. Lượt 2 lệch đúng 164 phách nên mọi thứ vẫn khớp nhịp.

```bash
npm run loop -- zoomies-sing-it                               # tạo public/songs/zoomies-sing-it-x2.mp3 và src/songs/zoomies-sing-it-x2.json
npm run render:song -- zoomies-sing-it-x2 zoomies --draft     # bản nháp 960×540
npm run render:song -- zoomies-sing-it-x2 zoomies             # bản 1080p
node scripts/song-stills.mjs zoomies-sing-it-x2 zoomies zoom <thư mục> 20 b176.4   # xuất ảnh tại giây 20 và phách 176,4 để soát nhanh
```

- Sửa lời hay mốc giờ ở **bản gốc** `src/songs/zoomies-sing-it.json`, rồi chạy lại `npm run loop`. Không sửa tay file `-x2.json`: lệnh loop ghi đè nó.
- Điểm cắt và điểm quay lại nằm trong `CUTS` của `scripts/loop-song.mjs` (cắt ở 95,09 s, quay lại 6,52 s, đệm 31 ms).
- `render:song` tự lấy biên đạo của cặp ghép trong `src/songs/registry.ts` (ở đây là `zoom`); `--choreo <tên>` vẫn ghi đè được.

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

**Trường mới của bản đồ bài hát** (đều không bắt buộc, bài cũ không cần):
- `places`: `[{ "at": <giây>, "place": "park|jungle|road|stars|party", "time": "day|night" }]`. Nền đổi sang nơi đó (mờ dần trong 1 phách). Bộ chữ nào không vẽ được nơi đó thì giữ nền cũ. Bộ Zoomies vẽ ở `src/sets/zoomies/Scenery.tsx`, màu ở `sceneryColors.ts` (màu nền phải nhạt hơn nhân vật, có test giữ).
- `cues` trong một câu: mốc giây cho cảnh của câu đó. Câu chữ cái: `act` (lúc bắt đầu động tác), `pose` (lúc đổi sang tư thế động tác, ví dụ chữ E giữ đến tiếng "crack" thứ ba). Câu kết: `goodbye` (lúc hiện lời chào), `zoom` (lúc cả nhóm lao đi).
- `card`: dòng chữ bật lên khi câu đó bắt đầu ("One more time!").
- `tailSec`: số giây hình còn giữ sau khi hết nhạc (mặc định 0,5).

**Khai động tác cho một bộ chữ** (`move` trong `set.ts`, xem `src/sets/zoomies/set.ts`): mỗi chữ một `MoveDef` gồm `kind` (`reach` vươn, `bounce` nảy, `tuck` cuộn, `run` chạy, `shake` rung, `spin` xoay, `swing` đu, `stomp` giậm) và tuỳ chọn `dir` (hướng chạy: -1 trái, 1 phải), `pace`, `roll`, `hang`, `laps`, `prop` (`glint`, `dust`, `zz`, `wave`, `beep`). Ảnh không bao giờ bị lật: chữ nào trong ảnh nhìn sang trái thì cho chạy sang trái. Bộ chữ không khai `move` vẫn dùng được biên đạo `zoom`, nhân vật chỉ đứng nhún.

## Ảnh gốc đã xoá cho nhẹ
Ảnh lưới gốc (`sets-src/zoomies/raw/`, `public/letters/raw/`) và ảnh xem thử đã được xoá sau khi cắt xong; video chỉ cần ảnh tư thế đã cắt. Muốn cắt lại thì lấy ảnh gốc từ git:
```
git checkout 82b2c54 -- zoomies/raw dancing-abc/public/letters/raw   # rồi chuyển zoomies/raw/* vào sets-src/zoomies/raw/
```
(Ảnh gốc U và Z của Zoomies không có trong git, đã được bỏ vào Thùng rác.)
