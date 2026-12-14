// The recipe ledger on disk: recipes.json at the project root, kept in git.
import fs from "node:fs";
import path from "node:path";
import { parseLedger } from "../../src/recipes/ledger.ts";
import { root } from "./song-args.mjs";

export const ledgerFile = path.join(root, "recipes.json");

/** no file yet = an empty ledger; a file that cannot be read is an error naming it (it is never overwritten here) */
export const readLedger = () => {
  if (!fs.existsSync(ledgerFile)) return [];
  let json;
  try {
    json = JSON.parse(fs.readFileSync(ledgerFile, "utf8"));
  } catch (e) {
    throw new Error(`recipes.json: không đọc được JSON (${e.message})`);
  }
  return parseLedger(json);
};

export const writeLedger = (ledger) => fs.writeFileSync(ledgerFile, `${JSON.stringify({ videos: ledger }, null, 2)}\n`);
