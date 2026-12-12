// Render a song video: node scripts/render-song.mjs <songId> <setId> [--draft] [--allow-missing]
//   full:  out/<songId>-<setId>.mp4        (refused while the song map misses a letter A–Z)
//   draft: out/<songId>-<setId>-draft.mp4  at half scale, crf 28
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { renderGate } from "../src/songtools/check.ts";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const draft = args.includes("--draft");
const [song, set] = args.filter((a) => !a.startsWith("--"));
if (!song || !set) {
  console.error("usage: node scripts/render-song.mjs <songId> <setId> [--draft] [--allow-missing]");
  process.exit(1);
}
const mapFile = path.join(root, "src/songs", `${song}.json`);
if (!fs.existsSync(mapFile)) {
  console.error(`chưa có bản đồ ${path.relative(root, mapFile)} — chạy: npm run song -- <file.mp3> --id ${song}`);
  process.exit(1);
}
const gate = renderGate(JSON.parse(fs.readFileSync(mapFile, "utf8")), draft, args.includes("--allow-missing"));
for (const m of gate.messages) console.log(m);
if (!gate.ok) process.exit(1);
const out = `out/${song}-${set}${draft ? "-draft" : ""}.mp4`;
const extra = draft ? ["--scale=0.5", "--crf=28"] : [];
const r = spawnSync("npx", ["remotion", "render", `Song-${song}-${set}`, out, ...extra], { cwd: root, stdio: "inherit" });
if (r.status !== 0) console.error(`render lỗi. Cặp (${song}, ${set}) đã khai báo trong src/songs/registry.ts chưa?`);
process.exit(r.status ?? 1);
