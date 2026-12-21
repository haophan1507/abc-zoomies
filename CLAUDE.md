# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Alphabet videos for small children, made with Remotion, plus a local web app ("Xưởng video ABC") that lets a non-coder make them. One video = a **format** (kind of video: `song`, `quiz`) + a **script** (JSON) + a **letter set** (26 characters and their backdrop).

The code is in `dancing-abc/`; run every command below from there. `sets-src/` holds sources (lyrics, transcripts, word lists, image prompts).

Two guides, both in Vietnamese:
- `dancing-abc/HUONG-DAN.md`: for developers. Read its section before adding a format, scene style, letter set, word picture or UI component; each has a step-by-step recipe there. (Its intro still says `song` is the only format.)
- `HUONG-DAN-SU-DUNG.md`: for the app's users. It quotes the page's labels and messages word for word, so changing UI text means updating it too.

## Commands

Node 24+ (the scripts and server run `.ts` files directly).

```bash
npm run lint              # word list + eslint (src, app) + tsc
npm run app               # the web app at http://127.0.0.1:4173 (builds the page when stale)
npm run app:dev           # the page through Vite, beside a running `npm run app`
npm run app:build         # build the page only, to see build errors
npm run dev               # Remotion Studio

npm run render -- <format> <script> [--set <id|a,b|all|auto>] [--draft]   # out/<format>-<script>-<set>[-draft].mp4
npm run make -- song <file.mp3> --lyrics <lyrics.txt>                     # import a song, then render a draft
npm run make -- quiz <file.mp3> --questions <questions.txt>
npm run song:stills -- <songId> <set> <choreo|options JSON> <dir> <seconds…>   # stills; quicker than a render for checking a scene
npm run short -- ../sets-src/shorts/<name>.json   # vertical YouTube Short cut from a finished video (ffmpeg only): out/shorts/<name>.mp4
```

There is no test suite. Offline checks of the parsers, to run when touching them (the first two take `-- -v` for details):

```bash
npm run song:check                      # song import, against the hand-checked maps
npm run song:check -- sing-the-letters  # one song
npm run quiz:check                      # quiz import
npm run rich-text:check                 # src/ui/rich-text-parse.ts
npm run ledger:check                    # the shared book: Code.gs on a Sheet in memory
```

Renders never commit or push anything. Each successful render adds a line to this machine's log, `app/data/renders.jsonl` (`scripts/lib/renderlog.mjs`); `da-render.jsonl` is the old shared log, still read but never written. The repository is public.

The shared book of videos ("Sổ video") is a Google Sheet that every machine writes through an Apps Script web app: `scripts/ledger/Code.gs` (pasted by the user; raise `VERSION` there and `CODE_VERSION` in `scripts/lib/ledger.mjs` together when the page must ask for it to be pasted again), `scripts/lib/ledger.mjs` (the call) and `app/server/ledger.ts` (what is said, once a minute). The web app's address and the Sheet's link are secrets of `app/data/ledger.json`: never put them in git, a log or an answer. To try it without Google: `node scripts/ledger/fake.mjs 4195`, then connect a trial instance to `http://127.0.0.1:4195/exec`.

To run a second app instance beside the user's own (the lock allows one per data folder): `ABC_PORT=4181 ABC_DATA=/tmp/trial/data ABC_DIST=/tmp/trial/dist npm run app`. `out/` is still shared.

## Architecture

### Video side (`src/`)

Layers, with strict import rules:
- `kit/` (characters, moves, acts, scenery, `Show` with its beat clock) and `sets/` never import from `formats/`.
- A format never imports another format.
- Nothing reachable from `src/Root.tsx` may import `src/ui/`, Tailwind or `src/formats/review.ts`; this keeps the app's UI out of render bundles.
- `src/ui/` imports nothing from `app/` or `src/formats/`.

Each format has two halves, registered separately:
- `formats/<id>/index.tsx`, a `Format` (`formats/types.ts`), in `formats/registry.ts`: schema, options, duration and the React `Video`. `Root.tsx` generates all compositions from this registry.
- `formats/<id>/cli.ts`, a `FormatCli` (`formats/cliTypes.ts`), in `formats/cli.ts`: flags, render gate, set choice, prepare step, and all the wording the app shows. Node loads it directly, so it must stay plain TypeScript: no JSX, no JSON imports, relative imports with the `.ts` extension.
- Optionally a review screen, in `formats/review.ts`.

The render and make commands, the server and the page are format-neutral: they reach a format only through `FormatCli`. Format-specific behaviour or text belongs in that format's folder, not in `app/` or `scripts/render.mjs`.

Song videos follow a song map (`formats/song/songs/<id>.json`), in which every sung line is a scene. Scene styles are registered in `song/scenes/registry.ts` and described in `song/options.ts`; `song/choreo.ts` groups them into presets. Re-importing a song never overwrites an existing map without `--force`, because maps are corrected by hand.

`--speed` and `--twice` create no new script: `FormatCli.derive` and `scripts/lib/derive.mjs` make a variant of the map and its audio at render time, in `public/variants/`.

### App (`app/`)

- `app/server/`: a plain Node HTTP server on 127.0.0.1. Feature modules register their routes on import through `route()` in `http.ts`, and `index.ts` lists them. Errors for the user are `UserError(what, next)`, in Vietnamese.
- `jobs.ts` is a persistent queue that runs one job at a time per lane (`machine`, `picture`, `net`, `claude`). Jobs are child processes of the same `scripts/*.mjs`, run with `--json`; `scripts/lib/events.mjs` defines that line protocol. Updates reach the page as server-sent events (`bus.ts`).
- `shorts.ts`: Shorts cut from a finished video by `scripts/short.mjs`; the parts the page offers come from `FormatCli.short`, a Short's key on YouTube is `short/<id>` (a compilation's is `ghep/<id>`).
- `app/web/`: React, built with Vite. The page uses components from `@/ui` (`src/ui/index.ts` lists them) and previews videos with the same `FormatVideo` component that renders use.
- `app/data/` is this machine's state (queue, settings, chats, kept originals) and is not in git. Don't delete or edit it.

The app also changes this repository itself:
- `update.ts` and `changes.ts` pull new versions while preserving the user's edited scripts.
- `chats.ts` and `edits.ts` let the in-app Claude edit code, which the user then keeps (commit and push) or drops. `FORBIDDEN` in `scripts/lib/forbidden.mjs` lists the files that Claude may not change; a new file that enforces those limits belongs on the list. It deletes files only through `npm run remove` (`scripts/claude/remove.mjs`), which refuses what "Bỏ hết" could not restore.
- File writes that could collide with either must go through `writing()` in `updating.ts`.

### Generated files

- `public/words/index.json` (the word picture list) is generated and not in git. After adding or removing a picture by hand, run `npm run words`.
- `public/words/1/` is the project's own pictures (set 1; `2/` and `3/` hold a second and third picture of the same words, chosen per video with `--pictures`); `public/words/local/` is this machine's, and wins over them.

## Conventions

- Anything the user sees (page, command output, guides) is in Vietnamese; code comments and commit messages are in English.
- The app must work on both macOS and Windows: spawn processes with argument arrays instead of shell strings, use `retryHeld`/`writeAtomic` from `scripts/lib/files.mjs` for files another program may hold, and keep `Mo-ung-dung.bat` in CRLF and UTF-8 without BOM.
