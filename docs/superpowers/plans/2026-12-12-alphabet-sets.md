# Khung video dùng chung cho ~20 bộ chữ: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tách `ZoomiesABC` thành một khung video dùng chung có mốc đoạn linh hoạt; mỗi bộ chữ chỉ còn là một `SetDef` cộng với hình nhân vật. Sau đó làm 8 bộ vẽ bằng code và quy trình làm 10 bộ Gemini.

**Architecture:** `src/engine/` chứa các hàm tính toán thuần (mốc đoạn, chuyển động, tư thế) đã có test, các cảnh React nhận `t`/`len` theo phách, và hai loại nhân vật (`SpriteCharacter`, `GlyphCharacter`) dùng chung `CharacterProps`. `src/sets/<id>/set.ts` khai báo từng bộ. `registry.ts` sinh một `<Composition id="Set-<id>">` cho mỗi bộ. Video Zoomies cũ được đối chiếu bằng ảnh tĩnh trước và sau khi chuyển.

**Tech Stack:** Remotion 4.0.548, React 19, TypeScript 5.9, zod 4, vitest (thêm mới, chỉ để test các hàm thuần), ffmpeg (so ảnh bằng SSIM, cắt ảnh lưới), Claude in Chrome + Gemini (ảnh nhân vật).

**Spec:** `docs/superpowers/specs/2026-12-12-alphabet-sets-design.md`

Đường dẫn trong kế hoạch tính từ `dancing-abc/`, trừ những chỗ ghi `../`.

## Global Constraints
- Không sửa `remotion.config.ts`. Video 1920×1080, 30 fps (`FPS` trong `src/song.ts`).
- Không đụng `SproutABC`, `LetterCircle`, `DancingABC`, `GooglyMeasure`: cả bốn vẫn phải render được.
- Zoomies trên khung mới phải khớp bản cũ: SSIM ≥ 0.995 ở mọi ảnh tĩnh tham chiếu.
- Nhịp cố định trong cả bài. Bài đổi tốc độ giữa chừng nằm ngoài phạm vi.
- Mỗi bộ có nền, bảng màu, font và câu chữ trên màn hình của riêng nó. Không sao chép nhân vật của kênh khác, không dùng tên thương hiệu thật (ví dụ không dùng "LEGO").
- Chỉ những gì video dùng mới được để trong `public/`. Ảnh gốc Gemini để ở `../sets-src/<id>/raw/` và **xoá sau khi cắt xong, kiểm tra ổn** (file đã có trong git thì `git rm`, chưa có thì chuyển vào `~/.Trash`).
- Bộ Gemini: tạo ảnh qua Claude in Chrome tại gemini.google.com (tài khoản miễn phí, có giới hạn lượt mỗi ngày), ở chế độ Images, đính kèm ảnh chữ A đã duyệt của bộ làm mẫu.
- Mỗi bộ Gemini có hai điểm **DỪNG chờ người dùng duyệt**: danh sách 26 từ + động tác, và ảnh chữ A.
- Độ dài đoạn tối thiểu: chữ 2 phách, nhóm 8, intro 4, kết 8.
- Zoomies mặc định không tiếng (`musicFile: null`).

## Review Focus
1. **Nhạc ngắn hơn mốc cuối:** video dài đúng bằng bài nhạc, và Studio hiện cảnh báo rằng các đoạn sau thời điểm đó bị cắt. Test nằm ở Task 2.
2. **Từ không chứa chữ cái, hoặc chữ đọc theo âm khác** (X → "fox", bộ mới có thể có từ như "xylophone" hay "box"): `hi` khai báo được để ghi đè. Không khai báo mà từ không chứa chữ thì không tô chữ nào, tuyệt đối không tô nhầm ký tự đầu. Test nằm ở Task 4.
3. **Từ dài** ("watermelon", "ambulance", "helicopter") phải nằm gọn trong ô chữ rộng 720px. Test nằm ở Task 4.
4. **Mốc đoạn chồng lên nhau hoặc sai thứ tự** phải bị schema báo lỗi rõ ràng, không render ra hình sai một cách lặng lẽ. Mốc có khoảng trống thì hợp lệ. Test nằm ở Task 2.
5. **Bộ ảnh làm dở** (một số chữ chưa có ảnh): những chữ đó hiện bằng `GlyphCharacter` theo màu của bộ, video không bị crash. Test nằm ở Task 6.

---

### Task 1: Chụp ảnh tham chiếu Zoomies, công cụ so ảnh, vitest

**Files:**
- Create: `scripts/stills.mjs`, `test/` (thư mục), `vitest.config.ts`
- Modify: `package.json` (devDependency `vitest`, scripts `test`, `stills`)
- Output (không commit): `../.refs-stills/zoomies/*.png`

**Interfaces:**
- Produces: `node scripts/stills.mjs render <compositionId> <outDir> <frame...>` và `node scripts/stills.mjs compare <dirA> <dirB> [--min=0.995]`. Lệnh compare in SSIM của từng file và thoát với mã 1 nếu có file dưới ngưỡng. `npm test` chạy vitest.

- [ ] **Step 1:** Commit trạng thái hiện tại (ảnh U/Z mới, `meta.json`, sửa trong `data.ts`, `HUONG-DAN.md`, đã xoá ảnh gốc) với message `zoomies: add U and Z poses, drop raw sheets`. Commit luôn spec và plan.
- [ ] **Step 2:** Viết `scripts/stills.mjs`. Lệnh render gọi `npx remotion still <id> <out>/f<frame>.png --frame=<n> --scale=0.5`. Lệnh compare dùng `ffmpeg -i a -i b -lavfi ssim -f null -` và đọc giá trị `All:`.
- [ ] **Step 3:** Render ảnh tham chiếu ở các frame `0 60 150 240 400 700 760 1000 1500 1800 2200 2502 2700 3150 3200 3350 3500 3560` (intro, các nhóm, chữ A/H/U/Z, finale, gần lúc fade) vào `../.refs-stills/zoomies/`. Thêm `.refs-stills/` vào `../.gitignore`.
- [ ] **Step 4:** Chạy `node scripts/stills.mjs compare ../.refs-stills/zoomies ../.refs-stills/zoomies`. Kết quả mong đợi: tất cả bằng 1.000, mã thoát 0.
- [ ] **Step 5:** Cài `vitest` (devDep) và viết `vitest.config.ts` (include `test/**/*.test.ts`). Chạy `npm test`; vì chưa có test nào nên vitest báo "No test files found", chấp nhận được ở bước này.
- [ ] **Step 6:** Commit `chore: reference stills tool and vitest`.

### Task 2: Mốc đoạn (`timeline.ts`)

**Files:**
- Create: `src/engine/timeline.ts`, `test/timeline.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Seg = { start: number; beats: number };
  export type Cues = { intro: Seg; groups: Seg[]; letters: Seg[]; finale: Seg };
  export const DEFAULT_GROUPS: number[][];             // [[0..6],[7..15],[16..21],[22..25]]
  export const defaultCues = (groups?: number[][], shape?: { intro?: number; group?: number; letter?: number; finale?: number }) => Cues; // 8/16/4/22
  export const validateCues = (c: Cues, groups: number[][]) => string[];  // [] = hợp lệ
  export const cueEnd = (c: Cues) => number;           // finale.start + finale.beats
  export const timedDurationFrames = (c: Cues, bpm: number, firstBeatSec: number, fps: number) => number;
  export const musicCutWarning = (c: Cues, bpm: number, firstBeatSec: number, musicSec: number) => string | null;
  export type Active = { kind: "intro" | "group" | "letter" | "finale"; index: number; t: number; len: number };
  export const activeAt = (c: Cues, beat: number, groups: number[][]) => Active[];
  ```

- [ ] **Step 1: Viết test**
  ```ts
  test("defaultCues reproduces Zoomies", () => {
    const c = defaultCues();
    expect(c.intro).toEqual({ start: 0, beats: 8 });
    expect(c.groups.map((g) => g.start)).toEqual([8, 52, 104, 144]);
    expect(c.letters[0]).toEqual({ start: 24, beats: 4 });   // A
    expect(c.letters[7].start).toBe(68);                     // H
    expect(c.letters[20].start).toBe(136);                   // U
    expect(c.letters[25].start).toBe(172);                   // Z
    expect(c.finale).toEqual({ start: 176, beats: 22 });
  });
  test("silent duration matches old ZoomiesABC (3600 frames)", () =>
    expect(timedDurationFrames(defaultCues(), 100, 0.603, 30)).toBe(3600));
  test("overlap and order errors", () => {
    const c = defaultCues(); c.letters[1] = { start: 25, beats: 4 };
    expect(validateCues(c, DEFAULT_GROUPS).join()).toMatch(/B.*A|overlap/i);
  });
  test("too short segments rejected", () => {
    const c = defaultCues(); c.letters[3].beats = 1.5;
    expect(validateCues(c, DEFAULT_GROUPS)).not.toEqual([]);
  });
  test("gaps are allowed", () => {
    const c = defaultCues(); c.finale.start += 8;
    expect(validateCues(c, DEFAULT_GROUPS)).toEqual([]);
  });
  test("music shorter than cues warns", () => {
    expect(musicCutWarning(defaultCues(), 100, 0.603, 100)).toMatch(/finale|kết/i);
    expect(musicCutWarning(defaultCues(), 100, 0.603, 125)).toBeNull();
  });
  test("activeAt windows match old ZoomiesABC", () => {
    expect(activeAt(defaultCues(), 23.4, DEFAULT_GROUPS).some((a) => a.kind === "letter")).toBe(false); // A starts 24, falls from 23.5
    expect(activeAt(defaultCues(), 27.9, DEFAULT_GROUPS).some((a) => a.kind === "letter" && a.index === 0)).toBe(false); // gone at 24+3.85
  });
  test("activeAt gives t/len", () =>
    expect(activeAt(defaultCues(), 137, DEFAULT_GROUPS)).toContainEqual({ kind: "letter", index: 20, t: 1, len: 4 }));
  ```
- [ ] **Step 2:** Chạy `npm test`. Kết quả mong đợi: FAIL (module chưa có).
- [ ] **Step 3:** Viết `timeline.ts`. `timedDurationFrames` = `Math.ceil(firstBeatSec + cueEnd*60/bpm + 0.5) * fps`, làm tròn lên giây như `silentSec` cũ. `activeAt` dùng đúng các khoảng hoạt động của `ZoomiesABC` cũ, nếu khác thì ảnh sẽ lệch tham chiếu: chữ `[start - 0.5, start + (len - 0.75) + 0.6)` (FALL, EXIT, LEAVE_T); nhóm `[start, start + len)`; intro `[start, groups[0].start)`; kết `[start, ∞)`. `validateCues` kiểm tra: đủ 26 chữ, đủ số nhóm; độ dài tối thiểu (chữ 2, nhóm 8, intro 4, kết 8); thứ tự intro < nhóm g < các chữ của nhóm g < nhóm g+1 < … < kết, các đoạn không chồng nhau. Câu báo lỗi phải nêu tên đoạn (ví dụ "letter B overlaps letter A").
- [ ] **Step 4:** Chạy `npm test`. Kết quả mong đợi: PASS.
- [ ] **Step 5:** Commit `engine: cue timeline`.

### Task 3: Chuyển động và tư thế (`motion.ts`, `poses.ts`)

**Files:**
- Create: `src/engine/motion.ts`, `src/engine/poses.ts`, `test/motion.test.ts`

**Interfaces:**
- Produces: `motion.ts` export nguyên các hàm từ `ZoomiesABC.tsx`: `clamp01, smooth, backOut, popIn, wobble, Motion, REST, FALL, DROP_TOTAL, drop, LEAVE_T, SPARKLE_AT, leave, idle`. `poses.ts` export `POSES, PoseName, Sched, Look, XF, poseAt, still`. `PoseName` = `"stand"|"wave"|"jump"|"lean"|"spin"|"action"`.

- [ ] **Step 1:** Viết test khoá các giá trị hiện tại: `drop(0, 950).h === 950`; `drop(FALL + 0.05, 950).h === 0` và `sy < 1`; `leave(LEAVE_T, 260).scale ≈ 0`; `idle(0, 10).h === 0`; `poseAt([[-9,"jump"],[0.45,"stand"]], 0.55)` cho kết quả `{pose:"stand", prev:"jump", fade:0.5}`.
- [ ] **Step 2:** Chạy `npm test`. Kết quả mong đợi: FAIL.
- [ ] **Step 3:** Chuyển nguyên code các hàm này sang hai file mới, không đổi logic.
- [ ] **Step 4:** Chạy `npm test`. Kết quả mong đợi: PASS.
- [ ] **Step 5:** Commit `engine: motion and pose helpers`.

### Task 4: `SetDef`, ô chữ, bộ Zoomies dạng dữ liệu

**Files:**
- Create: `src/engine/types.ts`, `src/engine/word.ts`, `src/sets/zoomies/set.ts`, `src/sets/registry.ts`, `test/word.test.ts`
- Move: `src/zoomies/ZoomiesBackground.tsx` → `src/sets/zoomies/Background.tsx`; `public/zoomies/*` → `public/sets/zoomies/*` (sửa `file` trong `meta.json` thành `sets/zoomies/...`)

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type LetterDef = { word: string; action: string; color: string; stageColor?: string; hi?: number };
  export type SpriteMeta = Record<string, Record<PoseName, { file: string; w: number; h: number; comX: number }>>;
  export type GlyphStyle = { /* định nghĩa ở Task 6 */ };
  export type SetDef = {
    id: string; title: string;
    font: { family: string };                     // tên family đã loadFont ở module của bộ
    letters: LetterDef[];                         // đúng 26 phần tử
    character: { kind: "sprite"; meta: SpriteMeta; fallback: GlyphStyle } | { kind: "glyph"; style: GlyphStyle };
    Background: React.FC<{ beat: number; color: string }>;
    palette: { ink: string; neutralStage: string; confetti: string[]; goodbye: string; outline: string };
    texts: { goodbye: string; introCast: [string, string, string] };
    music: { file: string | null; bpm: number; firstBeatSec: number };
    groups?: number[][]; cues?: Cues;
  };
  ```
  `word.ts`: `highlightIndex(word: string, upper: string, hi?: number): number` (trả −1 khi không tô chữ nào), `wordFontSize(word: string, maxWidth = 640): number`.
  `registry.ts`: `export const SETS: SetDef[]`.
- `sets/zoomies/set.ts` lấy dữ liệu từ `src/zoomies/data.ts` (26 dòng `ROWS`, `stageColor` của Z là `#9C8FE0`, `hi` của X là 2), `title: "Zoom Zoom ABC"`, `introCast: ["A","O","X"]`, `goodbye: "See you soon!"` (màu `#3D8FD6`), `ink: "#3B2A20"`, `neutralStage: "#6CC6E8"`, confetti là `PASTEL` cũ, font Fredoka 600/700, `music: { file: null, bpm: 100, firstBeatSec: 0.603 }`.

- [ ] **Step 1: Viết test**
  ```ts
  expect(highlightIndex("apple", "A")).toBe(0);
  expect(highlightIndex("fox", "X")).toBe(2);
  expect(highlightIndex("box", "X", 2)).toBe(2);
  expect(highlightIndex("xylophone", "X", -1)).toBe(-1);
  expect(highlightIndex("ship", "Q")).toBe(-1);            // không tô nhầm ký tự đầu
  expect(wordFontSize("cat")).toBe(150);
  expect(wordFontSize("kangaroo")).toBe(126);              // giữ đúng cỡ chữ cũ của Zoomies
  expect(wordFontSize("watermelon") * 10 * 0.56).toBeLessThanOrEqual(640);
  ```
- [ ] **Step 2:** Chạy `npm test`. Kết quả mong đợi: FAIL.
- [ ] **Step 3:** Viết `word.ts`. Cỡ chữ: 150 nếu từ ≤ 6 ký tự, 126 nếu 7–8 ký tự; dài hơn thì `Math.floor(640 / (len * 0.56))`. Hệ số 0.56 là độ rộng trung bình một ký tự của Fredoka 700 so với cỡ chữ.
- [ ] **Step 4:** Chạy `npm test`. Kết quả mong đợi: PASS.
- [ ] **Step 5:** Viết `types.ts`, `sets/zoomies/set.ts`, `registry.ts`. Chuyển ảnh và background bằng `git mv`, rồi sửa đường dẫn trong `meta.json` (thay một lần `"zoomies/` → `"sets/zoomies/`). Trong `scripts/cut-zoomies.mjs`, đổi `OUT` và tiền tố `file` sang đường dẫn mới. `ZoomiesABC.tsx` cũ tạm import meta từ đường dẫn mới để vẫn chạy được.
- [ ] **Step 6:** Chạy `npx tsc --noEmit` (sạch), rồi `node scripts/stills.mjs render ZoomiesABC /tmp/zs 2502 3150` và compare với tham chiếu. Kết quả mong đợi: SSIM ≥ 0.995.
- [ ] **Step 7:** Commit `sets: SetDef and zoomies as data`.

### Task 5: Khung video `AlphabetVideo` và thay thế `ZoomiesABC`

**Files:**
- Create: `src/engine/AlphabetVideo.tsx`, `src/engine/scenes/{Intro,Chorus,LetterScene,Strip,Finale,CueOverlay}.tsx`, `src/engine/fx/{Sparkle,Puff,Confetti,Shadow}.tsx`, `src/engine/characters/{Character,SpriteCharacter}.tsx`, `src/engine/SetContext.ts`, `scripts/render-set.mjs`
- Modify: `src/Root.tsx`, `package.json`
- Delete: `src/zoomies/` (cả thư mục), `scripts/preview-zoomies.mjs`

**Interfaces:**
- Consumes: Task 2 (`Cues`, `activeAt`, `defaultCues`, `validateCues`, `timedDurationFrames`, `musicCutWarning`), Task 3, Task 4 (`SetDef`, `SETS`, `highlightIndex`, `wordFontSize`).
- Produces:
  ```ts
  export const alphabetSchema: z.ZodObject;  // { musicFile: string|null, bpm, firstBeatSec, showCues: boolean, cues: Cues|null }
  export const AlphabetVideo: React.FC<{ set: SetDef } & AlphabetProps>;
  export type CharacterProps = { upper: string; look: Look; x: number; footY: number; height: number; rot?: number; sx?: number; sy?: number; opacity?: number };
  export const Character: React.FC<CharacterProps>;   // đọc SetDef từ SetContext, chọn Sprite hoặc Glyph
  ```
  Props `cues` (null = dùng `set.cues ?? defaultCues(set.groups)`) chỉnh được trong Studio. Schema dùng `superRefine` gọi `validateCues` để báo lỗi.

- [ ] **Step 1:** Dựng các cảnh từ code `ZoomiesABC.tsx`. Mỗi cảnh nhận `t` và `len` (phách); hằng số riêng của Zoomies lấy từ `SetDef`/`SetContext`. Quy tắc co giãn theo độ dài đoạn (với độ dài mặc định phải ra đúng con số cũ):
  - Chữ (mặc định 4): `EXIT = len - 0.75`. Lịch tư thế: wave ở 1, action ở 2. Nếu `len > 4` thì từ phách 3 đến `EXIT` xoay vòng `DANCE` mỗi 2 phách.
  - Nhóm (mặc định 16): `exitAt = len - 1.5`, `outAt = len - 1.7`, `callStep = min(2, (len - 7) / n)`, số lần đổi tư thế `j < (len - 2) / 2 + 1`.
  - Intro (mặc định 8): tiêu đề bay lên ở `len - 1.1`; nhân vật rời ở `len - 1.6 + k*0.15`; wave ở `3.4 + k*0.2`, action ở `5 + k*0.2` (khi `len < 8` thì co các mốc này theo tỉ lệ `len/8`).
  - Kết (mặc định 22): `FIN_EXIT = len - 5.7`; chữ "goodbye" hiện ở `FIN_EXIT + 2.6`.
  - Dải chữ và màu sân khấu lấy mốc từ `cues.letters`/`cues.groups`/`cues.finale`.
  - Lúc không có đoạn nào hoạt động: chỉ còn nền và dải chữ.
- [ ] **Step 2:** `CueOverlay`: khi `showCues` bật thì góc trên phải hiện `"<kind> <index> · t=<t.toFixed(1)>/<len>"` và phách hiện tại. Khung không bao giờ vẽ lớp này khi render (mặc định `false`).
- [ ] **Step 3:** `Root.tsx`: với mỗi `set` trong `SETS`, tạo `<Composition id={"Set-" + set.id} component={(p) => <AlphabetVideo set={set} {...p} />} schema={alphabetSchema} …/>`. `calculateMetadata`: có nhạc thì độ dài = `floor(musicSec*fps)` và `console.warn(musicCutWarning(...))` nếu có cảnh báo; không có nhạc thì dùng `timedDurationFrames`. Bỏ composition `ZoomiesABC`.
- [ ] **Step 4:** `scripts/render-set.mjs <id> [--draft]` → `remotion render Set-<id> out/<id>.mp4` (bản nháp: `out/<id>-draft.mp4 --scale=0.5 --crf=28`). Trong `package.json`: thêm `render:set`, `render:set:draft`; đổi `render:zoomies*` thành `node scripts/render-set.mjs zoomies [--draft]`.
- [ ] **Step 5:** Chạy `npx tsc --noEmit && npm run lint`. Kết quả mong đợi: sạch.
- [ ] **Step 6:** Render đủ các frame tham chiếu của `Set-zoomies` vào `/tmp/zs`, rồi `node scripts/stills.mjs compare ../.refs-stills/zoomies /tmp/zs`. Kết quả mong đợi: tất cả ≥ 0.995, mã thoát 0.
- [ ] **Step 7:** Thử mốc linh hoạt: trong Studio đặt `cues` với chữ C dài 8 phách và một khoảng trống 4 phách trước finale. Render frame giữa chữ C và frame trong khoảng trống, xem bằng mắt: chữ C nhảy liên tục không bị đứng hình; khoảng trống chỉ còn nền và dải chữ.
- [ ] **Step 8:** Render một frame của `SproutABC`, `LetterCircle`, `DancingABC`. Kết quả mong đợi: không lỗi.
- [ ] **Step 9:** Commit `engine: AlphabetVideo with flexible cues; Set-zoomies replaces ZoomiesABC`.

### Task 6: `GlyphCharacter`

**Files:**
- Create: `src/engine/characters/GlyphCharacter.tsx`, `src/engine/characters/glyphPoses.ts`, `test/glyphPoses.test.ts`
- Modify: `src/engine/types.ts` (điền `GlyphStyle`), `src/sets/zoomies/set.ts` (fallback theo kiểu FallbackChar cũ)

**Interfaces:**
- Produces:
  ```ts
  export type GlyphStyle = {
    font: string; weight: number;
    body: "flat" | "neon" | "jelly" | "balloon" | "crayon" | "block" | "rainbow" | "bubble" | "pixel";
    outline: string; outlineW: number;           // tỉ lệ theo height
    face: { eye: "dot" | "sparkle" | "pixel"; blush: string | null; mouth: "smile" | "open" };
    limbs: { color: string; shoe: string; width: number } | null;
  };
  export type Rig = { armL: number; armR: number; legL: number; legR: number; tilt: number; eyesClosed: boolean; mouthOpen: boolean }; // góc tính bằng độ
  export const rigFor = (pose: PoseName) => Rig;
  export const GlyphCharacter: React.FC<CharacterProps & { style: GlyphStyle; color: string }>;
  ```
- [ ] **Step 1:** Viết test: 6 tư thế cho 6 `Rig` khác nhau (không trùng cặp nào); `rigFor("wave").armR` ≤ −100 (tay giơ cao); `rigFor("jump")` có `eyesClosed` và hai chân co lên; `rigFor("lean").tilt` ≠ 0.
- [ ] **Step 2:** Chạy `npm test`. Kết quả mong đợi: FAIL.
- [ ] **Step 3:** Viết `glyphPoses.ts`, rồi `GlyphCharacter`. Dùng SVG: chữ bằng `<text>` có `paintOrder: stroke`; mặt, tay, chân vẽ bằng path/ellipse đặt theo bounding box của chữ. Khi cross-fade thì nội suy giữa `Rig` của `look.prev` và `look.pose` theo `look.fade`, để không có hai lớp hình chồng mờ lên nhau. Kiểu `pixel` vẽ chữ bằng font bitmap 7×9 khai báo trong file.
- [ ] **Step 4:** Chạy `npm test`. Kết quả mong đợi: PASS.
- [ ] **Step 5:** Bộ làm dở: tạm đổi meta của Zoomies cho thiếu chữ Q (chỉ trong test tay, không commit), render frame giữa chữ Q. Kết quả mong đợi: hiện `GlyphCharacter` màu `#7A4BC4`, không crash. Hoàn tác sau khi xem.
- [ ] **Step 6:** Commit `engine: GlyphCharacter`.

### Task 7: Bộ code đầu tiên: Neon Glow ABC

**Files:**
- Create: `src/sets/neon/set.ts`, `src/sets/neon/Background.tsx`, `src/sets/basicWords.ts`
- Modify: `src/sets/registry.ts`

**Interfaces:**
- Consumes: `SetDef`, `GlyphStyle` (`body: "neon"`).
- Produces: `basicWords: LetterDef[]` (từ và động tác lấy từ Zoomies, màu để trống cho từng bộ tự điền), dùng chung cho cả 8 bộ code.

- [ ] **Step 1:** Viết set: nền tối (`#0B0820`) với lưới neon mờ và vệt sáng chạy theo phách; mỗi chữ một màu neon bão hoà; chữ thân rỗng, viền phát sáng (nhiều lớp `drop-shadow`); font Google "Baloo 2" 800; `title: "Neon ABC Party"`, `goodbye: "Glow you later!"`, `introCast: ["N","E","O"]`.
- [ ] **Step 2:** Chạy `node scripts/stills.mjs render Set-neon /tmp/neon 0 400 760 2502 3350` và xem ảnh: chữ đọc rõ trên nền tối; mặt, tay, chân nhìn thấy được; ô chữ không tràn.
- [ ] **Step 3:** Chạy `npm run render:set:draft -- neon`. Kết quả mong đợi: render xong, không lỗi.
- [ ] **Step 4:** Commit `sets: neon`.

### Task 8: Bảy bộ code còn lại (mỗi bộ một commit, cùng quy trình như Task 7)

| id | title | body | nền | font gợi ý |
|---|---|---|---|---|
| `pixel` | 8-Bit ABC | pixel | trời pixel, mây khối, đất ô gạch | (bitmap) |
| `jelly` | Jelly Wobble ABC | jelly (bóng trong, rung theo `wobble`) | đĩa kẹo pastel | Fredoka |
| `balloon` | Balloon ABC | balloon (gradient bóng, có dây buộc) | trời xanh, mây trôi | Baloo 2 |
| `crayon` | Crayon ABC | crayon (nét sáp răng cưa bằng SVG filter) | giấy kẻ ô | Patrick Hand |
| `blocks` | Toy Blocks ABC | block (khối 3D giả, có mặt bên) | sàn phòng chơi | Lilita One |
| `rainbow` | Rainbow ABC | rainbow (sọc theo thân chữ) | đồng cỏ, cầu vồng | Fredoka |
| `bubble` | Bubble ABC | bubble (trong suốt, ánh cầu vồng) | bồn tắm, bọt | Baloo 2 |

Với mỗi bộ:
- [ ] Viết `set.ts` + `Background.tsx`, mỗi bộ có title, goodbye và `introCast` riêng.
- [ ] Render ảnh tĩnh ở 5 mốc rồi xem (đọc rõ, không trùng màu nền, ô chữ không tràn).
- [ ] Render bản nháp.
- [ ] Commit `sets: <id>`.

### Task 9: `cut-set.mjs` tổng quát

**Files:**
- Create: `scripts/cut-set.mjs`
- Delete: `scripts/cut-zoomies.mjs`
- Create: `../sets-src/zoomies/prompts.json` (chuyển `../zoomies/prompts.json` vào, thêm khối `cut`)

**Interfaces:**
- Produces: `node scripts/cut-set.mjs <id> [chữ…] [--out=<dir>]` đọc `../sets-src/<id>/raw/<id>_<L>.png` (và tên cũ `zm_<L>.png` cho Zoomies), cùng tuỳ chọn trong `../sets-src/<id>/prompts.json` → `"cut": { "keepHoles": ["Z"], "minHole": { "T": 400 }, "keepLargest": { "B": 1 } }`. Ghi kết quả vào `public/sets/<id>/` và trộn vào `meta.json` hiện có.
- [ ] **Step 1:** Chuyển logic của `cut-zoomies.mjs` sang, thay hằng số bằng giá trị đọc từ prompts.json.
- [ ] **Step 2:** Kiểm tra không đổi kết quả: `git checkout 82b2c54 -- ../zoomies/raw/zm_B.png ../zoomies/raw/zm_T.png` rồi chép vào `../sets-src/zoomies/raw/`. Chạy `node scripts/cut-set.mjs zoomies B T --out=/tmp/cut`, so với `public/sets/zoomies/B_*.png`, `T_*.png` bằng `stills.mjs compare`. Kết quả mong đợi: 1.000.
- [ ] **Step 3:** Xoá ảnh gốc vừa khôi phục, chuyển `../zoomies/` sang `../sets-src/zoomies/` (gồm `grab.ps1`, `zoomies-abc-plan.md`), cập nhật HUONG-DAN.
- [ ] **Step 4:** Commit `scripts: generic cut-set`.

### Task 10: Bộ Gemini đầu tiên: Ocean Pals (lập quy trình)

**Files:**
- Create: `../sets-src/ocean/words.md`, `../sets-src/ocean/prompts.json`, `src/sets/ocean/{set.ts,Background.tsx}`, `public/sets/ocean/*`
- Modify: `src/sets/registry.ts`

- [ ] **Step 1:** Soạn `words.md`: 26 dòng `chữ | từ | chữ cách điệu thành | động tác ô 6`. Từ là sinh vật hoặc đồ vật dưới biển, đơn giản cho trẻ 1–5 tuổi (ví dụ A anchor, B blowfish, C crab, D dolphin…). Chữ khó thì ghi `hi` (ví dụ X → "box fish").
- [ ] **Step 2: DỪNG, chờ người dùng duyệt `words.md`.**
- [ ] **Step 3:** Viết `prompts.json` theo mẫu `_template` của Zoomies, thay phần nhân vật thành "letter transformed into a sea creature". Giữ phong cách flat 2D, viền nâu, mắt to có đốm sáng, má hồng, nền trắng, lưới 3×2 cùng 6 tư thế đúng thứ tự `stand, wave, jump, lean, spin, action`. Phong cách riêng của bộ: không có giày, có bọt nước nhỏ.
- [ ] **Step 4:** Tạo chữ A qua Claude in Chrome rồi lưu vào `../sets-src/ocean/raw/ocean_A.png`. Chạy `cut-set.mjs ocean A` và ghép bảng 6 tư thế cho người dùng xem.
- [ ] **Step 5: DỪNG, chờ người dùng duyệt ảnh chữ A** (có thể phải tạo lại).
- [ ] **Step 6:** Tạo B–Z, mỗi chat Gemini mới đều đính kèm ảnh A làm mẫu. Sau mỗi chữ: chuyển file từ `~/Downloads` vào raw, cắt, kiểm tra bảng ghép, xoá ảnh gốc. Tư thế hỏng thì tạo lại. Hết lượt trong ngày thì dừng, ghi lại các chữ còn thiếu vào `words.md`.
- [ ] **Step 7:** Viết `set.ts`: nền dưới nước với tia sáng và bong bóng theo phách, `title: "Under the Sea ABC"`, `goodbye: "Sea you soon!"`, `introCast: ["O","C","S"]`.
- [ ] **Step 8:** Render ảnh tĩnh ở 5 mốc rồi xem; render bản nháp.
- [ ] **Step 9:** Ghi checklist "Làm một bộ Gemini" (Step 1–8 ở trên, rút gọn) vào HUONG-DAN, kèm lệnh `render:set`.
- [ ] **Step 10:** Commit `sets: ocean`.

### Task 11: Chín bộ Gemini còn lại (mỗi bộ một commit, theo checklist ở Task 10)
`dino`, `fruit`, `space`, `vehicles`, `plushie`, `farm`, `sweets`, `winter`, `pumpkin`. Mỗi bộ đi qua hai điểm DỪNG (duyệt danh sách từ, duyệt chữ A). Bộ nào làm dở thì vẫn render được nhờ `GlyphCharacter`. Thứ tự làm do người dùng chọn. Bộ theo mùa (`winter`, `pumpkin`) nên làm cho kịp mùa đăng video.

### Task 12: Kiểm tra cuối
- [ ] `npm test && npm run lint`: sạch.
- [ ] Zoomies so với ảnh tham chiếu: ≥ 0.995.
- [ ] Mỗi bộ trong `SETS`: render một ảnh tĩnh ở frame 760 không lỗi; kết quả ghép thành `out/all-sets.png` để xem.
- [ ] `SproutABC`, `LetterCircle`, `DancingABC` render được.
- [ ] `du -sh public` và báo lại dung lượng.
