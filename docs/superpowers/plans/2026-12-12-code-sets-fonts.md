# Bộ chữ code với font mới — Kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `GlyphCharacter` dùng được bất kỳ font Google nào nhờ bảng số đo sinh tự động cho từng font; làm bảng so sánh 8 font; làm 3 bộ code mới với font người dùng chọn.

**Architecture:** Thuật toán đo là một module thuần (mask → số đo), có test. Một entry Remotion riêng cho công cụ (`src/tools/`) đo font trong trình duyệt bên trong `calculateMetadata`; script Node đọc kết quả qua `selectComposition` rồi ghi file số đo. `GlyphStyle.metrics` (tuỳ chọn) bật đường vẽ mới; không có nó thì code chạy y nguyên như cũ.

**Tech Stack:** Remotion 4.0.548, React 19, TypeScript, vitest, `@remotion/google-fonts`, `@remotion/bundler` + `@remotion/renderer` (đã có trong node_modules qua `@remotion/cli`), ffmpeg (SSIM).

**Spec:** `docs/superpowers/specs/2026-12-12-code-sets-fonts-design.md`

## Global Constraints

- Các bộ cũ (zoomies, ocean, neon, pixel, jelly, balloon, crayon, blocks, rainbow, bubble) không đổi: so stills với tham chiếu bằng `--min=0.9999`.
- Đường code của font không có `metrics` giữ nguyên: bảng `TEXT`, `EM_W`, `CAP = 0.7`, `PATCH` không sinh lại, không làm tròn lại.
- Cỡ mặt tối thiểu **0.7**. Font có **từ 3 chữ trở lên** không đặt được mặt cỡ 0.7 thì loại khỏi bảng so sánh, thay font khác.
- Font lấy qua `@remotion/google-fonts`. Bộ mới dùng `basicWords` (qua `withColors`).
- Không đổi font của 8 bộ code cũ.
- `npm run lint` và `npm test` phải qua sau mỗi task có sửa code.
- Mọi lệnh chạy trong `dancing-abc/`. Commit dùng `git -c user.name=abc-channel -c user.email=abc-channel@users.noreply.github.com commit ...`, kết thúc message bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Chỉ `git add` đúng file của task (thư mục `public/sets/ocean/` có file chưa commit của việc khác).

## Review Focus

1. **Chữ nghiêng (Chewy):** tâm nét chữ lệch khỏi tâm `textAnchor="middle"`. Vai/hông/mặt phải đo trên đúng hình đã render, không giả định chữ cân giữa. Test: mask lệch phải trong Task 2.
2. **Hàng y=48 không có nét ở một bên** (C, J, K, Z, L…): vai phải tìm nét gần nhất trong khoảng y 38–60, không trả về điểm giữa không trung. Test trong Task 2.
3. **Chữ một chân ở đáy** (F, P, T, I, J): hông phải nằm trong nét duy nhất đó. Test trong Task 2.
4. **Font rất rộng (Modak, Luckiest Guy) với M, W:** bị ép ngang `kx < 1`; số đo phải theo hình sau khi ép. Test trong Task 3 (`glyphBox` với metrics rộng trả `kx < 1` và `hw ≤ MAX_W/2`).
5. **Chữ không có trong bảng số đo** (ngoài A–Z): `anchorsFor` vẫn trả kết quả dự phòng như cũ, không lỗi. Test trong Task 3.

---

### Task 1: Ảnh tham chiếu cho cả 10 bộ

**Files:** chỉ tạo file ngoài git: `../.refs-stills/<setId>/f<frame>.png` (`.refs-stills/` đã có trong `.gitignore`; `zoomies` đã có sẵn, giữ nguyên).

- [ ] **Step 1:** Với mỗi bộ trừ zoomies, render `node scripts/stills.mjs render Set-<id> ../.refs-stills/<id> <frames>` với frames `0 60 150 240 400 700 760 1000 1500 1800 2200 2502 2700 3150 3200 3350 3500 3560`, bỏ các frame ≥ thời lượng composition (xem `npx remotion compositions`).
- [ ] **Step 2:** Chạy `node scripts/stills.mjs compare ../.refs-stills/neon ../.refs-stills/neon`. Mong đợi: mọi dòng 1.000000, mã thoát 0. Không commit.

### Task 2: Thuật toán đo trên mask

**Files:**
- Create: `src/engine/characters/measureGlyph.ts`
- Test: `test/measureGlyph.test.ts`

**Interfaces:**
- Consumes: `Anchors` từ `glyphAnchors.ts`; `GLYPH_TOP = 6`, `BASELINE = 84` từ `glyphBodies.tsx`.
- Produces:
  - `type Mask = { w: number; h: number; px: number; ox: number; oy: number; ink: Uint8Array }` — lưới điểm ảnh; điểm (i, j) ứng với toạ độ ký tự `x = ox + i/px`, `y = oy + j/px` (đơn vị 100 = chiều cao nhân vật).
  - `const FACE_MIN = 0.7`
  - `export const FACE_R = 14` — bán kính nội tiếp cần cho mặt cỡ 1 (giá trị khởi đầu, Task 4 hiệu chỉnh).
  - `measureAnchors(mask: Mask): { anchors: Anchors; faceFits: boolean }`

- [ ] **Step 1: Viết test thất bại** với mask tổng hợp (helper `rect`, `ring` trong file test, px = 4):
  - `"I" là thanh đứng x∈[-6,6], y∈[6,84]`: `arms[0]` ∈ [-7,-4], `arms[2]` ∈ [4,7], `arms[1] = arms[3] = 48`; hông `[-h, h]` với 3 ≤ h ≤ 6; `face[0]` ≈ 0 (±1); `faceFits = false` (thanh rộng 12 không chứa mặt cỡ 0.7).
  - `"O" là vòng x∈[-35,35], y∈[6,84], nét dày 16`: `faceFits = true`; mặt nằm trên nét (điểm `(face[0], face[1] + 5*face[2])` thuộc mực); vai ở hai mép ngoài (|x| ∈ [32,36]).
  - `"F-đáy-một-chân"`: hình chữ F, thân x∈[-20,-8]: `hips` đều nằm trong [-20,-8].
  - `"C-không-nét-phải-ở-y48"`: vòng hở bên phải giữa y 30–66: `arms[2]` nằm trên mực và `arms[3]` ∈ [38,60].
  - `"lệch-phải"`: vòng O dịch +10: `face[0]`, `arms`, `hips` đều dịch theo (±2).
  - Mọi kết quả: `face[2]` ∈ [0.7, 1].
- [ ] **Step 2:** `npx vitest run test/measureGlyph.test.ts` → FAIL (module chưa có).
- [ ] **Step 3: Cài `measureAnchors`** theo quy tắc:
  - Bản đồ khoảng cách tới nền (như `googly/Measure.tsx`).
  - Mặt: trong các điểm mực có y ∈ [GLYPH_TOP+8, BASELINE-10], lấy bán kính nội tiếp lớn nhất r; trong các ứng viên có r ≥ 0.9·r_max chọn ứng viên cao nhất (y nhỏ nhất). `scale = min(1, r / FACE_R)`; `faceFits = scale ≥ FACE_MIN`; scale ghi ra là `max(scale, FACE_MIN)`. Đường mắt `face[1] = cy - 5·scale` (mặt cao từ -5.5 đến +15.6 quanh đường mắt).
  - Vai: hàng y=48, điểm mực trái nhất/phải nhất, lùi vào trong 1.5. Nếu một bên không có mực ở phía đó của tâm mực, tìm y ∈ [38,60] gần 48 nhất có mực ở phía đó.
  - Hông: các đoạn mực liên tục trên hàng y = BASELINE-2. ≥ 2 đoạn: tâm đoạn trái nhất và phải nhất, kẹp |x| ≤ 21. 1 đoạn rộng w, tâm c: `[c-q, c+q]`, `q = clamp(w/2 - 2, 3, 13)`.
  - Làm tròn mọi giá trị 0.5.
- [ ] **Step 4:** `npx vitest run test/measureGlyph.test.ts` → PASS.
- [ ] **Step 5:** Commit `engine: measureAnchors (glyph mask -> face/arm/hip anchors)`.

### Task 3: Đường vẽ theo số đo font trong engine

**Files:**
- Create: `src/engine/characters/fontMetrics.ts`
- Modify: `src/engine/types.ts` (thêm `metrics?: FontMetrics` vào `GlyphStyle`), `src/engine/characters/glyphBodies.tsx` (`glyphBox`), `src/engine/characters/glyphAnchors.ts` (`anchorsFor`)
- Test: `test/fontMetrics.test.ts`

**Interfaces:**
- Produces:
  - `type FontMetrics = { family: string; weight: number; cap: number; letters: Record<string, { w: number; anchors: Anchors }> }` — `cap` = chiều cao chữ hoa / cỡ font; `w` = độ rộng mực của chữ / cỡ font.
  - `withOverrides(m: FontMetrics, o: Partial<Record<string, Partial<Anchors>>>): FontMetrics` — ghi đè tay từng chữ.
  - `glyphBox(upper, style)`: nếu có `style.metrics` và chữ có trong bảng: `fs = (BASELINE - GLYPH_TOP) / cap`, `w = letters[u].w · fs`, `kx = min(1, MAX_W / w)`, `hw = w·kx/2`. Ngược lại: code cũ nguyên văn.
  - `anchorsFor(upper, style, hw)`: nếu có `style.metrics.letters[upper]` thì trả anchors của nó; ngược lại code cũ nguyên văn.
  - `PATCH` chỉ áp khi font là Fredoka (đã vậy) — không đổi.

- [ ] **Step 1: Viết test thất bại:**
  - style không có metrics: `glyphBox` và `anchorsFor` cho 26 chữ bằng đúng giá trị trước khi sửa (chụp giá trị bằng snapshot `toMatchSnapshot()` chạy trên code cũ trước khi sửa — chạy test này một lần trước Step 3 để tạo snapshot).
  - style có metrics giả `{cap: 0.7, letters: {M: {w: 1.2, anchors: X}}}`: `glyphBox("M").kx < 1`, `hw ≤ 41`; `anchorsFor("M") === X`; `anchorsFor("?")` trả dự phòng (`face = [0, 34, 1]`).
  - `withOverrides` chỉ thay đúng trường được ghi.
- [ ] **Step 2:** Tạo snapshot trên code cũ (phần test "không có metrics"), rồi chạy cả file → phần metrics FAIL.
- [ ] **Step 3:** Cài như Interfaces.
- [ ] **Step 4:** `npm test` → PASS (snapshot không đổi). `npm run lint` sạch.
- [ ] **Step 5:** Render lại 10 bộ ở cùng frames vào `/private/tmp/.../after/<id>` (thư mục scratch) và `node scripts/stills.mjs compare ../.refs-stills/<id> <after>/<id> --min=0.9999` cho từng bộ → tất cả qua.
- [ ] **Step 6:** Commit `engine: optional per-font metrics for glyph characters`.

### Task 4: Công cụ đo font và hiệu chỉnh

**Files:**
- Create: `src/tools/index.ts` (entry `registerRoot`), `src/tools/Root.tsx`, `src/tools/fontCatalog.ts`, `src/tools/maskFromFont.ts`, `scripts/measure-font.mjs`
- Create (sinh ra): `src/engine/characters/fonts/<fontId>.ts` cho 8 font ứng viên và `fredoka-700.ts` (chỉ để hiệu chỉnh, không gắn vào bộ nào)
- Modify: `package.json` (script `"measure": "node scripts/measure-font.mjs"`)

**Interfaces:**
- Consumes: `measureAnchors`, `FACE_R` (Task 2); `FontMetrics` (Task 3).
- Produces:
  - `FONT_CATALOG: Record<string, { load: () => { fontFamily: string; waitUntilDone: () => Promise<unknown> }; weight: number }>` với id: `fredoka-700, titan-one, luckiest-guy, chewy, sniglet, modak, dynapuff, bubblegum-sans, grandstander` (mỗi id import tĩnh từ `@remotion/google-fonts/<Tên>`; chọn weight đậm nhất có sẵn).
  - `maskFromFont(family, weight, upper, cap?, px = 4): Mask` — vẽ chữ bằng canvas đúng như `Shape` trong `glyphBodies.tsx` (căn giữa theo advance, baseline `BASELINE`, cỡ `fs`, ép `kx`).
  - Composition `MeasureFont` (props `{ fontId: string; result?: FontMetrics }`), đo trong `calculateMetadata` và trả `{ props: { ...props, result } }`. `cap` đo từ chiều cao mực của "H".
  - `node scripts/measure-font.mjs <fontId>`: bundle `src/tools/index.ts`, `selectComposition("MeasureFont", inputProps {fontId})`, ghi `src/engine/characters/fonts/<fontId>.ts` (`export const metrics: FontMetrics = ...`), in danh sách chữ có `faceFits = false`.

- [ ] **Step 1:** Cài các file trên; `npm run measure fredoka-700` → sinh file, in danh sách chữ không vừa mặt.
- [ ] **Step 2: Hiệu chỉnh `FACE_R`:** so `fredoka-700.ts` với bảng `TEXT`: với các chữ không thuộc nhóm đặt tay (I, J, L, U), đòi hỏi ≥ 18/22 chữ có `|Δface.x|, |Δface.y| ≤ 6`, `|Δscale| ≤ 0.15`, `|Δarms| ≤ 4`, `|Δhips| ≤ 4`. Chỉnh `FACE_R` (và chỉ hằng số đó) đến khi đạt; ghi giá trị cuối trong `measureGlyph.ts`. Nếu không đạt vì quy tắc vai/hông, sửa quy tắc trong Task 2 kèm test mới.
- [ ] **Step 3:** `npm run measure <id>` cho 8 font ứng viên. Font có ≥ 3 chữ không vừa mặt: thay bằng font khác trong nhóm tròn/đậm (ví dụ Mochiy Pop One, Rammetto One, Baloo Bhai 2) và đo lại, đến khi đủ 8 font đạt.
- [ ] **Step 4:** `npm test`, `npm run lint` sạch. Commit `tools: font measuring + metrics for candidate fonts`.

### Task 5: Bảng so sánh font — điểm dừng chọn font

**Files:**
- Create: `src/tools/FontSheet.tsx` (composition `FontSheet`, props `{ fontId: string }` hoặc `{ setId: string }`), `scripts/sheets.mjs`
- Modify: `src/tools/Root.tsx`, `package.json` (`"sheets": "node scripts/sheets.mjs"`)

**Interfaces:**
- Produces: `npm run sheets font:<fontId>` → `out/sheets/font-<fontId>.png`; `npm run sheets <setId>` → `out/sheets/<setId>.png`. Bảng 7 cột × 4 hàng, nhân vật cao 185, tư thế `stand`, nhãn từ màu tối trên thẻ trắng bo góc (đọc được trên mọi nền), tên font/bộ ở góc.
- Bảng `font:` dùng `GlyphStyle` trung tính: body `"flat"`, viền `#3A2A55`, 26 màu của bộ jelly, mặt `dot`, có tay chân, nền trơn `#FFF7EC`.

- [ ] **Step 1:** Cài và render 8 bảng font. Mở xem từng bảng: mặt nằm trên thân, tay chạm nét, chân dưới đáy. Chữ nào lệch rõ → thêm ghi đè tay trong `fonts/<fontId>.overrides.ts` (dùng `withOverrides`), đo lại không ghi đè file này.
- [ ] **Step 2:** Render `npm run sheets neon` và so mắt với `out/sheets/neon.png` cũ (cùng bố cục, nhãn dễ đọc hơn).
- [ ] **Step 3:** `npm run lint`, commit `tools: font and set contact sheets`.
- [ ] **Step 4: DỪNG.** Gửi 8 ảnh cho người dùng, kèm 1 dòng nhận xét mỗi font; người dùng chọn 3 font.

### Task 6: Ý tưởng 3 bộ — điểm dừng duyệt

- [ ] **Step 1:** Với mỗi font đã chọn, đề xuất: id, tiêu đề, kiểu thân (một trong 9 kiểu có sẵn của `GlyphStyle.body`, hoặc kiểu mới nếu cần — nêu rõ), bảng màu, ý tưởng nền, câu tạm biệt, 3 chữ intro. Mỗi bộ phải khác 8 bộ cũ ít nhất ở font + nền + (thân hoặc bảng màu).
- [ ] **Step 2: DỪNG.** Người dùng duyệt hoặc sửa. Ghi phần đã duyệt vào cuối spec (mục 8) và commit spec.

### Task 7–9: Mỗi bộ mới (lặp lại cho 3 bộ)

**Files:**
- Create: `src/sets/<id>/set.ts`, `src/sets/<id>/Background.tsx`
- Modify: `src/sets/registry.ts` (thêm vào cuối `SETS`); nếu có kiểu thân mới: `src/engine/types.ts` (union `body`) và `glyphBodies.tsx`
- Uses: `src/engine/characters/fonts/<fontId>.ts` (+ overrides) qua `style.metrics`

- [ ] **Step 1:** Viết `set.ts` theo mẫu `src/sets/neon/set.ts`, đặt `character.style.metrics` = số đo font, `font`/`weight` trùng với số đo. Viết `Background.tsx` theo ý tưởng đã duyệt (chỉ phụ thuộc `beat`, `color`, dùng `random()` của Remotion để ổn định).
- [ ] **Step 2:** `npm run sheets <id>` và `node scripts/stills.mjs render Set-<id> <scratch>/<id> 0 400 760 2502 3350`. Xem: chữ đọc rõ trên nền, mặt/tay/chân đúng chỗ ở mọi tư thế, thẻ chữ không tràn.
- [ ] **Step 3:** `npm test`, `npm run lint`; compare stills 10 bộ cũ với tham chiếu (`--min=0.9999`) → qua.
- [ ] **Step 4:** Commit `sets: <id>`.
- [ ] **Step 5 (sau bộ cuối):** Gửi người dùng 3 bảng chữ của 3 bộ mới.
