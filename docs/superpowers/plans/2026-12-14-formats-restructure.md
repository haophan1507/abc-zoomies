# Multi-Format Project Restructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `dancing-abc` into three clear layers (shared kit, video formats, composition list) with the song video as the first format, and remove everything that is not on that path.

**Architecture:** `src/kit/` holds what every format shares and knows no format. `src/formats/<id>/` holds one format: an `index.ts` (React side) and a `cli.ts` (plain TypeScript for the node scripts), each registered in one line. `Root.tsx` and `scripts/render.mjs` / `scripts/make.mjs` are generated from the registries and have no per-format branch. The song engine is moved, not rewritten.

**Tech Stack:** Remotion 4 (React, zod), vitest, Node 24 running `.ts` imports directly from the scripts.

**Spec:** `docs/superpowers/specs/2026-12-14-formats-restructure-design.md`

## Global Constraints

- Paths are relative to `dancing-abc/` unless they start with `docs/`. Run commands from `dancing-abc/`.
- Work on `main`. Commit as `git -c user.name=abc-channel -c user.email=abc-channel@users.noreply.github.com commit …`; do not change git config; do not push.
- Move files with `git mv` so history follows them. Do not rewrite a moved file beyond its imports unless the task says so.
- No new format, set, scene style or visual change. No change to the song-map JSON format or to the import pipeline's behaviour.
- Boundary rules: nothing in `src/kit/` or `src/sets/` imports from `src/formats/`; nothing in `src/formats/<a>/` imports from `src/formats/<b>/`.
- Files the node scripts load (`formats/cli.ts`, `formats/<id>/cli.ts` and everything they import) are plain `.ts`: no JSX, no JSON imports, relative imports written with the `.ts` extension, `import type` for types.
- User-facing text is Vietnamese; code comments are English.
- Never delete under `public/letters/actions/`, `public/sets/`, `public/songs/`, `public/fonts/`, `../sets-src/`, or any `*.json` song map.
- After every task: `npm test` and `npm run lint` pass.
- No before/after image comparison is required (the user's decision); do not build one.

## Review Focus

1. A song map with a broken field: the Studio still opens, that composition shows the red banner naming the field, the other compositions are unaffected.
2. `npm run render -- song <name>` where `<name>` is a path to a JSON file outside the project, and where it is an id with no file: both give a clear Vietnamese message, the first renders.
3. An unknown format id, set id or choreography on the command line: refused before bundling, listing what exists.
4. `--set all` with one set failing: the others still render, exit code 1, summary lists each outcome (today's behaviour).
5. A draft of a map that misses letters renders with a warning; the 1080p render is refused unless `--allow-missing` (today's behaviour).

---

### Task 1: Remove the recipe ledger

**Files:**
- Delete: `src/recipes/`, `test/recipes.test.ts`, `test/recipesLedger.test.ts`, `scripts/recipes.mjs`, `scripts/lib/recipes.mjs`, `recipes.json`
- Restore from commit `42597cf`: `scripts/render-song.mjs`, `scripts/make-song.mjs`
- Modify: `scripts/lib/song-args.mjs`, `test/songArgs.test.ts`, `package.json`, `HUONG-DAN.md`, `docs/superpowers/specs/2026-12-14-recipe-ledger-design.md`, `docs/superpowers/plans/2026-12-14-recipe-ledger.md`
- Keep: `src/sets/zoomies/places.ts` and its use in `sceneryColors.ts` and `test/scenery.test.ts`

**Interfaces:**
- Produces: `setInfos()` returns `{ id, words: string[] | null, places: string[] }` (the `shown` field is gone).

- [ ] **Step 1:** In `test/songArgs.test.ts`, change the `setInfos` test: drop every `shown` assertion; keep `zoomies.places` length 5, `neon.places` `[]`, `neon.words` null. Add `expect(neon).not.toHaveProperty("shown")`.
- [ ] **Step 2:** Run `npx vitest run test/songArgs.test.ts` — expected: FAIL on `shown`.
- [ ] **Step 3:** Remove `shown` and the `basicWords` import from `setInfos`. Delete and restore the files listed. Remove the `recipes` script from `package.json`, the "Sổ công thức" section and the `--final` remark about it from `HUONG-DAN.md`. Add under the title of both recipe-ledger docs: `*Đã gỡ ngày 14/12/2026: người dùng tự lo việc tránh trùng lặp.*`
- [ ] **Step 4:** Run `grep -rn "recipe\|allow-similar" src scripts test package.json HUONG-DAN.md` — expected: no output. Run `npm test` and `npm run lint` — expected: pass.
- [ ] **Step 5:** Commit `remove the recipe ledger; the list of places a set draws stays`.

---

### Task 2: Remove the trial videos and the hand-cue engine

**Files:**
- Delete: `src/DancingABC.tsx`, `src/song.ts`, `src/dance.ts`, `src/layout.ts`, `src/scenes/`, `src/components/`, `src/circle/`, `src/googly/`, `src/sprout/SproutABC.tsx`, `src/engine/AlphabetVideo.tsx`, `src/engine/timeline.ts`, `src/engine/scenes/CueOverlay.tsx`, `scripts/render-set.mjs`, `scripts/detect-bpm.mjs` only if nothing but deleted code and docs use it, `test/timeline.test.ts`
- Move: `src/sprout/data.ts` → `src/sets/sprout/data.ts`
- Modify: `src/Root.tsx`, `src/engine/types.ts`, `src/engine/stageColor.ts`, every `src/sets/*/set.ts`, `test/stageColor.test.ts`, any test that imports a deleted file, `package.json`
- Keep for now: `src/theme.ts` (Task 3 moves it)

**Interfaces:**
- Produces: `SetDef` without `cues`, `groups`, `music`. `stageColor.ts` without `colorKeys` (the `Cues` version); `shotColorKeys`, `colorAt`, `ColorKey` stay. `Root.tsx` registers only `Song` and `Song-<song>-<set>` compositions (renamed in Task 4).

- [ ] **Step 1:** Add to `test/newSets.test.ts` (or the test that already walks `SETS`): no set has a `cues`, `groups` or `music` key. Run it — expected: FAIL.
- [ ] **Step 2:** Delete the files; move `data.ts` and keep in it only what `sets/sprout/set.ts` and tests use; drop the three fields from `SetDef` and from each set; trim `Root.tsx`, `stageColor.ts`, tests and `package.json` scripts (`render`, `render:draft`, `render:circle*`, `render:sprout*`, `render:zoomies*`, `render:set*`, and `bpm` if its script went).
- [ ] **Step 3:** Delete `public/zoomies-song.mp3` only if `grep -rn "zoomies-song.mp3" src scripts` finds it nowhere outside `public/songs/` references; otherwise leave it.
- [ ] **Step 4:** Run `npm test`, `npm run lint`, `npx remotion compositions src/index.ts` — expected: pass; the list holds `Song` and the three `Song-…` ids and nothing else.
- [ ] **Step 5:** Commit `remove the four trial videos and the hand-cue engine`.

---

### Task 3: The shared kit

**Files:**
- Move: `src/engine/characters/`, `fx/`, `solid/` → `src/kit/…`; `src/engine/{motion,poses,moves,stage,word,SetContext,types}.ts` → `src/kit/`; `src/theme.ts` → `src/kit/theme.ts`
- Move to `src/kit/acts/`: `LetterScene.tsx`, `LetterText.tsx`, `Chorus.tsx`, `Finale.tsx`, `Intro.tsx`, `Card.tsx`, `TitleBanner.tsx`, `ActProps.tsx`, `ActText.tsx`, `actPlan.ts`, `danceOrder.ts`, and `SongProblems.tsx` renamed `Problems.tsx` (component `Problems`)
- Create: `src/kit/places.ts`, `src/kit/stageColor.ts`, `test/boundaries.test.ts`
- Modify: imports everywhere (src, test, scripts, `src/tools/`), `scripts/measure-font.mjs` (it writes into `characters/fonts/`)

**Interfaces:**
- Produces:
```ts
// kit/places.ts
export type TimeOfDay = "day" | "night";
export type PlaceMark = { at: number; place: string; time?: TimeOfDay };
export type PlaceNow = { place: string; time: TimeOfDay; prev: { place: string; time: TimeOfDay } | null; mix: number };
/** beatOf turns a mark's second into a beat; null without marks or before the first */
export const placeAtBeat: (marks: PlaceMark[] | undefined, beat: number, beatOf: (sec: number) => number) => PlaceNow | null;
// kit/stageColor.ts
export type ColorKey;  export const colorAt: (keys: ColorKey[], beat: number) => string;
```
- Stays in `src/engine/` until Task 4: `song/`, `SongVideo.tsx`, the scenes that use `Shot`, `stageColor.ts` (now only `shotColorKeys`, importing `ColorKey` from the kit), `song/places.ts` (now `placeAt(map, beat)` calling `placeAtBeat`), `song/types.ts` (re-exporting `TimeOfDay`, `PlaceMark` from the kit).

- [ ] **Step 1:** Write `test/boundaries.test.ts`: walk every `.ts`/`.tsx` under `src/`, read its `import … from "…"` specifiers, resolve the relative ones, and assert (a) no file under `src/kit/` or `src/sets/` resolves into `src/formats/` or `src/engine/`, (b) no file under `src/formats/<a>/` resolves into `src/formats/<b>/`. Add one self-check: the walker finds more than 50 files and at least one import in `src/kit/`.
- [ ] **Step 2:** Run it — expected: FAIL (no `src/kit/` yet).
- [ ] **Step 3:** Do the moves and import updates. Split `stageColor.ts` and `places.ts` as in Interfaces. If a file meant for `kit/acts/` turns out to import a song type, split it: the part without song types goes to the kit, the rest stays.
- [ ] **Step 4:** Run `npm test`, `npm run lint`, `npx remotion compositions src/index.ts` — expected: pass, same four ids.
- [ ] **Step 5:** Commit `kit: what every video format shares, apart from the song engine`.

---

### Task 4: The format contract and the song format

**Files:**
- Create: `src/formats/types.ts`, `src/formats/registry.ts`, `src/formats/song/index.ts`, `src/formats/song/songs/pairings.ts`, `src/kit/Show.tsx`, `test/formats.test.ts`
- Move: `src/engine/song/*` → `src/formats/song/`; `src/engine/SongVideo.tsx` → `src/formats/song/SongVideo.tsx`; remaining `src/engine/scenes/*` → `src/formats/song/scenes/`; `src/engine/stageColor.ts` → `src/formats/song/stageColor.ts`; `src/songtools/*` → `src/formats/song/import/`; `src/songs/*` → `src/formats/song/songs/`
- Modify: `src/Root.tsx`, tests' imports, `scripts/*.mjs` imports and paths (`src/songs/` → `src/formats/song/songs/`), `.gitignore` (the `*.new.json` line)
- Delete: `src/engine/` (empty by now)

**Interfaces:**
- Produces:
```ts
// formats/types.ts
export type LibraryItem = { id: string; script: unknown; set: string; options?: Record<string, unknown> };
export type Format<Script = unknown, Options = Record<string, unknown>> = {
  id: string; title: string;
  schema: z.ZodType<Script>;
  options: z.ZodType<Options>;  defaultOptions: Options;
  problems: (script: Script) => string[];
  warnings?: (script: Script, set: SetDef) => string[];
  durationFrames: (script: Script, fps: number) => number;
  Video: React.FC<{ script: Script; set: SetDef; options: Options; debug: boolean }>;
  library: LibraryItem[];
};
// formats/registry.ts
export const FORMATS: Format<any, any>[];          // [song]
export const FPS = 30;
// formats/song/songs/pairings.ts  (plain data, node-safe)
export const PAIRINGS: { song: string; set: string; choreo: string }[];
// kit/Show.tsx
export const Show: React.FC<{ set: SetDef; bpm: number; firstBeatSec: number; audio?: string | null; stageColor: (beat: number) => string; place?: (beat: number) => PlaceNow | null; children: React.ReactNode }>;
export const useBeat: () => { beat: number; sec: number };
```
- Song options: `{ choreo: string }`, default `"mix"`. `debug` is today's `showCues`.
- Composition ids: `song` (props `{ script, set, options, debug }`) and `song-<songId>-<setId>` per pairing. A library item whose script fails the schema becomes a composition showing `Problems`, 4 seconds long.

- [ ] **Step 1:** Write `test/formats.test.ts`: every format id is lower-case letters; ids are unique; `defaultOptions` passes `options`; every library item's set exists in `SETS`; for the song format, each library script that passes `schema` has `problems()` empty and `durationFrames > 0`; a map with `bpm: 5` fails `schema`; `PAIRINGS` in `pairings.ts` equals the library's `{ id, set, options.choreo }` rows.
- [ ] **Step 2:** Run it — expected: FAIL (no `src/formats/`).
- [ ] **Step 3:** Move the files and write the contract, the song `index.ts`, and `Show`. `SongVideo` uses `Show` for the set context, backdrop, fade-out and audio (fade stays 20 frames), and keeps only what is the song's own: shots, strip, cards, banner, goodbye, the cue overlay, the problems banner.
- [ ] **Step 4:** Rewrite `Root.tsx` to map over `FORMATS` with no song-specific code; `warnings` are printed with `console.warn` from `calculateMetadata`.
- [ ] **Step 5:** Replace the regex reader `pairingRows()` in `scripts/lib/song-args.mjs` by an import of `pairings.ts`; update its test.
- [ ] **Step 6:** Run `npm test`, `npm run lint`, `npx remotion compositions src/index.ts` — expected: pass; ids are `song`, `song-zoomies-theme-sticker`, `song-zoomies-song-zoomies`, `song-zoomies-sing-it-x2-zoomies`. `ls src/engine` — expected: no such directory.
- [ ] **Step 7:** Commit `formats: a contract for video formats, with the song video as the first one`.

---

### Task 5: One render command for every format

**Files:**
- Create: `src/formats/cli.ts`, `src/formats/cliTypes.ts`, `src/formats/song/cli.ts`, `scripts/render.mjs`, `scripts/make.mjs`, `test/formatCli.test.ts`
- Move: `scripts/song.mjs`, `loop-song.mjs`, `song-stills.mjs` → `scripts/song/{import,loop,stills}.mjs`; `scripts/cut-*.mjs`, `measure-font.mjs`, `sheets.mjs`, `stills.mjs` → `scripts/art/`; `scripts/lib/song-args.mjs` → `scripts/lib/args.mjs`
- Delete: `scripts/render-song.mjs`, `scripts/make-song.mjs`
- Modify: `package.json`, `test/songArgs.test.ts`

**Interfaces:**
- Produces:
```ts
// formats/cliTypes.ts
export type SetInfo = { id: string; words: string[] | null; places: string[] };
export type FormatCli<Script = unknown> = {
  id: string;
  scriptsDir: string;                                   // relative to the project root
  flags: { name: string; valued: boolean; help: string }[];
  defaultOptions: (scriptId: string, set: string, flags: Flags) => Record<string, unknown>;
  gate: (a: { script: Script; set: SetInfo; draft: boolean; flags: Flags }) => { ok: boolean; messages: string[] };
  pickSet: (script: Script, sets: SetInfo[], scriptId: string) => string;
  prepare?: { usage: string; flags: { name: string; valued: boolean; help: string }[]; run: (args: string[], root: string) => Promise<{ scriptId: string }> };
};
export type Flags = { opt: (name: string) => string | undefined; flag: (name: string) => boolean };
// formats/cli.ts
export const FORMAT_CLIS: FormatCli<any>[];           // [songCli]
```
- Commands (exact):
  - `npm run render -- <format> <script> [--set <id|a,b|all|auto>] [--draft] [--new-only] [format flags]` → `out/<format>-<scriptId>-<set>[-draft].mp4`. `<script>` is an id inside `scriptsDir` or a path to a `.json` file (then `scriptId` is the file's base name). `--set` defaults to `auto`.
  - `npm run make -- <format> <prepare args…> [--set …] [--final] [--new-only] [format flags]` → `prepare.run`, then render; a draft unless `--final`. A format without `prepare` answers `dạng "<id>" không có bước chuẩn bị: dùng npm run render`.
  - `npm run song`, `npm run loop`, `npm run song:stills`, `npm run measure`, `npm run sheets`, `npm run stills` point at the moved scripts.
- Song CLI: flags `--choreo <id>` and `--allow-missing`; prepare flags `--lyrics`, `--id`, `--force`; `gate` = today's `renderGate` plus the sprite-word warning; `pickSet` = today's `pickSet`; `defaultOptions` = `--choreo`, else the pairing's choreography, else `mix`.

- [ ] **Step 1:** Write `test/formatCli.test.ts`: `FORMAT_CLIS` ids equal `FORMATS` ids; song `defaultOptions("zoomies-sing-it-x2", "zoomies", none)` → `{ choreo: "zoom" }`, with `--choreo classic` → `classic`, unknown song → `mix`; song `gate` on a map missing a letter: draft → ok with a `Cảnh báo`, final → not ok, final with `--allow-missing` → ok; `scriptsDir` exists and holds `zoomies-theme.json`. In `test/songArgs.test.ts` add: `resolveScript(cli, "zoomies-theme", root)` returns its id and parsed JSON; a path to a temp `.json` returns the base name; a missing id throws a message naming the folder.
- [ ] **Step 2:** Run both — expected: FAIL (modules missing).
- [ ] **Step 3:** Write the CLI contract, the song CLI, `resolveScript` in `scripts/lib/args.mjs`, `render.mjs` and `make.mjs`. Both scripts look the format up in `FORMAT_CLIS` and contain no `"song"` literal. Unknown format, set or flag value fails before bundling with the list of what exists. Keep the per-set loop, `--new-only`, the summary lines and the exit code of today's `render-song.mjs`.
- [ ] **Step 4:** Update `package.json` scripts and the usage text of the moved scripts.
- [ ] **Step 5:** Run `npm test`, `npm run lint`. Run `grep -n '"song"' scripts/render.mjs scripts/make.mjs` — expected: no output. Run `npm run render -- nope x` and `npm run render -- song nope` — expected: each exits 1 with a one-line Vietnamese message.
- [ ] **Step 6:** Run `npm run song:stills -- zoomies-sing-it-x2 zoomies zoom <scratch dir> 20 100 200` and look at `sheet.jpg` — expected: three frames with backdrop, characters and text.
- [ ] **Step 7:** Start `npm run render -- song zoomies-theme --set sticker --draft` in the background; when it ends check `ffprobe out/song-zoomies-theme-sticker-draft.mp4` — expected: one video stream 960×540 and one audio stream.
- [ ] **Step 8:** Commit `scripts: one render and one make command for every format`.

---

### Task 6: The guide

**Files:**
- Rewrite: `HUONG-DAN.md`
- Modify: `README.md` if it describes the old layout

- [ ] **Step 1:** Rewrite `HUONG-DAN.md` in Vietnamese with these sections, in order: what the project is (three layers, the folder tree of spec section 4); commands (the table of spec section 6); the song format (everything of today's guide that still applies: import, song map fields, scene styles and choreographies, the long "Zoomies Sing It" recipe with the new command names and paths, `places`, `cues`, `card`, `tailSec`, moves); letter sets (how to add one, `places.ts`, cutting pose images); **"Thêm một dạng video"** (the folder, `index.ts` and `cli.ts`, the two registry lines, what `kit/` offers: `Show`, `useBeat`, the acts, characters, fx); render settings for this machine; what was removed on 14/12/2026 and the commit to recover it from (`git log -1 --format=%h 41958c9` is the last commit before this plan's changes).
- [ ] **Step 2:** Run `grep -n "render:song\|render:set\|Song-\|src/engine\|src/songs\|songtools\|SproutABC\|LetterCircle\|DancingABC\|ZoomiesABC" HUONG-DAN.md README.md` — expected: matches only inside the "what was removed" section.
- [ ] **Step 3:** Check every `npm run …` in the guide exists in `package.json`, and every path it names exists.
- [ ] **Step 4:** Commit `docs: the guide for the multi-format project`.
