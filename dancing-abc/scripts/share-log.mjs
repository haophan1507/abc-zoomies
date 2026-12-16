// The shared log of renders committed and pushed (scripts/lib/renderlog.mjs shareLog), as a process of its own: the app's
// server runs it after taking entries out, so that a slow network never holds the page up.
//   node scripts/share-log.mjs <what changed, for the commit message>
import { shareLog } from "./lib/renderlog.mjs";

const note = shareLog(process.argv.slice(2).join(" "));
if (note) {
  console.error(note);
  process.exitCode = 1;
}
