// Render one alphabet set: node scripts/render-set.mjs <id> [--draft]
//   full:  out/<id>.mp4
//   draft: out/<id>-draft.mp4 at half scale, crf 28
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const draft = args.includes("--draft");
const id = args.find((a) => !a.startsWith("--"));
if (!id) {
  console.error("usage: node scripts/render-set.mjs <id> [--draft]");
  process.exit(1);
}
const out = draft ? `out/${id}-draft.mp4` : `out/${id}.mp4`;
const extra = draft ? ["--scale=0.5", "--crf=28"] : [];
const r = spawnSync("npx", ["remotion", "render", `Set-${id}`, out, ...extra], { stdio: "inherit" });
process.exit(r.status ?? 1);
