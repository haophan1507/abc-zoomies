// Render a song video: node scripts/render-song.mjs <songId> <setId|a,b,c|all|auto> [--choreo <id>] [--draft] [--allow-missing] [--new-only] [--allow-similar]
//   several letter sets render one after another; --new-only skips the ones whose video already exists
//   full:  out/<songId>-<setId>.mp4        (refused while the song map misses a letter A–Z)
//   draft: out/<songId>-<setId>-draft.mp4  at half scale, crf 28
//   every video is compared with the recipe ledger (recipes.json) first: a draft is only warned, a full render too close to a
//   recent video is refused unless --allow-similar; a finished full render is recorded in the ledger
// Any song goes with any letter set: the map, set and choreography are passed to the `Song` composition as props.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { readLedger, writeLedger } from "./lib/recipes.mjs";
import { choreoFor, expandSets, parseArgs, root, setIds, setInfos } from "./lib/song-args.mjs";
import { CHOREOS } from "../src/engine/song/choreo.ts";
import { record, suggest } from "../src/recipes/ledger.ts";
import { judge, recipeOf } from "../src/recipes/recipe.ts";
import { formatJudgement } from "../src/recipes/report.ts";
import { renderGate } from "../src/songtools/check.ts";
import { pickSet } from "../src/songtools/fit.ts";

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
let a;
try {
  a = parseArgs(process.argv.slice(2), ["--choreo"]);
} catch (e) {
  fail(e.message);
}
const draft = a.flag("--draft");
const [song, setArg] = a.rest;
if (!song || !setArg) fail("usage: node scripts/render-song.mjs <songId> <setId|a,b,c|all|auto> [--choreo <id>] [--draft] [--allow-missing] [--new-only] [--allow-similar]");
let sets;
try {
  if (setArg !== "auto") sets = expandSets(setArg, setIds());
} catch (e) {
  fail(e.message);
}
const mapFile = path.join(root, "src/songs", `${song}.json`);
if (!fs.existsSync(mapFile)) fail(`chưa có bản đồ ${path.relative(root, mapFile)} — chạy: npm run song -- <file.mp3> --id ${song}`);
const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const infos = await setInfos();
if (!sets) {
  sets = [pickSet(map, infos, song)];
  console.log(`bộ chữ tự chọn: ${sets[0]}`);
}
const gate = renderGate(map, draft, a.flag("--allow-missing"));
for (const m of gate.messages) console.log(m);
if (!gate.ok) process.exit(1);

// the recipe ledger: null = unreadable, and only a draft may go on without it
let ledger = null;
try {
  ledger = readLedger();
} catch (e) {
  if (!draft) fail(`LỖI: ${e.message}\nSửa file recipes.json rồi chạy lại (file không bị ghi đè).`);
  console.log(`Cảnh báo: ${e.message} — bỏ qua sổ công thức.`);
}
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

fs.mkdirSync(path.join(root, "out"), { recursive: true });
const extra = draft ? ["--scale=0.5", "--crf=28"] : [];
const done = [];
const failed = [];
const skipped = [];
const refused = [];
for (const set of sets) {
  const out = `out/${song}-${set}${draft ? "-draft" : ""}.mp4`;
  if (a.flag("--new-only") && fs.existsSync(path.join(root, out))) {
    skipped.push(out);
    continue;
  }
  if (sets.length > 1) console.log(`\n── bộ chữ "${set}" (${done.length + failed.length + skipped.length + refused.length + 1}/${sets.length}) ──`);
  const choreo = a.opt("--choreo") ?? choreoFor(song, set);
  let recipe = null;
  if (ledger) {
    const info = infos.find((s) => s.id === set);
    recipe = recipeOf({ song, set, choreo, map, setWords: info.shown, setPlaces: info.places, file: out, date: today() });
    const verdict = judge(recipe, ledger);
    console.log(formatJudgement(recipe, verdict, !draft, suggest(ledger, setIds(), Object.keys(CHOREOS))));
    if (!verdict.ok && !draft && !a.flag("--allow-similar")) {
      refused.push(out);
      continue;
    }
  }
  const propsFile = path.join(root, "out", `.props-${song}-${set}.json`);
  fs.writeFileSync(propsFile, JSON.stringify({ map, set, choreo, showCues: false }));
  const r = spawnSync("npx", ["remotion", "render", "Song", out, `--props=${propsFile}`, ...extra], { cwd: root, stdio: "inherit" });
  fs.rmSync(propsFile, { force: true });
  // one set failing does not stop the others
  (r.status === 0 ? done : failed).push(out);
  // a finished full render goes into the ledger at once, so the next set of this run is compared with it
  if (r.status === 0 && !draft && recipe) {
    ledger = record(ledger, recipe);
    writeLedger(ledger);
    console.log(`đã ghi sổ công thức: ${recipe.id}`);
  }
}
for (const o of done) console.log(`xong: ${o}`);
for (const o of skipped) console.log(`đã có, bỏ qua: ${o}`);
for (const o of refused) console.error(`từ chối (quá giống): ${o}`);
for (const o of failed) console.error(`LỖI khi render: ${o}`);
process.exit(failed.length || refused.length ? 1 : 0);
