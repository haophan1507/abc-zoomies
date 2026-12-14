# Recipe Ledger Implementation Plan

*Đã gỡ ngày 14/12/2026: người dùng tự lo việc tránh trùng lặp.*

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record what every exported 1080p video is made of, and refuse a new one that is too close to the last five.

**Architecture:** Pure TypeScript in `dancing-abc/src/recipes/` (recipe of a render, comparison, rule, suggestions, text report), tested with vitest. A thin `.mjs` helper reads and writes `dancing-abc/recipes.json`. `scripts/render-song.mjs` calls them before and after each render; `scripts/make-song.mjs` only forwards one flag.

**Tech Stack:** Node 24 (runs `.ts` imports directly, as `render-song.mjs` already does with `../src/songtools/check.ts`), vitest, no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-14-recipe-ledger-design.md`

## Global Constraints

- All paths below are relative to `dancing-abc/`. Run commands from there.
- Work on `main`, no branch or worktree. Commit as `git -c user.name=abc-channel -c user.email=abc-channel@users.noreply.github.com commit …` (the machine has no git identity; do not change git config).
- Text printed to the user is Vietnamese; code comments are English, in the style of the neighbouring files.
- Files under `src/recipes/` import each other and other `src` files with the `.ts` extension and use `import type` for types (see `src/songtools/fit.ts`), so the scripts can load them.
- Rule values, in one exported constant: compare with the **5** most recent videos; differ in at least **3** of 5 layers; one of them must be layer 1 (format) or 2 (content); content differs when **9 or more** of the 26 words differ.
- The only format today is `"song-az"`.
- A draft render is never blocked and never recorded. A 1080p render is refused unless `--allow-similar`.
- Do not change `Set-<id>` compositions, the engine, or any set's look.

## Review Focus

1. `recipes.json` hand-edited into invalid JSON or a wrong shape: a draft still renders (one warning line); a 1080p render stops with a message naming the file, and the file is left untouched.
2. Same word written differently ("Apple", "apple!", " apple "): counts as the same word.
3. A song that does not sing every letter, or a letter line without `word`: that letter's word is the set's own word, so 26 words always exist.
4. Rendering the same song and set again: not compared with its own line; its line is replaced and moves to the end.
5. A render that fails: nothing is recorded. With several sets in one run, each set is judged against the ledger including the sets recorded earlier in that run.

---

### Task 1: Recipe, comparison and rule

**Files:**
- Create: `src/recipes/recipe.ts`
- Test: `test/recipes.test.ts`

**Interfaces:**
- Consumes: `SongMap` from `src/engine/song/types.ts`.
- Produces:
```ts
export const RULE = { recent: 5, minLayers: 3, minWords: 9 } as const;
export type Layer = "format" | "content" | "world" | "cast" | "choreo";
export const LAYERS: Layer[];            // in that order
export type Recipe = { id: string; date: string; file: string; song: string; format: string; words: string[]; backdrop: string; places: string[]; set: string; choreo: string };
/** 26 words A→Z, lower case, letters and digits only: the first `letter` line of each letter that has a word, else setWords[i] */
export const wordsOf: (map: SongMap, setWords: string[]) => string[];
/** id = `${song}/${set}`; backdrop = set; places = the map's place names the set can draw, each once, in order of first use */
export const recipeOf: (a: { song: string; set: string; choreo: string; map: SongMap; setWords: string[]; setPlaces: string[]; file: string; date: string }) => Recipe;
export type Cmp = { differs: Record<Layer, boolean>; wordsDiff: number; count: number; ok: boolean };
export const compare: (next: Recipe, old: Recipe) => Cmp;
export type Judgement = { rows: { old: Recipe; cmp: Cmp }[]; ok: boolean; sameSong: Recipe[] };
/** against the last RULE.recent entries of `ledger` (oldest first) whose id is not next.id */
export const judge: (next: Recipe, ledger: Recipe[]) => Judgement;
```

- [ ] **Step 1: Write the failing tests** in `test/recipes.test.ts`. Build a helper `rec(over: Partial<Recipe>): Recipe` whose defaults are format `"song-az"`, words `a0…a25`, backdrop/set `"neon"`, places `[]`, choreo `"mix"`, song `"s1"`. Tests:
  - `wordsOf`: map with letter lines `A: "Apple!"`, `A: "ant"` (later), `B` without word; `setWords[1] = "Ball"` → result[0] `"apple"`, result[1] `"ball"`, length 26.
  - `recipeOf`: map `places` `park, jungle, park, moon` with `setPlaces ["park","jungle"]` → `places` `["park","jungle"]`; with `setPlaces []` → `[]`; `id` is `"s1/neon"`.
  - `compare`: 8 words changed → `differs.content` false, `wordsDiff` 8; 9 changed → true.
  - `compare`: only set, backdrop and choreo differ → `count` 3, `ok` **false** (no layer 1 or 2).
  - `compare`: content, cast, world differ → `ok` true. Content and cast only → `count` 2, `ok` false.
  - `compare`: same backdrop, places `["park"]` vs `["park","road"]` → `differs.world` true.
  - `judge`: ledger of 7 where only the oldest is identical to `next` → `ok` true, `rows.length` 5.
  - `judge`: ledger contains an entry with `next.id` identical in every layer → that entry is not in `rows`, `ok` true.
  - `judge`: empty ledger → `ok` true, `rows` empty.
  - `judge`: `sameSong` lists the entries among those 5 with the same `song`.

- [ ] **Step 2: Run** `npx vitest run test/recipes.test.ts` — expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/recipes/recipe.ts`** with the signatures above. `ok` of `compare` = `count >= RULE.minLayers && (differs.format || differs.content)`. `judge.ok` = every row ok.

- [ ] **Step 4: Run** `npx vitest run test/recipes.test.ts` — expected: PASS. Run `npm run lint` — expected: no errors.

- [ ] **Step 5: Commit** `recipes: what a video is made of, and the rule that compares two of them`.

---

### Task 2: Ledger file, suggestions and report text

**Files:**
- Create: `src/recipes/ledger.ts`, `src/recipes/report.ts`, `scripts/lib/recipes.mjs`
- Test: `test/recipesLedger.test.ts`

**Interfaces:**
- Consumes: `Recipe`, `Judgement`, `LAYERS`, `RULE` from Task 1.
- Produces:
```ts
// src/recipes/ledger.ts
/** throws Error("recipes.json: <what is wrong>") on a wrong shape; accepts { videos: Recipe[] } */
export const parseLedger: (json: unknown) => Recipe[];
/** the entry with the same id is dropped, the new one goes last */
export const record: (ledger: Recipe[], r: Recipe) => Recipe[];
/** never used first (in the order given), then least recently used; ids used in the last RULE.recent entries are left out */
export const suggest: (ledger: Recipe[], setIds: string[], choreoIds: string[]) => { sets: string[]; choreos: string[] };
// src/recipes/report.ts
export const formatJudgement: (next: Recipe, j: Judgement, final: boolean, hint: { sets: string[]; choreos: string[] }) => string;
export const formatLedger: (ledger: Recipe[], hint: { sets: string[]; choreos: string[] }) => string;
```
```js
// scripts/lib/recipes.mjs
export const ledgerFile;                 // <root>/recipes.json
export const readLedger = () => Recipe[] // missing file → []; unreadable → throws the parseLedger error
export const writeLedger = (ledger) => void   // { "videos": [...] }, 2-space JSON, trailing newline
```

- [ ] **Step 1: Write the failing tests** in `test/recipesLedger.test.ts`:
  - `parseLedger({ videos: [] })` → `[]`; `parseLedger([])`, `parseLedger({ videos: [{ id: 1 }] })` → throw matching `/recipes\.json/`.
  - `record`: recording id `"s1/neon"` twice keeps one entry, last in the list, with the second one's `date`.
  - `suggest`: ledger uses `neon` then `chalk` (both within the last 5); `setIds ["chalk","neon","pixel"]` → `sets` `["pixel"]`. A ledger of 6 where `neon` is only in the oldest → `sets` ends with `"neon"`.
  - `formatJudgement`, refused final: the text contains the old video's id, `=` and `≠` marks, the line `Từ chối: quá giống "<id>". Thêm --allow-similar nếu vẫn muốn xuất.`, and a `Gợi ý:` line naming the hinted sets.
  - `formatJudgement`, same case with `final` false: contains `Cảnh báo` and not `Từ chối`.
  - `formatJudgement`, ok with `sameSong` non-empty: contains `bài "<song>" đã dùng trong 5 video gần nhất`.
  - `formatJudgement`, empty rows: one line, `Sổ công thức chưa có video nào để so.`
  - `formatLedger([])` → contains `Sổ công thức đang trống`.

- [ ] **Step 2: Run** `npx vitest run test/recipesLedger.test.ts` — expected: FAIL, module not found.

- [ ] **Step 3: Implement the three files.** Table layout as in spec section 5: one row per compared video, columns dạng, nội dung (with `(n/26)` words that differ), thế giới, nhân vật, biên đạo, then the count and, when failing, the reason (`thiếu lớp 1 hoặc 2` or `chỉ khác N lớp`). Exact column widths are yours.

- [ ] **Step 4: Run** `npx vitest run test/recipesLedger.test.ts` and `npm run lint` — expected: PASS, no errors.

- [ ] **Step 5: Commit** `recipes: the ledger file, what to try next, and the comparison report`.

---

### Task 3: Wire into the render commands

**Files:**
- Create: `src/sets/zoomies/places.ts`, `scripts/recipes.mjs`, `recipes.json` (`{ "videos": [] }`)
- Modify: `scripts/render-song.mjs`, `scripts/make-song.mjs`, `scripts/lib/song-args.mjs`, `package.json`, `src/sets/zoomies/Scenery.tsx` (or wherever `PlaceName` is declared), `HUONG-DAN.md`
- Test: `test/songArgs.test.ts`, `test/scenery.test.ts`

**Interfaces:**
- Consumes: everything Tasks 1 and 2 produce; `CHOREOS` from `src/engine/song/choreo.ts`; `basicWords` from `src/sets/basicWords.ts`.
- Produces: `setInfos()` in `scripts/lib/song-args.mjs` returns `{ id, words: string[] | null, shown: string[], places: string[] }` — `shown` = the 26 words the set shows by itself (`WORDS` of its `words.ts`, else the `word` of each `basicWords` entry); `places` = `PLACES` of `src/sets/<id>/places.ts`, else `[]`.

- [ ] **Step 1: Write the failing tests.**
  - `test/scenery.test.ts`: `PLACES` from `src/sets/zoomies/places.ts` equals `["park","jungle","road","stars","party"]`, and `PlaceName` is derived from it (the scenery code imports the list; no second copy of the names).
  - `test/songArgs.test.ts`: `(await setInfos())` — the `zoomies` row has 26 `shown` words and 5 `places`; the `neon` row has 26 `shown` words, `places` `[]`, `words` `null`.

- [ ] **Step 2: Run** `npx vitest run test/scenery.test.ts test/songArgs.test.ts` — expected: the new tests FAIL.

- [ ] **Step 3: Add `places.ts`, extend `setInfos`.** If `basicWords.ts` cannot be loaded by Node as it stands (a non-type import), make its imports type-only; do not copy the word list.

- [ ] **Step 4: Run** the same two test files — expected: PASS.

- [ ] **Step 5: Change `scripts/render-song.mjs`.** New flag `--allow-similar`. Read the ledger once before the loop: on a read error, a draft prints `Cảnh báo: <message> — bỏ qua sổ công thức.` and goes on without the ledger; a 1080p run fails with the message before rendering anything. For each set, before rendering: build the recipe (`date` = today `YYYY-MM-DD`, `file` = the `out/…` path), print `formatJudgement`. If the judgement is not ok, the run is 1080p and `--allow-similar` is absent: do not render, list the file at the end as `từ chối (quá giống): <file>` and make the exit code 1. After a 1080p render that exits 0: `record` and `writeLedger` at once (so the next set of the same run is judged against it). Drafts never write. `--new-only` skips happen before the judgement, as today.

- [ ] **Step 6: Change `scripts/make-song.mjs`** to forward `--allow-similar` and list it in `USAGE` and the header comment. Add `scripts/recipes.mjs` (prints `formatLedger`; on a read error prints the message and exits 1) and `"recipes": "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/recipes.mjs"` in `package.json`.

- [ ] **Step 7: Verify by hand** (no 1080p render needed):
  - `npm run recipes` → `Sổ công thức đang trống`.
  - Put one entry into `recipes.json` by hand: copy what `recipeOf` gives for `zoomies-sing-it-x2` + `zoomies` + `zoom`. Then `npm run render:song -- zoomies-sing-it-x2 neon` → prints the table and `Từ chối`, exits 1 within seconds, no render starts.
  - Break `recipes.json` (delete a brace): the same command exits 1 naming the file; `git diff recipes.json` shows only your own edit.
  - Restore `recipes.json` to `{ "videos": [] }`.
  - `npm test` and `npm run lint` — expected: all pass.

- [ ] **Step 8: Document in `HUONG-DAN.md`**, a short section "Sổ công thức" after the `make` section: the 5 layers, the rule, `--allow-similar`, `npm run recipes`, removing a video that was rendered but not posted (delete its entry in `recipes.json`), and adding the four older videos by hand with their own `format` names.

- [ ] **Step 9: Commit** `scripts: render:song checks a new video against the recipe ledger and records each 1080p export`.
