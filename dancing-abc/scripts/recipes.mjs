// Show the recipe ledger: node scripts/recipes.mjs
//   every exported 1080p video with what it is made of, and the sets and choreographies not used lately
import { readLedger } from "./lib/recipes.mjs";
import { setIds } from "./lib/song-args.mjs";
import { CHOREOS } from "../src/engine/song/choreo.ts";
import { suggest } from "../src/recipes/ledger.ts";
import { formatLedger } from "../src/recipes/report.ts";

let ledger;
try {
  ledger = readLedger();
} catch (e) {
  console.error(`LỖI: ${e.message}`);
  process.exit(1);
}
console.log(formatLedger(ledger, suggest(ledger, setIds(), Object.keys(CHOREOS))));
