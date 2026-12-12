# Thiết kế: khung video dùng chung cho ~20 bộ chữ cái

*Ngày 12/12/2026. Trạng thái: chờ duyệt. Đã qua một vòng đọc thử của reviewer.*

## 1. Mục đích
Kênh YouTube nhạc thiếu nhi đi theo chiến lược "mỗi video một lớp áo mới" (xem `phan-tich-2-channel.md`): cùng một khung bài ABC, mỗi video là một **bộ nhân vật chữ cái** khác nhau. Mục tiêu là có tổng khoảng **20 bộ**, mỗi bộ thành **một video riêng** (~2 phút, 1080p, 30 fps).

Hiện tại mỗi video là một component viết riêng vài trăm dòng (`SproutABC`, `ZoomiesABC`), nên thêm một bộ là phải viết lại cả video. Thiết kế này tách phần chung ra thành **một khung video**, để mỗi bộ mới chỉ còn là **dữ liệu + nguồn hình nhân vật**.

## 2. Mục tiêu / Không làm / Không được xảy ra
**Mục tiêu**
- Một khung video dùng chung, lấy từ `ZoomiesABC` hiện tại (intro → nhảy theo nhóm A–G / H–P / Q–V / W–Z → từng chữ một ô nhịp → cả 26 chữ nhảy và chào tạm biệt).
- Thêm một bộ mới = thêm một thư mục `src/sets/<id>/` (file dữ liệu) + hình nhân vật, và nó tự xuất hiện thành một composition trong Remotion Studio.
- Hai loại nguồn nhân vật dùng chung một giao diện:
  - **Ảnh (sprite):** 26 tấm lưới 3×2 tạo bằng Gemini, cắt thành 6 tư thế như Zoomies.
  - **Vẽ bằng code:** chữ dựng bằng font/SVG có mặt, tay, chân; có đủ 6 tư thế.
- Nhạc theo **cách kết hợp**: mỗi bộ tự khai báo file nhạc, BPM, phách đầu, từ và động tác của từng chữ. Chưa có nhạc thì video chạy không tiếng, theo nhịp mặc định 100 BPM.
- Tổng cộng: Sprout + Zoomies (đã có) + **18 bộ mới**, khoảng 10 bộ dùng ảnh Gemini và 8 bộ vẽ bằng code.

**Không làm (lần này)**
- Không chuyển `SproutABC`, `LetterCircle`, `DancingABC` sang khung mới. Chúng vẫn giữ nguyên và vẫn render được.
- Không sáng tác hay tạo nhạc. Bài nhạc riêng cho từng bộ do người dùng cung cấp sau.
- Không hỗ trợ bài đổi tốc độ giữa chừng.
- Không làm thumbnail, tiêu đề, mô tả YouTube.

**Không được xảy ra**
- Video Zoomies sau khi chuyển sang khung mới **trông khác** bản hiện tại (phải giống từng khung hình, trừ sai lệch nhỏ do nén ảnh).
- Các bộ trông như cùng một video chỉ đổi màu. Mỗi bộ phải có nền, bảng màu, font chữ và câu chữ trên màn hình của riêng nó.
- Nhân vật giống nhân vật của kênh khác (Alphabet Lore, RiRi…) hoặc dùng thương hiệu thật (ví dụ không dùng "LEGO").
- Nhạc bị lệch phách khi đổi bài.

## 3. Ràng buộc
- Remotion 4.0.548, React 19, TypeScript; máy render là laptop yếu (cấu hình trong `remotion.config.ts`, giữ nguyên).
- Ảnh Gemini được tạo qua Claude in Chrome trên tài khoản Gemini miễn phí, nên bị **giới hạn lượt tạo ảnh mỗi ngày**: mỗi bộ cần 26 lượt, chưa tính tạo lại.
- Người dùng muốn **xoá ảnh gốc sau khi cắt xong** để nhẹ bộ nhớ. Chỉ giữ ảnh tư thế đã cắt và `meta.json`.
- `public/` được đóng gói khi render, nên chỉ để trong đó những gì video thực sự dùng.

## 4. Các hướng đã cân nhắc
| Hướng | Ưu | Nhược |
|---|---|---|
| **A. Khung dùng chung + dữ liệu từng bộ** *(đã chọn)* | Bộ thứ 2 đến 20 làm nhanh; sửa lỗi một chỗ là cả 20 video cùng được sửa | Phải tách khung một lần từ đầu, và phải kiểm tra để Zoomies không bị đổi |
| B. Chép `ZoomiesABC` cho từng bộ | Mấy bộ đầu làm nhanh | 20 bản sao, mỗi lần sửa phải sửa 20 chỗ |
| C. Toàn bộ vẽ bằng code | Không tốn lượt Gemini | Nhân vật đơn giản hơn, khó có kiểu "chữ hoá con vật" như Zoomies |

Người dùng chọn **A**, kết hợp ảnh Gemini và vẽ bằng code. Về nhạc, người dùng chọn **cách kết hợp** (mỗi bộ tự khai báo, tạm thời có thể chạy không tiếng).

## 5. Thiết kế

### 5.1 Cấu trúc thư mục
```
dancing-abc/src/engine/          khung video dùng chung
  AlphabetVideo.tsx              component gốc, nhận một SetDef
  motion.ts                      drop / leave / idle / wobble / backOut… (chuyển từ ZoomiesABC)
  poses.ts                       Sched, poseAt, cross-fade
  timeline.ts                    tính mốc phách từ SetDef (nhóm, số phách mỗi chữ, finale)
  scenes/                        Intro, Chorus(Group+LetterRow), LetterScene, Strip, Finale
  fx/                            Sparkle, Puff, Confetti, Shadow
  characters/SpriteCharacter.tsx ảnh tư thế + cross-fade (PoseImg/Char hiện tại)
  characters/GlyphCharacter.tsx  chữ vẽ bằng code, có mặt/tay/chân, 6 tư thế
dancing-abc/src/sets/
  registry.ts                    danh sách SETS → Root.tsx sinh một <Composition> cho mỗi bộ
  zoomies/set.ts                 bộ đầu tiên, chuyển từ src/zoomies/data.ts
  <id>/set.ts                    mỗi bộ mới
dancing-abc/public/sets/<id>/    ảnh tư thế đã cắt + meta.json (chỉ cho bộ ảnh)
sets-src/<id>/prompts.json       prompt Gemini cho bộ (ngoài public/)
sets-src/<id>/raw/               ảnh lưới tải về, xoá sau khi cắt
```
Ảnh Zoomies hiện ở `public/zoomies/` được chuyển sang `public/sets/zoomies/`, đồng thời cập nhật đường dẫn trong `meta.json`.

### 5.2 Định nghĩa một bộ (`SetDef`)
```ts
type SetDef = {
  id: string;                 // "zoomies" → composition "Set-zoomies"
  title: string;              // "Zoom Zoom ABC" (chữ rơi ở intro)
  font: { family: GoogleFont; weights: string[] };
  letters: { word: string; action: string; color: string; stageColor?: string }[]; // 26 dòng
  character:
    | { kind: "sprite"; meta: SpriteMeta }                       // public/sets/<id>/meta.json
    | { kind: "glyph"; style: GlyphStyle };                      // xem 5.4
  background: React.FC<{ beat: number; color: string }>;         // mỗi bộ một nền riêng
  palette: { ink: string; neutralStage: string; confetti: string[]; text: string };
  texts: { goodbye: string; introCast: [string, string, string] };
  music: { file: string | null; bpm: number; firstBeatSec: number };
  groups?: number[][];        // mặc định A–G | H–P | Q–V | W–Z
  cues?: Cues;                // mốc đoạn theo phách; thiếu thì sinh từ khuôn Zoomies
};
type Seg = { start: number; beats: number };      // tính bằng phách, từ firstBeatSec
type Cues = { intro: Seg; groups: Seg[]; letters: Seg[] /* 26 */; finale: Seg };
```
**Mốc linh hoạt** *(người dùng chọn)*: mỗi bộ có thể khai báo `cues`, tức điểm bắt đầu và độ dài (tính bằng phách) của intro, từng đoạn nhóm nhảy, từng chữ và đoạn kết. Các đoạn không cần nằm liền nhau: khoảng trống giữa hai đoạn (ví dụ đoạn nhạc không lời) chỉ còn nền và dải chữ. Không khai báo thì khung tự sinh mốc theo khuôn Zoomies (8 / 16 / 4 / 22 phách).
- Mỗi cảnh nhận `t` (phách từ đầu đoạn) và `len` (độ dài đoạn). Mọi mốc cứng hiện có trong ZoomiesABC (ví dụ intro 6.4/6.9, chữ rời sân khấu ở 3.25 trên 4, nhóm rời ở 14.5 trên 16, chào tạm biệt ở 16.3 trên 22) được viết lại theo tỉ lệ hoặc tính từ cuối đoạn, sao cho với khuôn Zoomies ra **đúng các con số cũ**.
- Đoạn ngắn hơn mức tối thiểu (chữ < 2 phách, nhóm < 8, intro < 4, kết < 8) thì Studio báo lỗi qua schema.
- Nhịp (BPM) cố định trong cả bài; bài đổi tốc độ giữa chừng nằm ngoài phạm vi.
- `node scripts/detect-bpm.mjs` cho BPM + phách đầu. Mốc đoạn thì người dùng (hoặc Claude, nghe theo lời) điền bằng tay vào `cues`. Studio có lớp hiện tên đoạn hiện tại để dễ dò.
- Khi không có `music.file`, độ dài video = độ dài timeline. Khi có, độ dài = độ dài file nhạc (như `ZoomiesABC` hiện nay). Nếu nhạc ngắn hơn timeline, Studio báo cảnh báo.
- Ô "từ" (word card) tự tô chữ cái chính (`hi` = vị trí chữ trong từ, như hiện nay). Từ không chứa chữ cái đó, ví dụ X → "fox", thì tô chữ đúng âm.
- Props trên Studio cho phép thử đổi `musicFile`, `bpm`, `firstBeatSec` mà không cần sửa code.

### 5.3 Khung video
Chuyển nguyên logic của `ZoomiesABC.tsx` vào `src/engine/`, thay mọi hằng số riêng của Zoomies (tên tiêu đề, màu, font, "See you soon!", nhân vật intro A-O-X, nền) bằng giá trị lấy từ `SetDef`. Thứ tự cảnh và chuyển động giữ y nguyên. Nhân vật được vẽ qua một giao diện chung:
```ts
type CharacterProps = { upper: string; look: Look; x: number; footY: number; height: number;
                        rot: number; sx: number; sy: number; opacity: number };
```
`SpriteCharacter` = `Char`/`PoseImg` hiện tại; `GlyphCharacter` = phiên bản mở rộng của `FallbackChar`.

### 5.4 Nhân vật vẽ bằng code (`GlyphCharacter`)
Dựng từ chữ của một Google Font. `GlyphStyle` quy định:
- thân chữ: màu nền (từ `letters[i].color`), viền, hiệu ứng (glow neon / khối pixel / bóng thạch / gradient bóng bay…);
- mặt: kiểu mắt, má, miệng;
- tay chân: dạng que hoặc tròn, màu giày.

Có đủ 6 tư thế `stand / wave / jump / lean / spin / action`, khác nhau bằng tay chân và nét mặt (không chỉ xoay cả chữ). Riêng bộ pixel vẽ chữ bằng lưới ô vuông (font bitmap 7×9 định nghĩa trong code), không dùng font.

### 5.5 Quy trình làm bộ ảnh (Gemini)
1. Viết `sets-src/<id>/prompts.json` (template chung của bộ + 26 dòng thiết kế/động tác), lấy mẫu từ `zoomies/prompts.json`.
2. Tạo chữ A trước, người dùng duyệt phong cách. Sau đó tạo B–Z qua Claude in Chrome, đính kèm ảnh A làm mẫu.
3. `node scripts/cut-set.mjs <id> [chữ…]` (tổng quát hoá từ `cut-zoomies.mjs`; các tuỳ chọn KEEP_HOLES/MIN_HOLE/KEEP_LARGEST khai báo trong prompts.json của bộ). Kết quả ra `public/sets/<id>/` cùng `meta.json`.
4. Kiểm tra bảng ghép 6 tư thế. Ổn thì **xoá ảnh gốc**; tư thế nào hỏng thì tạo lại.
5. Hết lượt Gemini trong ngày thì dừng. Bộ đang làm dở vẫn render được: chữ chưa có ảnh dùng `GlyphCharacter` thay thế (như FallbackChar hiện nay).

### 5.6 Danh sách bộ đề xuất (người dùng sửa thoải mái)
Đã có: **1. Sprout Jelly** (giữ component cũ), **2. Zoomies**.

| # | Bộ | Loại | Ý tưởng |
|---|---|---|---|
| 3 | Ocean Pals | Gemini | chữ hoá sinh vật biển (anchor, blowfish, crab…), nền dưới nước |
| 4 | Dino ABC | Gemini | khủng long dễ thương, nền rừng |
| 5 | Fruit Friends | Gemini | trái cây, rau củ |
| 6 | Space ABC | Gemini | phi hành gia, hành tinh, tên lửa; nền vũ trụ tối |
| 7 | Beep Beep ABC | Gemini | xe cộ (ambulance, bus, car…) |
| 8 | Plushie ABC | Gemini | thú nhồi bông, chất liệu vải mềm |
| 9 | Farm ABC | Gemini | con vật ở nông trại |
| 10 | Sweet Treats | Gemini | bánh kẹo (apple pie, bagel, cupcake, donut…) |
| 11 | Winter ABC | Gemini | mùa đông/Giáng sinh (đăng theo mùa) |
| 12 | Pumpkin ABC | Gemini | Halloween dễ thương, không đáng sợ (theo mùa) |
| 13 | Neon Glow ABC | code | chữ phát sáng neon trên nền tối |
| 14 | 8-Bit ABC | code | chữ pixel, nền game cổ điển |
| 15 | Jelly Wobble ABC | code | chữ thạch trong suốt, rung rinh |
| 16 | Balloon ABC | code | chữ bóng bay bóng bẩy, bay lơ lửng |
| 17 | Crayon ABC | code | chữ vẽ sáp màu trên giấy |
| 18 | Toy Blocks ABC | code | chữ khối đồ chơi xếp hình |
| 19 | Rainbow ABC | code | chữ sọc cầu vồng |
| 20 | Bubble ABC | code | chữ bong bóng xà phòng |

Bộ Gemini nào cũng đổi từ cho chữ (A = anchor, A = apple pie…). Bộ vẽ bằng code dùng bộ từ cơ bản "A is for Apple" (lấy từ Zoomies hoặc Sprout).

### 5.7 Thứ tự làm
1. Tách khung từ Zoomies, chuyển Zoomies sang `sets/zoomies`, kiểm tra không đổi hình (so ảnh tĩnh trước/sau ở ~10 khung hình mốc).
2. `GlyphCharacter` + bộ code đầu tiên (Neon Glow) để thử giao diện nhân vật.
3. `cut-set.mjs` + bộ Gemini đầu tiên (Ocean Pals).
4. Các bộ còn lại: bộ code làm liền; bộ Gemini làm dần theo lượt tạo ảnh mỗi ngày.

**Phạm vi** *(Claude quyết định)*: kế hoạch bao gồm toàn bộ: khung, chuyển Zoomies, cả 8 bộ code, `cut-set.mjs`, và quy trình làm 10 bộ Gemini. Bộ Gemini làm dần qua nhiều phiên. Mỗi bộ có 2 điểm dừng chờ người dùng duyệt: (1) danh sách 26 từ + động tác, (2) ảnh chữ A. Phần còn lại làm theo một checklist lặp lại được.

**Từ và động tác của bộ Gemini** *(Claude quyết định)*: Claude soạn nháp và người dùng duyệt **trước khi tạo ảnh**. Nếu sau này viết lời bài hát, lời phải theo danh sách từ đã duyệt chứ không đổi ngược lại, để không mất lượt Gemini tạo lại ảnh.

**Composition `ZoomiesABC` cũ** *(Claude quyết định)*: trước khi chuyển, render ảnh tĩnh tham chiếu từ bản hiện tại trong thư mục làm việc (gồm cả U/Z mới, chưa commit). Sau đó composition cũ được thay bằng `Set-zoomies`, ảnh chuyển hẳn sang `public/sets/zoomies/` (không giữ 2 bản), và lệnh `render:zoomies*` trỏ sang composition mới. Bộ Zoomies **vẫn mặc định không tiếng**: thứ tự nhóm hiện tại chưa khớp với bài `zoomies-song.mp3` (HUONG-DAN ghi bảng mốc giây là của bản cũ). Khi có `cues`, việc khớp bài này là một việc riêng làm sau.

### 5.8 Lệnh
- `npm run dev`: Studio hiển thị `Set-<id>` cho từng bộ.
- `npm run render:set -- <id>` → `out/<id>.mp4`; `npm run render:set:draft -- <id>` → bản nháp 960×540.

## 6. Kiểm tra hoàn thành
- `npm run lint` sạch.
- Zoomies trên khung mới khớp ảnh tĩnh của bản cũ tại các mốc: intro, giữa mỗi nhóm, giữa chữ A/H/U/Z, finale.
- Mỗi bộ mới: render ảnh tĩnh ở 6 mốc để xem; render bản nháp đầy đủ không lỗi.
- `SproutABC`, `LetterCircle`, `DancingABC` vẫn render được.

## 7. Để người làm tự quyết
Chi tiết hình ảnh của từng nền, bảng màu, font cụ thể cho từng bộ; cách vẽ mặt và tay chân của GlyphCharacter; prompt chi tiết của từng bộ Gemini (chữ A được duyệt trước).
