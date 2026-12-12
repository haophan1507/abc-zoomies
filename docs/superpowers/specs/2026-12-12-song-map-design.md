# Thiết kế: video chạy theo bài hát ("bản đồ bài hát")

*Ngày 12/12/2026. Trạng thái: chờ duyệt. Đã duyệt (kèm yêu cầu bổ sung ở mục 5.7).*

## 1. Mục đích
Người dùng cung cấp nhạc (file mp3 do phần mềm tạo nhạc sinh ra) và lời bài hát. Dự án phải tự biết lúc nào hát đến chữ nào, từ nào, để hình khớp với tiếng, rồi xuất video có tiếng sẵn sàng đăng YouTube. Hiện tại cả 14 bộ chữ đều chạy câm và mốc từng đoạn phải điền tay, nên chưa ra được video nào đăng được.

Bài mẫu: `ABC_Zoomies_Theme_Song.mp3` (3:00, 150 BPM, phách đầu 0,168 s). Cấu trúc đo được khi cho máy nghe thử:

| Thời điểm | Nội dung |
|---|---|
| 0:00–0:12 | Đọc liền A→Z, "1, 2, 3, 4, Let's dance!" |
| 0:13 | Điệp khúc: "A is for apple, chomp chomp chomp / B is for ball… / C is for cat… / Let's all shout and dance and pounce" |
| 0:26–0:51 | D→I, mỗi chữ một câu ("D goes dig, in the dirt we play") |
| 0:52 / 1:36 / 2:18 | Điệp khúc lặp lại |
| 1:04–1:36, 1:49–2:15, 2:31–2:43 | J→Q, R→X, Y–Z |
| 2:44–2:58 | Điệp khúc cuối, sau đó 2,7 s im lặng |

Mỗi câu dài khoảng 8 phách (3,2 s). Âm lượng −11,1 LUFS, đỉnh +1,0 dBTP (to hơn mức YouTube và bị vượt đỉnh).

## 2. Vì sao khung hiện tại không dùng được
Khung `AlphabetVideo` dùng `Cues`: intro → (nhóm nhảy → từng chữ của nhóm) × n → kết, mỗi chữ đúng một đoạn. Bài mẫu thì:
- A, B, C chỉ nằm trong điệp khúc và lặp 5 lần;
- mở đầu là đọc cả bảng chữ cái chứ không phải tiêu đề + 3 nhân vật;
- từ trong bài (dig, eat, fly, grow, hop, insect…) khác danh sách từ của bộ chữ (dog, egg, fish…);
- phần mềm tạo nhạc tự thêm bớt, lặp câu, nên lời người dùng đưa **không chắc khớp hoàn toàn** với tiếng.

## 3. Mục tiêu / Không làm / Không được xảy ra
**Mục tiêu**
- Một lệnh nhận file nhạc (+ lời nếu có) và sinh ra **bản đồ bài hát**: danh sách câu có mốc giây, loại câu, chữ và từ.
- Một composition dựng video từ bản đồ đó cho bất kỳ bộ chữ nào; chữ lặp bao nhiêu lần cũng được.
- Tiếng trong video đã chuẩn hoá âm lượng và giảm dần ở cuối cùng lúc với hình.
- Người dùng nhìn một bảng báo cáo là biết câu nào máy chắc, câu nào máy đoán, và sửa được bằng tay trong một file.

**Không làm (lần này)**
- Không đổi các composition `Set-<id>` hiện có và đường `Cues` cũ; chúng vẫn render y như trước.
- Không làm thumbnail, tiêu đề, mô tả; không làm biến thể bố cục giữa các bộ.
- Không hỗ trợ bài đổi tốc độ giữa chừng.
- Không hiện lời chạy kiểu karaoke.

**Không được xảy ra**
- Thẻ từ ghi sai từ so với tiếng hát mà không có cảnh báo.
- Chữ lên sân khấu lệch tiếng hát quá 1 phách mà không có cảnh báo.
- Video đăng lên thiếu một chữ cái nào đó của A→Z mà người dùng không biết.
- Chạy lại lệnh làm mất những chỗ người dùng đã sửa tay.
- Hình của `Set-zoomies` và các bộ khác thay đổi.

## 4. Các hướng đã cân nhắc
| Hướng | Ưu | Nhược |
|---|---|---|
| **A. Bản đồ bài hát: danh sách câu có mốc, khung dựng cảnh theo danh sách** *(đã chọn)* | Biểu diễn được điệp khúc lặp, đọc A→Z, câu thêm bớt; một file sửa tay được | Phải viết đường dựng cảnh mới bên cạnh `Cues` |
| B. Ép bài vào `Cues` hiện tại | Không đổi khung | A, B, C không có chỗ đứng; điệp khúc lặp không biểu diễn được |
| C. Điền mốc bằng tay trong Studio | Không cần nghe lời | ~50 câu mỗi bài, không làm nổi cho 20 video |

Người dùng xác nhận có lời sẵn nhưng lời không chắc khớp với tiếng. Vì vậy trong hướng A: **tiếng hát là căn cứ** cho việc câu nào thực sự được hát và hát lúc nào; **lời là từ điển** để sửa những từ máy nghe sai và tìm lại câu máy nghe sót *(Claude quyết định)*.

## 5. Thiết kế

### 5.1 Bản đồ bài hát
File `dancing-abc/src/songs/<songId>.json`, người đọc và sửa được:
```jsonc
{
  "audio": "songs/zoomies-theme.mp3",   // trong public/, đã chuẩn hoá âm lượng
  "bpm": 150, "firstBeatSec": 0.168,
  "endSec": 177.7,                        // hết tiếng (bỏ khoảng lặng cuối)
  "lines": [
    { "kind": "recite", "start": 0.44, "letters": [{ "letter": "A", "at": 0.44 }, …] },
    { "kind": "group",  "start": 10.1, "text": "1, 2, 3, 4, Let's dance!" },
    { "kind": "letter", "start": 13.26, "letter": "A", "word": "apple", "text": "A is for apple, chomp chomp chomp" },
    { "kind": "letter", "start": 26.0, "letter": "D", "word": "dig", "text": "D goes dig, in the dirt we play", "status": "guess" },
    …
  ]
}
```
- Mốc ghi bằng **giây** (dễ đối chiếu với tiếng); khung đổi sang phách bằng `bpm` và `firstBeatSec`.
- Một câu kết thúc khi câu sau bắt đầu; câu cuối kết thúc ở `endSec`.
- `status`: `"ok"` (mặc định, bỏ trống) hoặc `"guess"` (máy đoán mốc hoặc từ). Người dùng sửa xong một câu thì xoá `status` của câu đó.
- Ba loại câu:
  - `recite`: đọc liền nhiều chữ, có mốc từng chữ;
  - `letter`: câu của một chữ, có `word` (có thể thiếu → không hiện thẻ từ);
  - `group`: câu không thuộc chữ nào ("Let's all shout…", đếm nhịp, câu phần mềm tự thêm).

### 5.2 Lệnh nhập bài hát
```
npm run song -- <file.mp3> [--lyrics <lyrics.txt>] [--id <songId>] [--force]
```
Các bước:
1. **Âm thanh:** chuẩn hoá về −14 LUFS, đỉnh ≤ −1 dBTP bằng ffmpeg (2 lượt), ghi vào `public/songs/<songId>.mp3`. Làm ngay lúc nhập để tiếng nghe trong Studio chính là tiếng của video. Tìm `endSec` bằng dò khoảng lặng cuối.
2. **Nhịp:** BPM và phách đầu, dùng lại thuật toán của `scripts/detect-bpm.mjs` (tách thành hàm dùng chung).
3. **Nghe lời:** `remotion whisper transcribe --raw` (gói `@remotion/whisper-webgpu` + `@huggingface/transformers`, model `small.en` ~590 MB tải một lần, lưu ngoài repo). Kết quả là danh sách từ kèm mốc giây; lưu ở `sets-src/songs/<songId>/transcript.json` để chạy lại không phải nghe lại.
4. **Tách câu từ tiếng:**
   - chuỗi ≥ 5 chữ cái đơn liên tiếp → `recite`;
   - mẫu "`<chữ>` is for `<từ>`" / "`<chữ>` goes `<từ>`" → điểm bắt đầu một câu `letter`;
   - phần còn lại giữa hai điểm → `group` nếu dài ≥ 2 phách, ngắn hơn thì nhập vào câu trước.
5. **Đối chiếu với lời (nếu có):** so khớp mờ từng dòng lời với chuỗi từ nghe được (căn chỉnh theo từ, cho phép sai/thiếu/thừa).
   - Dòng lời khớp một câu đã tách → lấy `word` và `text` theo lời. Nếu cả câu khớp tốt mà riêng từ chính bị nghe khác (ví dụ nghe "A, wheel", lời ghi "apple") thì vẫn coi là chắc, không đánh dấu `guess`, nhưng báo cáo có mục riêng liệt kê "nghe được → lấy theo lời". Câu khớp yếu thì đánh dấu `guess` *(Claude quyết định)*.
   - Dòng lời có mẫu chữ cái nhưng tiếng không bắt được điểm bắt đầu (như V, Y trong bài mẫu) → chèn câu `letter` vào giữa hai câu lân cận, mốc lấy từ vùng từ khớp gần nhất hoặc chia đều theo phách, đánh dấu `guess`.
   - Dòng lời không tìm thấy trong tiếng → bỏ, ghi vào báo cáo.
   - Câu có trong tiếng mà không có trong lời → giữ như máy nghe, đánh dấu `guess`.
   - Dòng lời lặp (điệp khúc) được khớp với từng lần xuất hiện trong tiếng, kể cả khi số lần lặp khác với lời.
6. **Làm tròn mốc** về phách gần nhất (không quá ½ phách; lệch hơn thì giữ mốc nghe được và đánh dấu `guess`).
7. **Ghi file + báo cáo:** in bảng mỗi câu một dòng (mốc, loại, chữ, từ, trạng thái) và tổng kết: chữ nào của A→Z chưa có câu `letter`, bao nhiêu câu đoán. Nếu file bản đồ đã tồn tại thì **không ghi đè**: lệnh chỉ in báo cáo của file hiện có và ghi kết quả mới ra `<songId>.new.json` bên cạnh để so sánh. Chỉ `--force` mới ghi đè. Cách này giữ được mọi kiểu sửa tay (sửa mốc, xoá câu, thêm câu, sửa `bpm`) *(Claude quyết định)*.

File lời là văn bản thường, mỗi câu một dòng; dòng trống và nhãn trong ngoặc vuông (`[Chorus]`, `[Verse 1]`) bị bỏ qua; điệp khúc viết một lần hay viết lặp đều được. Lưu ở `sets-src/songs/<songId>/lyrics.txt`.

Không có `--lyrics` thì bỏ bước 5; mọi `word` lấy theo máy nghe và đánh dấu `guess`.

### 5.3 Dựng cảnh từ bản đồ
Component mới `SongVideo` (cạnh `AlphabetVideo`), dùng lại các cảnh và hiệu ứng hiện có; các cảnh vẫn nhận `t` và `len` tính bằng phách.

| Câu | Cảnh |
|---|---|
| `recite` | Cả 26 chữ đứng 3 hàng như đoạn kết hiện tại; mỗi chữ bật nhảy và chữ cái phía trên phóng to đúng lúc tên nó được hát (`letters[].at`) |
| `letter` | `LetterScene` hiện tại: chữ rơi xuống, "Aa", thẻ từ lấy từ `word` của câu, vẫy, động tác, bật đi. Chữ lặp lại thì cảnh lặp lại |
| `group` | Nhóm nhảy với các chữ của những câu `letter` đứng ngay trước nó (tính ngược tới câu `group`/`recite` gần nhất, tối đa 9 chữ; không có chữ nào → cả 26 chữ). Dùng lại `Group`/`LetterRow` của `Chorus`, nhưng mốc rơi xuống và rời đi co giãn theo độ dài câu; chỉ điểm danh từng chữ khi câu dài ≥ 12 phách. Câu `group` ngắn hơn 4 phách nhập vào câu trước |
| câu `group` cuối bài | Đoạn kết: cả 26 chữ, pháo giấy, lời chào của bộ (`texts.goodbye`), kéo dài tới `endSec`. Các câu `letter` trước nó (A, B, C của điệp khúc cuối) vẫn là cảnh chữ bình thường. Đoạn kết ngắn hơn 16 phách thì dùng bản rút gọn: 26 chữ rơi nhanh, bỏ điểm danh, lời chào hiện ở khoảng 40% độ dài. Bài kết thúc bằng câu `letter` thì lời chào hiện đè lên 4 phách cuối |

Quy tắc khác *(Claude quyết định)*:
- **Tiêu đề bộ** (`set.title`) phải thấy được trong 3 giây đầu. Nếu trước câu đầu tiên có ≥ 4 phách trống thì dùng `Intro` hiện tại; không thì tiêu đề rơi xuống phía trên trong câu đầu rồi bay đi.
- **Dải chữ phía trên:** một chữ đổi thành nhân vật sau khi câu `letter` đầu tiên của nó kết thúc. Ẩn trong `recite` và đoạn kết.
- **Màu sân khấu:** màu của chữ trong câu `letter`, màu trung tính ở các câu khác (dùng lại `stageColor`).
- **Khoảng không lời:** ngắn hơn 2 phách thì câu trước kéo dài; dài hơn thì nhóm chữ gần nhất tiếp tục nhảy.
- **Câu `letter` ngắn hơn 2 phách** là lỗi (báo trong lệnh nhập và trong Studio), như mức tối thiểu hiện nay.
- **Cuối video:** hình và tiếng cùng giảm dần trong 20 khung hình cuối; độ dài video = `endSec` + 0,5 s.
- **Từ không chứa chữ cái** thì không tô chữ nào, trừ khi câu khai báo `hi`.

### 5.4 Ghép bài hát với bộ chữ
`dancing-abc/src/songs/registry.ts` liệt kê các cặp (bài, bộ). Mỗi cặp sinh một composition `Song-<songId>-<setId>`.
- Bộ vẽ bằng code không gắn với đồ vật nên ghép được với mọi bài.
- Bộ ảnh (Zoomies, Ocean) ghép được, nhưng lệnh render in cảnh báo cho những chữ mà từ trong bài khác từ của bộ.
- Bài mẫu ghép trước với bộ `sticker` *(Claude quyết định; người dùng đổi tự do)*.

### 5.5 Lệnh render
```
npm run render:song -- <songId> <setId> [--draft]     → out/<songId>-<setId>.mp4
```
Lệnh từ chối render bản chính (không `--draft`) khi bản đồ còn thiếu chữ nào của A→Z, trừ khi thêm `--allow-missing`. Bản nháp luôn render được.

### 5.6 Kiểm tra trong Studio
Bật `showCues` thì góc màn hình hiện câu đang chạy: loại, chữ, từ, `text`; câu `guess` hiện màu đỏ. Người dùng nghe, thấy lệch thì sửa `start`/`word` trong file json và đổi `status` thành `"edited"`.

### 5.7 Kiểu hoạt cảnh thay được *(người dùng yêu cầu khi duyệt)*
Không phải lúc nào chữ cũng rơi xuống rồi nhảy; sau này còn thêm kiểu mới. Vì vậy cảnh không gắn cứng với loại câu:

- **Sổ đăng ký cảnh** `src/engine/scenes/registry.ts`: mỗi loại câu (`recite`, `letter`, `group`, `finale`) có một danh sách kiểu cảnh có tên. Mọi kiểu cùng loại nhận chung một bộ tham số (câu đang chạy, `t`, `len`, các chữ liên quan) nên thay nhau được.
- **Thêm kiểu mới = thêm một file cảnh + một dòng trong sổ đăng ký.** Không sửa `SongVideo`, bản đồ bài hát hay bộ chữ.
- **Bộ biên đạo** (`choreo`): một cấu hình nhỏ có tên, liệt kê những kiểu được dùng cho từng loại câu, ví dụ `{ letter: ["drop", "slide", "pop"], group: ["row", "wave"] }`. Mỗi cặp (bài, bộ chữ) trong `songs/registry.ts` chọn một bộ biên đạo; mặc định là `classic` (chỉ các cảnh hiện có).
- **Cách chọn kiểu cho từng câu:** xoay vòng theo thứ tự xuất hiện, cố định giữa các lần render (không ngẫu nhiên). Chữ lặp lại (A, B, C trong điệp khúc) mỗi lần lặp dùng kiểu kế tiếp, nên 5 lần điệp khúc không giống hệt nhau.
- **Ghi đè từng câu:** thêm `"scene": "slide"` vào một câu trong bản đồ bài hát để ép kiểu cho câu đó.
- **Loại câu mới sau này** (ví dụ câu đếm số, câu phonics) thêm bằng cách khai báo loại trong bản đồ và đăng ký cảnh cho nó; loại lạ chưa có cảnh thì dựng như `group` và báo cảnh báo.

Đợt này làm sẵn *(Claude quyết định; thêm bớt tuỳ người dùng)*:
| Loại câu | Kiểu | Mô tả |
|---|---|---|
| `letter` | `drop` | cảnh hiện có: rơi xuống, vẫy, động tác, bật đi |
| `letter` | `slide` | chạy vào từ một bên, dừng giữa sân khấu làm động tác, chạy ra bên kia |
| `letter` | `pop` | chữ "Aa" to hiện trước, nhân vật phóng to bật ra từ chữ đó, thu nhỏ biến mất |
| `group` | `row` | cảnh hiện có: rơi xuống thành hàng và nhảy |
| `group` | `wave` | cả hàng chạy vào từ bên cạnh, làm sóng lần lượt từ trái sang phải |
| `recite`, `finale` | một kiểu mỗi loại | như mục 5.3 |

Bộ biên đạo `mix` dùng tất cả các kiểu trên; bài mẫu render với `mix`.

## 6. Kiểm tra hoàn thành
- Test tự động cho phần tách câu và đối chiếu lời, dùng bản nghe thật của bài mẫu làm dữ liệu cố định, cộng các ca "xào nấu": lời thiếu một câu, điệp khúc lặp nhiều hơn lời, từ bị nghe sai, câu thừa không có trong lời.
- Test cho việc đổi bản đồ thành các cảnh đang chạy tại một phách (tương tự `activeAt` hiện có).
- Với bài mẫu **không có lời**: tìm đúng 5 điệp khúc, đoạn đọc A→Z, và câu `letter` cho ít nhất 24/26 chữ; V và Y được báo là thiếu.
- Với bài mẫu **có lời**: đủ 26 chữ, từ trên thẻ đúng theo lời. *(Cần người dùng đưa file lời của bài mẫu; bản nghe thật của bài mẫu được lưu vào `test/fixtures/` làm dữ liệu test.)*
- `npm test` qua; các test và composition cũ không đổi.
- Test: mọi kiểu trong sổ đăng ký đều được ít nhất một bộ biên đạo dùng; việc chọn kiểu cho cùng một bản đồ luôn cho cùng kết quả; chữ lặp lại nhận kiểu khác lần trước khi bộ biên đạo có ≥ 2 kiểu.
- Ảnh tĩnh của từng kiểu cảnh mới (`slide`, `pop`, `wave`) ở giữa cảnh trông đúng, không đè lên thẻ từ hay dải chữ.
- Render bản nháp `Song-zoomies-theme-sticker` không lỗi, có tiếng; ảnh tĩnh ở 6 mốc (đọc A→Z, điệp khúc, một chữ ở giữa, câu nhóm, chữ lặp lần 2, đoạn kết) trông đúng.
- File tiếng sau chuẩn hoá đo được −14 ± 0,5 LUFS.

## 7. Để người làm tự quyết
Thuật toán so khớp mờ cụ thể; chuyển động chi tiết của các kiểu cảnh mới; bố cục chi tiết của cảnh `recite` và của tiêu đề khi không có khoảng trống đầu bài; hình thức bảng báo cáo; tên hàm và cách chia file.
