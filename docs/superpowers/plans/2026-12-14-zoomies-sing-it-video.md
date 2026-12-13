# Video "Zoomies Sing It" (bản dài, nối vòng) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render video 16:9 dài khoảng 3:28 cho bài "Zoomies Sing It" nối vòng, bộ chữ Zoomies: nhân vật ở giữa làm đúng động tác trong lời, nền đổi theo đoạn, lượt 2 khác lượt 1.

**Architecture:** Mọi thứ mới là phần thêm, tự chọn dùng: bản đồ bài hát có thêm trường tuỳ chọn (`places`, `cues`, `card`, `tailSec`), bộ biên đạo mới `zoom` với các cảnh mới đăng ký trong registry, và `LetterDef.move` tuỳ chọn cho động tác. Bài dài được suy ra từ bài gốc bằng một hàm thuần (`loopMap`) và một script cắt nhạc; không nghe lại. Bài và bộ chữ cũ không đổi hình.

**Tech Stack:** Remotion 4 (React 19, TypeScript), vitest, zod, ffmpeg (đã có trên máy), Node 24.

**Spec:** `docs/superpowers/specs/2026-12-13-zoomies-sing-it-video-design.md` (đọc cùng kế hoạch này).

## Global Constraints

- Thư mục làm việc của mọi lệnh: `dancing-abc/`. Làm thẳng trên `main`, không tạo nhánh.
- Commit: `git -c user.name=abc-channel -c user.email=abc-channel@users.noreply.github.com commit …`, lời commit tiếng Anh theo kiểu đang có (`engine: …`, `songs: …`), kết bằng dòng `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Không push.
- Khung hình 1920×1080, 30 fps. Nhạc 111,06 BPM, phách đầu 0,371 s; một phách = 0,54025 s.
- **Không bao giờ lật gương ảnh nhân vật** (không `scaleX` âm). Hướng chạy: D và V sang trái, Z và T sang phải.
- Co giãn ảnh nhân vật trong khoảng 0,75–1,25 mỗi chiều (không tính thu nhỏ đều lúc vào/rời cảnh).
- Ảnh đã có đạo cụ thì code không vẽ thêm. Code chỉ vẽ: tia lấp lánh (A), bụi chạm đất (B, G, K), "z z" (C), sóng nước (F), vạch "beep" (R).
- Nền luôn nhạt hơn nhân vật; đổi cảnh bằng mờ chồng 1 phách.
- Lệch nhạc tối đa 1/4 phách.
- Test hiện có (178 test) phải vẫn qua sau mỗi task: `npm test`. `npm run lint` sạch trước mỗi commit.
- Không tạo ảnh mới, không làm bản 9:16, không karaoke từng âm tiết.

## Review Focus

1. Bộ chữ không khai `move` (ví dụ `sticker`) chạy với biên đạo `zoom`: chữ vẫn vào cảnh, nhảy như hiện nay rồi rời cảnh, không lỗi. Test ở Task 4.
2. Bản đồ cũ không có `places`, `cues`, `card`, `tailSec`: danh sách shot và độ dài video y như trước. Test ở Task 1.
3. Câu chữ ngắn hơn 4 phách (2–3 phách) với biên đạo `zoom`: cửa sổ động tác co lại, không có số âm hay NaN. Test ở Task 3 và Task 4.
4. Điệp khúc không còn câu chữ nào theo sau (hoặc bài không có câu chữ): `ids` là cả 26 chữ và cảnh vẫn xếp được. Test ở Task 1 và Task 6.
5. Bản đồ có `places` nhưng bộ chữ không biết vẽ nơi đó (mọi bộ ngoài Zoomies): nền vẽ như cũ. Test ở Task 5.

## File Structure

| File | Trách nhiệm |
|---|---|
| `src/engine/song/types.ts` (sửa) | Thêm trường tuỳ chọn vào bản đồ |
| `src/engine/song/plan.ts` (sửa) | `Shot` mang `cues`, `card`, `round`; điệp khúc lấy chữ sắp tới khi biên đạo yêu cầu; `tailSec` |
| `src/engine/song/choreo.ts` (sửa) | Biên đạo `zoom` |
| `src/engine/song/places.ts` (mới) | Nơi và buổi tại một phách (thuần) |
| `src/songtools/loop.ts` (mới) | `loopMap`: bản đồ gốc → bản đồ nối vòng (thuần) |
| `scripts/loop-song.mjs` (mới) | Cắt nhạc nối vòng bằng ffmpeg và ghi bản đồ dài |
| `src/engine/moves.ts` (mới) | Tám kiểu chuyển động (thuần) |
| `src/engine/types.ts`, `src/engine/SetContext.ts` (sửa) | `LetterDef.move`, `Background` nhận `place` |
| `src/engine/characters/Character.tsx` (sửa) | Xoay quanh tâm thân (`spin`), độ mờ cho `Actor` |
| `src/engine/stage.ts` (sửa) | Hằng số bố cục mới |
| `src/engine/scenes/ActText.tsx`, `ActProps.tsx`, `ActLetter.tsx` (mới) | Câu của một chữ theo bố cục mới |
| `src/engine/scenes/ZoomChorus.tsx`, `Countdown.tsx`, `ZoomParty.tsx`, `Card.tsx` (mới) | Điệp khúc, intro, kết, thẻ chữ |
| `src/engine/scenes/registry.ts`, `Strip.tsx`, `src/engine/SongVideo.tsx` (sửa) | Đăng ký cảnh; dải tiến độ ở lượt 2; truyền nơi xuống nền |
| `src/sets/zoomies/set.ts` (sửa), `src/sets/zoomies/Scenery.tsx` (mới), `Background.tsx` (sửa) | Động tác 26 chữ; năm nơi × hai buổi |
| `src/songs/zoomies-sing-it.json` (sửa tay), `zoomies-sing-it-x2.json` (script ghi), `registry.ts` (sửa) | Bản đồ và cặp ghép |
| `HUONG-DAN.md` (sửa) | Hướng dẫn |

---

### Task 1: Bản đồ bài hát và bộ lập shot: trường mới, điệp khúc "chữ sắp tới"

**Files:**
- Modify: `src/engine/song/types.ts`, `src/engine/song/plan.ts`, `src/engine/song/choreo.ts`
- Create: `src/engine/song/places.ts`
- Test: `test/songPlan.test.ts` (thêm), `test/songPlaces.test.ts` (mới)

**Interfaces:**
- Produces (types.ts):
  ```ts
  export type TimeOfDay = "day" | "night";
  export type PlaceMark = { at: number; place: string; time?: TimeOfDay };          // at = giây
  type LineBase = { start; status?; scene?; cues?: Record<string, number>; card?: string }; // cues = giây
  type SongMap = { …; places?: PlaceMark[]; tailSec?: number };
  ```
  `songMapSchema` nhận các trường này, đều tuỳ chọn.
- Produces (plan.ts): `Shot` thêm `cues?: Record<string, number>` (phách tính từ đầu shot), `card?: string`, `round?: number` (chỉ shot `letter`: 0 cho lần đầu chữ đó có câu, 1 cho lần hai…). `songDurationFrames(map, fps)` = `ceil((endSec + (tailSec ?? 0.5)) * fps)`.
- Produces (choreo.ts): `Choreo` thêm `groupIds?: "sung" | "upcoming"` (mặc định `"sung"`) và `groupMax?: number` (số chữ tối đa của một shot `group`, mặc định `MAX_GROUP_IDS` = 9). Biên đạo mới, dạng hoàn chỉnh:
  ```ts
  zoom: { id: "zoom", groupIds: "upcoming", groupMax: 8, intro: ["countdown"], recite: ["rows"], letter: ["actDrop", "actRun", "actPop"], group: ["zoomChorus"], finale: ["zoomParty"] }
  ```
  (Task này chỉ thêm hai trường vào kiểu `Choreo`. `zoom` vào `CHOREOS` ở Task 4 với các cảnh cũ làm chỗ giữ, rồi Task 6 và 7 thay dần cho tới dạng trên.)
- Produces (places.ts):
  ```ts
  export type PlaceNow = { place: string; time: TimeOfDay; prev: { place: string; time: TimeOfDay } | null; mix: number };
  /** null khi bản đồ không có places hoặc phách đứng trước mốc đầu. mix đi 0→1 trong 1 phách kể từ mốc; ngoài lúc chuyển thì prev = null, mix = 1 */
  export const placeAt = (map: SongMap, beat: number): PlaceNow | null;
  ```

- [ ] **Step 1: Viết test hỏng** trong `test/songPlan.test.ts`:

```ts
const mk = (lines: SongLine[], extra: Partial<SongMap> = {}): SongMap => ({ audio: "", bpm: 60, firstBeatSec: 0, endSec: 60, lines, ...extra });
const L = (letter: string, start: number, extra = {}) => ({ kind: "letter" as const, letter, start, text: "", ...extra });
const G = (start: number, extra = {}) => ({ kind: "group" as const, start, text: "", ...extra });

test("upcoming: a group takes the letters sung after it, up to the next group", () => {
  const s = planShots(mk([G(0), L("A", 8), L("B", 12), G(16), L("C", 24), G(28)]), { ...CHOREOS.classic, groupIds: "upcoming" });
  expect(s.filter((x) => x.kind === "group").map((x) => x.ids)).toEqual([[0, 1], [2]]);
});
test("upcoming: a group with no letter line after it takes all 26", () => {
  const s = planShots(mk([L("A", 0), G(4), G(12), L("B", 20)]), { ...CHOREOS.classic, groupIds: "upcoming" });
  expect(s[1].ids).toHaveLength(26); // G(4) is followed by a group, not by letters
});
test("upcoming: groupMax keeps the first letters of a long verse", () => {
  const s = planShots(mk([G(0), L("A", 8), L("B", 12), L("C", 16), G(20)]), { ...CHOREOS.classic, groupIds: "upcoming", groupMax: 2 });
  expect(s[0].ids).toEqual([0, 1]);
});
test("sung stays the default", () => {
  expect(planShots(mk([L("A", 0), G(4), L("B", 12)]), CHOREOS.classic)[1].ids).toEqual([0]);
});
test("cues become beats from the shot start; card and round ride along", () => {
  const s = planShots(mk([G(0, { card: "One more time!" }), L("A", 8, { cues: { pose: 11 } }), L("A", 12), G(16)], { bpm: 120 }), CHOREOS.classic);
  expect(s[0].card).toBe("One more time!");
  expect(s[1].cues).toEqual({ pose: 6 }); // (11 - 8) s at 120 BPM
  expect([s[1].round, s[2].round]).toEqual([0, 1]);
});
test("tailSec sets the picture after the audio; 0.5 s without it", () => {
  expect(songDurationFrames(mk([], { endSec: 10 }), 30)).toBe(315);
  expect(songDurationFrames(mk([], { endSec: 10, tailSec: 2.5 }), 30)).toBe(375);
});
test("an old map plans exactly as before", () => {
  const s = planShots(PAIRINGS[0].map, CHOREOS.mix);
  expect(s.every((x) => x.cues === undefined && x.card === undefined)).toBe(true);
});
```

và `test/songPlaces.test.ts`:

```ts
const map = { audio: "", bpm: 60, firstBeatSec: 0, endSec: 60, lines: [], places: [{ at: 0, place: "park" }, { at: 10, place: "jungle", time: "night" as const }] };
test("no places -> null", () => expect(placeAt({ ...map, places: undefined }, 5)).toBeNull());
test("holds a place, defaults to day", () => expect(placeAt(map, 5)).toEqual({ place: "park", time: "day", prev: null, mix: 1 }));
test("cross-fades for one beat", () => expect(placeAt(map, 10.5)).toEqual({ place: "jungle", time: "night", prev: { place: "park", time: "day" }, mix: 0.5 }));
test("settled after the beat", () => expect(placeAt(map, 11.5)).toMatchObject({ place: "jungle", prev: null, mix: 1 }));
```

- [ ] **Step 2: Chạy, thấy hỏng** — `npx vitest run test/songPlan.test.ts test/songPlaces.test.ts`; hỏng vì chưa có `groupIds`, `cues`, `placeAt`.
- [ ] **Step 3: Cài đặt.** Trong `planShots`: với `groupIds === "upcoming"`, `ids` của một shot `group` là các chữ (không trùng, theo thứ tự hát) của những câu `letter` đứng ngay sau nó cho tới câu không phải `letter` kế tiếp, cắt còn tối đa `groupMax ?? MAX_GROUP_IDS` chữ đầu; không có câu nào thì `ALL`. `finale` giữ `ALL`. `cues` đổi sang phách bằng `(giây − line.start) × bpm / 60`. Schema: `cues: z.record(z.string(), z.number().min(0)).optional()`, `card: z.string().optional()`, `places`, `tailSec: z.number().min(0).optional()`.
- [ ] **Step 4: Chạy, thấy qua** — `npm test` (toàn bộ), `npm run lint`.
- [ ] **Step 5: Commit** — `engine: song maps carry places, cues, a card and a picture tail; a choreography may stage the letters coming up`.

---

### Task 2: Bài nối vòng: `loopMap`, script cắt nhạc, hai bản đồ

**Files:**
- Create: `src/songtools/loop.ts`, `scripts/loop-song.mjs`, `test/songLoop.test.ts`
- Modify: `src/songs/zoomies-sing-it.json` (sửa tay), `src/songs/registry.ts`, `package.json` (script `loop`)
- Create (script ghi): `src/songs/zoomies-sing-it-x2.json`, `public/songs/zoomies-sing-it-x2.mp3`
- Thêm vào git: `sets-src/songs/zoomies-sing-it/` (lyrics, transcript, sha1), `public/songs/zoomies-sing-it.mp3`

**Interfaces:**
- Consumes: kiểu `SongMap`, `PlaceMark` (Task 1).
- Produces:
  ```ts
  export type LoopCut = { cutSec: number; resumeSec: number; padSec: number; second?: { time?: TimeOfDay; card?: string } };
  /** offset = cutSec + padSec − resumeSec. Giữ mọi line/place có mốc < cutSec; chép mọi line/place có mốc ≥ resumeSec với mốc (và cues) cộng offset.
   *  Phần chép: place nhận second.time; line đầu tiên nhận second.card. endSec cộng offset; audio đổi thành `audio`. */
  export const loopMap = (map: SongMap, cut: LoopCut, audio: string): SongMap;
  ```
- Produces: lệnh `npm run loop -- zoomies-sing-it` đọc `src/songs/zoomies-sing-it.json` và `public/songs/zoomies-sing-it.mp3`, ghi `public/songs/zoomies-sing-it-x2.mp3` và `src/songs/zoomies-sing-it-x2.json`. Tham số cắt là hằng số đầu script: `cutSec 95.09`, `resumeSec 6.52`, `padSec 0.031`, `second { time: "night", card: "One more time!" }`.
- Produces: `PAIRINGS` có thêm `{ song: "zoomies-sing-it-x2", set: "zoomies", choreo: "mix" }` (đổi sang `"zoom"` ở Task 6).

- [ ] **Step 1: Viết test hỏng** `test/songLoop.test.ts`:

```ts
const base: SongMap = { audio: "a.mp3", bpm: 60, firstBeatSec: 0, endSec: 40, places: [{ at: 0, place: "park" }, { at: 30, place: "party" }],
  lines: [{ kind: "group", start: 4, text: "c" }, { kind: "letter", letter: "A", start: 12, text: "", cues: { pose: 14 } }, { kind: "group", start: 30, text: "end" }] };
const cut = { cutSec: 28, resumeSec: 3, padSec: 1, second: { time: "night" as const, card: "One more time!" } }; // offset 26
const out = loopMap(base, cut, "b.mp3");
test("first pass up to the cut, second pass from the resume point, shifted", () => {
  expect(out.lines.map((l) => l.start)).toEqual([4, 12, 30, 38, 56]);
  expect(out.endSec).toBe(66);
  expect(out.audio).toBe("b.mp3");
});
test("cues shift with their line", () => expect(out.lines[3].cues).toEqual({ pose: 40 }));
test("the second pass opens with the card and is at night", () => {
  expect(out.lines[2].card).toBe("One more time!");
  expect(out.places).toEqual([{ at: 0, place: "park" }, { at: 29, place: "park", time: "night" }, { at: 56, place: "party", time: "night" }]);
});
test("the real long map: every letter twice, every line on the beat grid", () => {
  const m = PAIRINGS.find((p) => p.song === "zoomies-sing-it-x2")!.map;
  const letters = m.lines.filter((l) => l.kind === "letter");
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") expect(letters.filter((l) => l.letter === c)).toHaveLength(2);
  for (const l of m.lines) { const b = beatOf(m, l.start); expect(Math.abs(b - Math.round(b))).toBeLessThan(0.02); }
  expect(validateSong(m).errors).toEqual([]);
  expect(m.lines.some((l) => l.status === "guess")).toBe(false);
});
```

(Place có mốc < resumeSec không được chép: mốc 0 chỉ có một; nhưng nơi đang hiệu lực tại `resumeSec` phải được chép về mốc `cutSec + padSec`, như dòng `{ at: 29, place: "park", time: "night" }` ở trên.)

- [ ] **Step 2: Chạy, thấy hỏng** — `npx vitest run test/songLoop.test.ts`.
- [ ] **Step 3: Viết `loopMap`** theo chú thích ở Interfaces.
- [ ] **Step 4: Sửa tay `src/songs/zoomies-sing-it.json`** (giây = 0,371 + phách × 0,54025; bỏ mọi `"status": "guess"`):

| Câu | Sửa thành |
|---|---|
| Group đầu (đang ở 1,45 s, gồm cả intro nói) | `start: 6.854` (phách 12), `text` chỉ còn bốn câu điệp khúc |
| U, V, W, X, Y | `start` 76.006, 78.167, 80.328, 82.489, 84.650 (phách 140, 144, 148, 152, 156) |
| E | thêm `"cues": { "pose": <start của E + 1.783> }` (tiếng "crack" thứ ba, phách 3,3 của câu) |
| Y | thêm `"cues": { "act": <start + 2.269> }` ("up" ở phách 4,2) |
| Z | thêm `"cues": { "act": <start + 2.485> }` ("zoom" ở phách 4,6) |
| Hai group cuối (95,45 s và 104,10 s) | gộp thành một group `start: 95.455`, `text` nối cả hai, `"cues": { "goodbye": 110.582, "zoom": 114.88 }` |
| Gốc bản đồ | `"tailSec": 2.5` và `"places"`: `park` tại 0; `jungle` tại 32.786 (phách 60); `road` tại 58.718 (phách 108); `stars` tại 84.650 (phách 156); `party` tại 95.455 (phách 176) |

- [ ] **Step 5: Viết `scripts/loop-song.mjs`**: chạy ffmpeg với đúng bộ lọc đã dùng cho bản thử người dùng đã duyệt, rồi gọi `loopMap` (import từ `src/songtools/loop.ts`, cùng cách `scripts/song.mjs` import TypeScript) và ghi JSON:

```
[0:a]atrim=0:95.09,afade=t=out:st=95.04:d=0.05,apad=pad_dur=0.031[a];
[0:a]atrim=start=6.52,asetpts=PTS-STARTPTS,afade=t=in:d=0.02[b];
[a][b]concat=n=2:v=0:a=1[o]      → -c:a libmp3lame -b:a 256k
```

- [ ] **Step 6: Kiểm file nhạc đã chuẩn hoá có lệch so với file gốc không.** Các mốc cắt đo trên file gốc; `public/songs/zoomies-sing-it.mp3` là bản mã hoá lại. Đo tiếng trống phách 12 trên bản chuẩn hoá (cửa sổ 10 ms quanh 6,80 s, mức RMS tăng vọt):

```bash
ffmpeg -v error -ss 6.6 -t 0.4 -i public/songs/zoomies-sing-it.mp3 -af "asetnsamples=480,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-" -f null - | grep -o 'RMS_level=.*'
```

Chạy cùng lệnh trên `~/Downloads/Zoomies Sing It.mp3`. Nếu chỗ tăng vọt lệch nhau quá 10 ms thì cộng độ lệch đó vào `cutSec` và `resumeSec` trong script, và ghi chú con số vào đầu script.

- [ ] **Step 7: Chạy `npm run loop -- zoomies-sing-it`**, thêm cặp ghép vào `src/songs/registry.ts`. Kiểm: `ffprobe` cho độ dài 204,84 s (±0,05); `node scripts/detect-bpm.mjs public/songs/zoomies-sing-it-x2.mp3` cho 111,06 BPM, phách đầu 0,371 s (±0,02).
- [ ] **Step 8: Chạy `npm test` và `npm run lint`**, thấy qua.
- [ ] **Step 9: Commit** (gồm cả file bài gốc đã nhập) — `songs: Zoomies Sing It, and its looped long version made by one script`.

---

### Task 3: Tám kiểu chuyển động (thuần)

**Files:**
- Create: `src/engine/moves.ts`, `test/moves.test.ts`
- Modify: `src/engine/types.ts`, `src/engine/SetContext.ts`

**Interfaces:**
- Produces:
  ```ts
  export type MoveKind = "reach" | "bounce" | "tuck" | "run" | "shake" | "spin" | "swing" | "stomp";
  export type PropKind = "glint" | "dust" | "zz" | "wave" | "beep";
  export type MoveDef = {
    kind: MoveKind;
    /** run / roll / lunge direction: -1 left, 1 right (default 1) */
    dir?: -1 | 1;
    /** 0..1: slow and small (tiptoe, slow stomp) … 1 = normal (default 1) */
    pace?: number;
    /** spin: roll along the floor and back instead of turning on the spot */
    roll?: boolean;
    /** swing: hang from above (pivot at the top) */
    hang?: boolean;
    /** run: how many times it crosses the frame (default 1; the last crossing ends off-frame) */
    laps?: number;
    prop?: PropKind;
  };
  /** dx px from its spot; m = lift + squash; rot = degrees about the feet; spin = degrees about the body centre; shake = px the whole frame shakes; gone = it has left the frame for good */
  export type MoveOut = { dx: number; m: Motion; rot: number; spin: number; shake: number; gone: boolean; /** beats (from u = 0) of each floor contact so far, for dust and beep props */ hits: number[] };
  /** u = beats since the action began, len = beats the action lasts (> 0). Outside 0..len it returns rest (or gone, for a run). */
  export const moveAt = (def: MoveDef, u: number, len: number): MoveOut;
  export const REST_MOVE: MoveOut;
  ```
- Produces: `LetterDef.move?: MoveDef`; `Letter.move: MoveDef | null` trong `SetContext`.

Hành vi từng kiểu (biên độ do người làm chỉnh, trong giới hạn co giãn 0,75–1,25):
- `reach`: `sy` lên tới khoảng 1,2 và `sx` xuống tương ứng, nhấc nhẹ; một lần mỗi 2 phách.
- `bounce`: bật lên mỗi phách, bẹp lúc chạm đất; mỗi lần chạm đất ghi một `hit`.
- `tuck`: thu nhỏ đều xuống khoảng 0,8 và cúi `rot` tới khoảng 20°, giữ, rồi bung ra trước khi hết.
- `run`: nghiêng người rồi đi `dir × (W/2 + 400)` px ra khỏi khung; với `laps > 1` thì mỗi lượt sau vào lại từ mép đối diện và đi cùng hướng; `gone` đúng sau lượt cuối. `pace < 1`: bước nhỏ có nhún, vẫn ra khỏi khung khi hết `len`.
- `shake`: `rot` rung nhanh ±4°, `dx` rung ±6 px.
- `spin`: `spin` quay đủ số vòng nguyên trong `len` (kết thúc ở bội số của 360°). Với `roll`: vừa quay vừa đi `dir × 500` px rồi quay ngược về chỗ.
- `swing`: `rot` lắc ±14° theo hình sin, chu kỳ 2 phách; với `hang` thì dùng `spin` (quay quanh tâm) thay cho `rot` và nhấc lên 60 px.
- `stomp`: nhún nặng mỗi phách (mỗi 2 phách khi `pace < 1`), mỗi lần chạm ghi một `hit`, `shake` 10 px tắt nhanh; `dir` cho cú chồm tới trước 120 px ở lần cuối.

- [ ] **Step 1: Viết test hỏng** `test/moves.test.ts`:

```ts
const KINDS: MoveKind[] = ["reach", "bounce", "tuck", "run", "shake", "spin", "swing", "stomp"];
const samples = (len: number) => Array.from({ length: 200 }, (_, k) => (k / 199) * len);
describe.each(KINDS)("%s", (kind) => {
  test.each([0.6, 1.4, 4, 8])("stays in bounds and finite for a %d-beat action", (len) => {
    for (const u of samples(len)) {
      const o = moveAt({ kind }, u, len);
      for (const v of [o.dx, o.m.h, o.m.sx, o.m.sy, o.m.scale, o.rot, o.spin, o.shake]) expect(Number.isFinite(v)).toBe(true);
      expect(o.m.sx).toBeGreaterThanOrEqual(0.75); expect(o.m.sx).toBeLessThanOrEqual(1.25);
      expect(o.m.sy).toBeGreaterThanOrEqual(0.75); expect(o.m.sy).toBeLessThanOrEqual(1.25);
      expect(o.m.h).toBeGreaterThanOrEqual(0);
    }
  });
  test("starts from rest", () => expect(moveAt({ kind }, 0, 4)).toMatchObject({ dx: 0, rot: 0, gone: false }));
});
test.each(KINDS.filter((k) => k !== "run"))("%s is back on its spot, upright, at the end", (kind) => {
  const o = moveAt({ kind }, 4, 4);
  expect(Math.abs(o.dx)).toBeLessThan(1); expect(Math.abs(o.rot)).toBeLessThan(0.5); expect(Math.abs(o.spin % 360)).toBeLessThan(0.5);
});
test("run leaves the frame on its own side and never comes back", () => {
  expect(moveAt({ kind: "run", dir: -1 }, 4, 4).dx).toBeLessThan(-1300);
  expect(moveAt({ kind: "run", dir: 1 }, 4, 4).dx).toBeGreaterThan(1300);
  expect(moveAt({ kind: "run", dir: 1 }, 5, 4).gone).toBe(true);
});
test("run with laps re-enters from the far side, moving the same way", () => {
  const xs = samples(8).map((u) => moveAt({ kind: "run", dir: 1, laps: 2 }, u, 8).dx);
  expect(xs.some((x) => x < -1000)).toBe(true);                       // came back in from the left
  expect(moveAt({ kind: "run", dir: 1, laps: 2 }, 8, 8).dx).toBeGreaterThan(1300);
});
test("a rolling spin travels and returns", () => {
  expect(Math.max(...samples(4).map((u) => moveAt({ kind: "spin", roll: true, dir: 1 }, u, 4).dx))).toBeGreaterThan(300);
});
test("bounce and stomp report their floor contacts", () => {
  expect(moveAt({ kind: "bounce" }, 3.9, 4).hits.length).toBeGreaterThanOrEqual(3);
  expect(moveAt({ kind: "stomp", pace: 0.5 }, 3.9, 4).hits.length).toBeLessThan(moveAt({ kind: "stomp" }, 3.9, 4).hits.length);
});
```

- [ ] **Step 2: Chạy, thấy hỏng** — `npx vitest run test/moves.test.ts`.
- [ ] **Step 3: Viết `moveAt`**, thêm `move` vào `LetterDef` và `Letter` (`makeSetCtx`: `move: d.move ?? null`).
- [ ] **Step 4: Chạy `npm test`, `npm run lint`**, thấy qua.
- [ ] **Step 5: Commit** — `engine: eight shared action moves (reach, bounce, tuck, run, shake, spin, swing, stomp)`.

---

### Task 4: Câu của một chữ theo bố cục mới

**Files:**
- Create: `src/engine/scenes/ActLetter.tsx`, `ActText.tsx`, `ActProps.tsx`, `test/actLetter.test.ts`
- Modify: `src/engine/stage.ts`, `src/engine/characters/Character.tsx`, `src/engine/scenes/registry.ts`, `src/sets/zoomies/set.ts`

**Interfaces:**
- Consumes: `moveAt`, `MoveDef`, `MoveOut` (Task 3); `Shot.cues`, `Shot.round` (Task 1); `drop`, `runIn`, `grow`, `leave`, `idle` trong `motion.ts`.
- Produces (stage.ts): `ACT_X = 960`, `ACT_FOOT = 800`, `ACT_H = 500`, `H = 1080`.
- Produces (Character.tsx): `CharacterProps.spin?: number` (độ, quay quanh điểm `(x, footY − height/2)`; áp dụng cho cả ba loại nhân vật bằng một lớp bọc); `Actor` nhận thêm `spin?: number` và `opacity?: number` (truyền xuống `Character`, bóng đổ nhân theo).
- Produces (ActLetter.tsx):
  ```ts
  export type Entrance = "drop" | "run" | "pop";
  /** Pure timing of a letter line of `len` beats. actAt = cues.act ?? min(2.2, len × 0.55); poseAt = cues.pose ?? actAt; exitAt = len − 0.4 */
  export const actTiming = (len: number, cues?: Record<string, number>): { actAt: number; poseAt: number; exitAt: number; actLen: number };
  /** The two letters that copy the lead on a repeat round: the two before it in the alphabet, wrapping (A -> Y, Z) */
  export const followers = (i: number): [number, number];
  export const ActDrop, ActRun, ActPop: React.FC<SceneProps>;
  ```
  Đăng ký trong `SCENES.letter` với tên `actDrop`, `actRun`, `actPop`.
- Produces (ActText.tsx): `ActText: React.FC<{ i: number; b: number; exit: number; word: string; hi?: number; actAt: number }>` — huy hiệu "Aa", thẻ từ, lời động tác.
- Produces (ActProps.tsx): `ActProp: React.FC<{ kind: PropKind; x: number; footY: number; height: number; u: number; len: number; out: MoveOut; color: string }>`.
- Produces (zoomies/set.ts): mỗi dòng của `ROWS` có thêm `MoveDef`.

Bố cục và nhịp (spec mục 5.2, 5.3):
- Huy hiệu "Aa": góc trên trái, tâm khoảng (250, 300), chữ hoa cỡ 200 màu của chữ trên nền trắng bo tròn; bật vào ở phách 0, nhún hai lần ở phách 0,3 và 0,7.
- Thẻ từ: căn giữa quanh x = 760, top 850, cao 170; bật lên ở phách 1,3. Lời động tác (`L.action`) nằm bên phải thẻ từ, cỡ khoảng 80, màu `ink`, bật ra ở `actAt`. Cả hai mờ đi từ `exit`.
- Nhân vật: `ACT_X`, `ACT_FOOT`, `ACT_H`. Vào cảnh trong khoảng phách −0,5 → 0 theo `Entrance` (`drop` rơi từ trên, `run` chạy vào từ trái, `pop` lớn lên từ chùm sao). Tư thế: `stand` → `wave` từ phách 0,3 → `action` từ `poseAt`. Từ `actAt` tới `exitAt` áp `moveAt(L.move, b − actAt, actLen)`; câu dài hơn 4 phách thì `actLen` dài theo, động tác tự lặp. Hết `exitAt`: rời cảnh bằng `leave` (nhảy lên tan thành sao), trừ kiểu `run` (đã tự ra khỏi khung, `gone`).
- Bộ chữ không có `move`: từ phách 2 đổi tư thế theo `DANCE` như `LetterScene` hiện nay.
- `shake` của `MoveOut` dịch cả cảnh nhân vật (không dịch chữ và nền).
- `round ≥ 1`: vẽ hai chữ `followers(i)` phía sau, ở x = `ACT_X ∓ 430`, cao `ACT_H × 0.55`, độ mờ 0,55, tư thế `stand` rồi `jump` từ `actAt`; chúng nhận cùng `moveAt` nhưng với `def.kind === "run"` thì thay bằng `bounce` (bạn làm theo không chạy mất). Chúng vào bằng `grow` ở phách 0 và rời ở `exitAt`.
- Đạo cụ (`ActProps`): `glint` 5 tia nhỏ phía trên đầu, nháy theo `u`; `dust` cụm bụi tại chân cho mỗi `hit`; `zz` hai chữ "z" bay lên chậm; `wave` một đường sóng nước dưới chân, trôi ngang; `beep` ba vạch ngắn cạnh đầu, mỗi `hit` một lần nháy. Màu trắng hoặc màu chữ nhạt.

Động tác 26 chữ (ghi vào `ROWS`):

| | | | |
|---|---|---|---|
| A `reach`, prop `glint` | H `stomp`, pace 0.5 | O `swing` | V `run`, dir −1 |
| B `bounce`, prop `dust` | I `shake` | P `spin`, roll, dir 1 | W `shake` |
| C `tuck`, prop `zz` | J `shake` | Q `tuck` | X `tuck` |
| D `run`, dir −1 | K `bounce`, prop `dust` | R `stomp`, prop `beep` | Y `reach`, pace 0.5 |
| E `shake` | L `stomp`, dir 1 | S `spin` | Z `run`, dir 1, laps 2 |
| F `swing`, prop `wave` | M `swing`, hang | T `run`, dir 1, pace 0.4 | |
| G `bounce`, prop `dust` | N `swing` | U `spin` | |

- [ ] **Step 1: Viết test hỏng** `test/actLetter.test.ts`:

```ts
const near = (v: number) => expect.closeTo(v, 5);
test("timing of a normal 4-beat line", () => expect(actTiming(4)).toEqual({ actAt: near(2.2), poseAt: near(2.2), exitAt: near(3.6), actLen: near(1.4) }));
test("cues move the action and the pose change", () => {
  expect(actTiming(4, { pose: 3.3 })).toMatchObject({ actAt: near(2.2), poseAt: 3.3 });
  expect(actTiming(12, { act: 4.6 })).toMatchObject({ actAt: 4.6, poseAt: 4.6, exitAt: near(11.6), actLen: near(7) });
});
test.each([2, 2.5, 3])("a %d-beat line still has a positive action window", (len) => {
  const t = actTiming(len);
  expect(t.actAt).toBeGreaterThan(0); expect(t.actLen).toBeGreaterThan(0.3); expect(t.exitAt).toBeGreaterThan(t.actAt);
});
test("followers are the two letters before, wrapping", () => {
  expect(followers(2)).toEqual([0, 1]); expect(followers(0)).toEqual([24, 25]); expect(followers(1)).toEqual([25, 0]);
});
test("every Zoomies letter has a move; runners follow their picture", () => {
  const L = zoomies.letters;
  expect(L.every((l) => l.move)).toBe(true);
  expect([L[3].move, L[21].move, L[25].move, L[19].move].map((m) => [m!.kind, m!.dir])).toEqual([["run", -1], ["run", -1], ["run", 1], ["run", 1]]);
});
test("each act scene renders to markup for a set with moves and a set without", () => {
  for (const set of [zoomies, sticker]) for (const Scene of [ActDrop, ActRun, ActPop]) for (const round of [0, 1]) for (const t of [-0.4, 0.5, 2.5, 3.8]) {
    const shot: Shot = { id: "letter-0", kind: "letter", scene: "actDrop", start: 0, beats: 4, ids: [4], calls: [], letter: 4, word: "egg", round, cues: { pose: 3.3 } };
    const html = renderToStaticMarkup(h(SetContext.Provider, { value: makeSetCtx(set) }, h(Scene, { shot, t })));
    expect(html).not.toContain("NaN");
    expect(html).not.toMatch(/scale\(-/); // never mirrored
  }
});
```

(Nếu `renderToStaticMarkup` không chạy được vì `Img`/`staticFile` của Remotion ngoài composition, theo cách `test/songScenes.test.ts` và các test cảnh hiện có đang làm; nếu không có tiền lệ, giữ bốn test thuần ở trên và thay test cuối bằng ảnh tĩnh ở Step 5.)

- [ ] **Step 2: Chạy, thấy hỏng** — `npx vitest run test/actLetter.test.ts`.
- [ ] **Step 3: Cài đặt** theo mục "Bố cục và nhịp"; `test/songScenes.test.ts` ("every registered scene is used by some choreography") sẽ đòi thêm tên cảnh vào một biên đạo: tạm thêm biên đạo `zoom` vào `CHOREOS` với `intro: ["title"], group: ["row"], finale: ["party"]` và ba kiểu `letter` mới; Task 6 và 7 thay các kiểu còn lại.
- [ ] **Step 4: Chạy `npm test`, `npm run lint`**, thấy qua.
- [ ] **Step 5: Xem bằng mắt.** Render ảnh tĩnh ở các câu A (vươn), B (nảy), C (thu), D (chạy trái), E (trước và sau tiếng "crack" thứ ba), P (lăn), M (treo), H (giậm), và một chữ ở lượt 2 (có bạn làm theo):

```bash
npx remotion still Song out/act-<chữ>.png --frame=<frame> --props=<file props với choreo "zoom", map zoomies-sing-it-x2, set zoomies>
```

Frame = `round((giây của câu + phách trong câu × 0.54025) × 30)`. Đọc từng ảnh: nhân vật nằm trọn trong khung (trừ lúc chạy ra), không che huy hiệu hay thẻ từ, không bị lật, đạo cụ đúng chữ. Sửa cho tới khi đạt.
- [ ] **Step 6: Commit** — `engine: act letter scenes (character centre stage, moves that follow the lyrics, followers on a repeat)`; `sets: Zoomies moves for all 26 letters` có thể gộp chung một commit.

---

### Task 5: Nền theo nơi và buổi

**Files:**
- Create: `src/sets/zoomies/Scenery.tsx`, `test/scenery.test.ts`
- Modify: `src/engine/types.ts` (`Background` props), `src/engine/SongVideo.tsx`, `src/sets/zoomies/Background.tsx`

**Interfaces:**
- Consumes: `placeAt`, `PlaceNow` (Task 1).
- Produces: `SetDef.Background: React.FC<{ beat: number; color: string; place?: PlaceNow | null }>`. `SongVideo` truyền `place={placeAt(map, beat)}`.
- Produces (Scenery.tsx):
  ```ts
  export const PLACES = ["park", "jungle", "road", "stars", "party"] as const;
  export type PlaceName = (typeof PLACES)[number];
  export const isPlace = (s: string): s is PlaceName;
  /** One place at one time of day, full frame. color tints the floor only. */
  export const Scenery: React.FC<{ place: PlaceName; time: TimeOfDay; beat: number; color: string }>;
  ```
- `zoomies/Background.tsx`: khi `place` có và `isPlace(place.place)` thì vẽ `Scenery` (lúc chuyển: nơi cũ ở dưới, nơi mới ở trên với `opacity = mix`); ngược lại vẽ nền chấm bi như cũ. Các bộ chữ khác không đổi (thừa prop, bỏ qua).

Nội dung năm nơi (spec mục 5.7), mỗi nơi 3 lớp trôi ngang chậm theo `beat` (xa chậm, gần nhanh hơn, tối đa vài px mỗi phách), mặt đất ngang ở y = `ACT_FOOT + 20`, phần dưới mặt đất là dải màu phẳng nhạt để thẻ từ dễ đọc:
- `park`: trời xanh nhạt, mây, đồi cỏ hai lớp, hàng rào thấp.
- `jungle`: trời xanh ngọc nhạt, đồi xa, tán lá hai bên, dây leo rủ từ mép trên.
- `road`: trời cam hồng nhạt, dãy nhà xa, cột đèn, con đường là mặt đất.
- `stars`: trời tím than dịu, sao nhấp nháy, trăng, đồi tối; có vòng sáng mềm quanh `ACT_X` (đèn rọi). Tối ở cả hai buổi.
- `party`: nền ấm, cờ dây tam giác ở trên, bóng bay hai bên, đèn tròn mờ.
- `night` (trừ `stars`): cùng hình, bảng màu chuyển sang xanh tím chiều tối, thêm đom đóm hoặc đèn sáng. Độ bão hoà mọi màu nền thấp hơn màu thân nhân vật trong `ROWS`.

- [ ] **Step 1: Viết test hỏng** `test/scenery.test.ts`:

```ts
test("every place the long song names is one Zoomies can draw", () => {
  const m = PAIRINGS.find((p) => p.song === "zoomies-sing-it-x2")!.map;
  expect(m.places!.length).toBeGreaterThanOrEqual(9);
  for (const p of m.places!) expect(isPlace(p.place)).toBe(true);
});
test("the long song: day first, night after the join, party once at the end", () => {
  const m = PAIRINGS.find((p) => p.song === "zoomies-sing-it-x2")!.map;
  const at = (sec: number) => placeAt(m, beatOf(m, sec))!;
  expect(at(20)).toMatchObject({ place: "park", time: "day" });
  expect(at(100)).toMatchObject({ place: "park", time: "night" });
  expect(m.places!.filter((p) => p.place === "party")).toHaveLength(1);
});
test("an unknown place falls back to the plain backdrop", () => expect(isPlace("moon")).toBe(false));
```

- [ ] **Step 2: Chạy, thấy hỏng**; **Step 3: Cài đặt**; **Step 4: `npm test`, `npm run lint`** qua.
- [ ] **Step 5: Xem bằng mắt.** Render 9 ảnh tĩnh (bốn nơi × hai buổi, cộng `party`), mỗi ảnh ở giữa một câu chữ để có nhân vật trong khung. Đọc từng ảnh: nhân vật là thứ sáng và đậm nhất; thẻ từ đọc rõ; không có vật nền nào cắt ngang mặt nhân vật. Thêm một ảnh ở giữa lúc chuyển cảnh (nửa phách sau mốc `jungle`).
- [ ] **Step 6: Commit** — `sets: Zoomies scenery (five places, day and night) that follows the song's places`.

---

### Task 6: Điệp khúc, thẻ "One more time!", dải tiến độ ở lượt 2

**Files:**
- Create: `src/engine/scenes/ZoomChorus.tsx`, `src/engine/scenes/Card.tsx`
- Modify: `src/engine/scenes/registry.ts`, `src/engine/song/choreo.ts`, `src/engine/scenes/Strip.tsx`, `src/engine/SongVideo.tsx`, `src/songs/registry.ts`
- Test: `test/songScenes.test.ts`, `test/songPlan.test.ts` (thêm)

**Interfaces:**
- Consumes: `Shot.ids` (chữ sắp tới), `Shot.card`, `rowHomes`, `finHomes`, `Group` trong `Chorus.tsx`.
- Produces: cảnh `zoomChorus` trong `SCENES.group`; `Card: React.FC<{ text: string; t: number }>` (bật ra ở t = −1, giữ, biến mất ở t = 3,5); `CHOREOS.zoom.group = ["zoomChorus"]`, `groupIds: "upcoming"`; cặp ghép `zoomies-sing-it-x2` đổi sang `choreo: "zoom"`.
- Produces (Strip.tsx): `StripPlan.again?: { i: number; from: number; to: number }[]` — trong các khoảng này biểu tượng của chữ `i` nhún lên (cao thêm 18 px theo nửa hình sin mỗi phách). `SongVideo` điền `again` từ các shot `letter` có `round ≥ 1`.
- Produces (plan.ts): `hide` của dải tiến độ trong `SongVideo` không còn ẩn dải khi shot `group` có hơn 9 chữ **nếu** cảnh là `zoomChorus` (cảnh này cần dải để gợn sóng).

Diễn biến `zoomChorus` (spec mục 5.5; `t` tính bằng phách, shot dài 16 phách; shot ngắn hơn thì co đều theo `len / 16`):

| t | Trên hình |
|---|---|
| 0,3 và 0,8 | Hai lượt lao ngang: ba chữ đầu của `ids` rồi ba chữ kế, tư thế `lean`, chạy từ trái sang phải cả khung trong 0,5 phách, có 3 vạch tốc độ trắng phía sau |
| 2,0 – 2,6 | Ba chữ đầu của `ids` bật to (cao 420) ở x = 560, 960, 1360, lần lượt cách nhau 0,25 phách; rời ở t = 3,7 |
| 4 – 8 | Cả `ids` chạy vào từ trái nối đuôi (cách nhau 0,35 phách) tới vị trí `rowHomes(ids.length)` |
| 8 – 12 | Hàng đứng nhún; dải 26 chữ phía trên gợn sóng A→Z (mỗi ô nhún lệch 0,12 phách, hai lượt) |
| 12 – 14,5 | Cả hàng tư thế `wave`, nhảy theo phách |
| 14,5 – 16 | Rời cảnh bằng `leave`, lệch nhau 0,07 phách |

Khi `ids` có hơn 9 chữ (điệp khúc không có verse theo sau): dùng `finHomes` và bỏ hai bước đầu.

- [ ] **Step 1: Viết test hỏng**:

```ts
// songScenes.test.ts
test("the long song is staged by zoom: choruses preview their verse", () => {
  const p = PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!;
  expect(p.choreo).toBe("zoom");
  const g = planShots(p.map, CHOREOS.zoom).filter((s) => s.kind === "group");
  expect(g.map((s) => s.ids.length)).toEqual([8, 8, 8, 8, 8, 8]);
  expect(g[0].ids).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(g[2].ids[0]).toBe(16);                       // Q
  expect(g[3].card).toBe("One more time!");
  expect(g.every((s) => s.scene === "zoomChorus")).toBe(true);
});
test("letters come in a different way on the second round", () => {
  const s = planShots(PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!.map, CHOREOS.zoom).filter((x) => x.kind === "letter");
  for (let i = 0; i < 26; i++) { const [a, b] = s.filter((x) => x.letter === i); expect([a.round, b.round]).toEqual([0, 1]); expect(a.scene).not.toBe(b.scene); }
});
```

(Sau điệp khúc thứ ba là 10 câu chữ liền nhau, Q–X rồi Y, Z của bridge; `groupMax: 8` của `zoom` giữ lại đúng Q–X.)

- [ ] **Step 2: Chạy, thấy hỏng**; **Step 3: Cài đặt**; **Step 4: `npm test`, `npm run lint`** qua.
- [ ] **Step 5: Xem bằng mắt.** Ảnh tĩnh của điệp khúc đầu ở t = 0,5; 2,5; 6; 10; 13 và của điệp khúc đầu lượt 2 ở t = 0,5 (có thẻ "One more time!"). Kiểm: không chữ nào chồng lên dải tiến độ; thẻ không che ba chữ bật to.
- [ ] **Step 6: Commit** — `engine: zoom chorus (dash, A-B-C pop, conga, strip wave), a card for a line, the strip hops on a repeat`.

---

### Task 7: Intro đếm ngược và đoạn kết

**Files:**
- Create: `src/engine/scenes/Countdown.tsx`, `src/engine/scenes/ZoomParty.tsx`
- Modify: `src/engine/scenes/registry.ts`, `src/engine/song/choreo.ts`
- Test: `test/songScenes.test.ts` (thêm)

**Interfaces:**
- Consumes: `Shot.cues` (`goodbye`, `zoom`), `Group`, `finHomes`, `IDS`, `Goodbye`, `Confetti`, `runOut`.
- Produces: cảnh `countdown` (`SCENES.intro`) và `zoomParty` (`SCENES.finale`); `CHOREOS.zoom` hoàn chỉnh như ở Task 1.

`countdown` (shot intro dài `len` phách, ở bài này là 12):
- Tiêu đề của bộ chữ rơi từng chữ như `Intro` hiện nay, giữ tới `len − 4,5` rồi bay lên.
- Ba chữ `introCast` đứng ở x = 560, 960, 1360 trên một vạch kẻ sọc trắng dưới chân (vạch xuất phát), tư thế `stand` rồi `lean` từ `len − 4`.
- Số "3", "2", "1" bật to giữa khung (cỡ 420, màu ba chữ `introCast`) ở `len − 3,8`, `len − 2,8`, `len − 1,8`, mỗi số giữ 0,8 phách. "GO!" ở `len − 0,8`; cùng lúc ba chữ chạy ra bên phải bằng `runOut`.
- Intro ngắn hơn 8 phách: bỏ tiêu đề, chỉ đếm.

`zoomParty` (shot finale; ở bài này dài khoảng 37 phách, `cues.goodbye ≈ 28`, `cues.zoom ≈ 36`):
- Cả 26 chữ rơi xuống `finHomes` (lệch nhau 0,04 phách), pháo giấy suốt đoạn.
- Nhảy theo `DANCE`, đổi tư thế mỗi 2 phách; từ phách 16 đổi điệu: cả nhóm làm sóng trái→phải (mỗi chữ bật cao lệch theo cột) thay cho nhảy tại chỗ.
- `Goodbye` bật ra ở `cues.goodbye` (không có cue: `shot.goodbyeAt`).
- Ở `cues.zoom` (không có cue: `len − 1`): mọi chữ nghiêng rồi lao ra khỏi khung, hàng trên và dưới sang phải, hàng giữa sang trái, trong 0,8 phách, có vạch tốc độ. Sau đó chỉ còn nền, pháo giấy và lời chào cho tới hết video (`tailSec`).

- [ ] **Step 1: Viết test hỏng**:

```ts
test("the long song ends on one long finale that knows when to say goodbye and when to zoom", () => {
  const p = PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!;
  const s = planShots(p.map, CHOREOS.zoom);
  expect(s[0]).toMatchObject({ kind: "intro", scene: "countdown" });
  expect(s[0].beats).toBeCloseTo(12, 1);
  const f = s.at(-1)!;
  expect(f).toMatchObject({ kind: "finale", scene: "zoomParty" });
  expect(f.beats).toBeGreaterThan(36);
  expect(f.cues!.goodbye).toBeCloseTo(28, 0);
  expect(f.cues!.zoom).toBeCloseTo(36, 0);
  expect(songDurationFrames(p.map, 30) / 30).toBeGreaterThan(p.map.endSec + 2.4);
});
```

- [ ] **Step 2: Chạy, thấy hỏng**; **Step 3: Cài đặt**; **Step 4: `npm test`, `npm run lint`** qua (test "every registered scene is used" giờ phải qua mà không cần kiểu tạm ở Task 4).
- [ ] **Step 5: Xem bằng mắt.** Ảnh tĩnh: intro ở phách 3 (tiêu đề), 8,5 ("3"), 11,5 ("GO!"); kết ở phách 10, 20 (sóng), 30 (lời chào), 36,5 (đang lao ra), 38 (chỉ còn lời chào).
- [ ] **Step 6: Commit** — `engine: countdown intro and a zoom-away party finale`.

---

### Task 8: Bản nháp cả bài, soát lệch nhạc, hướng dẫn

**Files:**
- Modify: `HUONG-DAN.md`, `scripts/render-song.mjs` (chỉ khi cần), `package.json`

**Interfaces:**
- Consumes: mọi task trước.
- Produces: `out/zoomies-sing-it-x2-zoomies-draft.mp4`.

- [ ] **Step 1: Cho lệnh render biết biên đạo của cặp ghép.** `render-song.mjs` đang mặc định `--choreo mix`. Đổi mặc định thành: biên đạo của cặp ghép trong `PAIRINGS` nếu có cặp (song, set) đó, không thì `mix`. Thêm test vào `test/songArgs.test.ts` hoặc `test/songResolve.test.ts` cho hàm chọn này:

```ts
expect(choreoFor("zoomies-sing-it-x2", "zoomies")).toBe("zoom");
expect(choreoFor("zoomies-song", "neon")).toBe("mix");
```

- [ ] **Step 2: Render bản nháp** — `npm run render:song -- zoomies-sing-it-x2 zoomies --draft` (chạy nền; vài phút). Kết quả: `out/zoomies-sing-it-x2-zoomies-draft.mp4`, dài 206–208 s.
- [ ] **Step 3: Soát lệch nhạc bằng số.** Với 6 mốc (câu A lượt 1, câu P lượt 1, điệp khúc đầu lượt 2, câu A lượt 2, câu Z lượt 2, "Zoom!"), xuất khung hình tại mốc và tại mốc ± 4 khung (`ffmpeg -ss <giây> -frames:v 1`); đọc ảnh: sự kiện (huy hiệu bật, động tác bắt đầu, cả nhóm lao ra) phải nằm trong khoảng ± 4 khung (0,13 s ≈ 1/4 phách) quanh mốc trong bản đồ.
- [ ] **Step 4: Xem lướt cả bài.** Xuất một ảnh mỗi 2 giây thành bảng (`ffmpeg -vf "fps=0.5,scale=320:-1,tile=10x11"`), đọc bảng: không khung nào trống nhân vật quá 2 giây trừ lúc chuyển cảnh và đoạn chào cuối; nền đổi đúng 9 lần; lượt 2 tối hơn lượt 1.
- [ ] **Step 5: Cập nhật `HUONG-DAN.md`**: mục mới "Video Zoomies Sing It (bản dài)" gồm lệnh `npm run loop`, bảng cấu trúc bài theo giây, biên đạo `zoom` và các kiểu cảnh mới trong bảng "Kiểu hoạt cảnh", các trường mới của bản đồ (`places`, `cues`, `card`, `tailSec`), và cách khai `move` cho một bộ chữ.
- [ ] **Step 6: `npm test`, `npm run lint`** qua.
- [ ] **Step 7: Commit** — `scripts: render:song uses the pairing's choreography; docs for the looped Zoomies Sing It video`.
- [ ] **Step 8: Dừng lại cho người dùng xem bản nháp.** Bản 1080p (`npm run render:song -- zoomies-sing-it-x2 zoomies`) chỉ render sau khi người dùng duyệt bản nháp.
