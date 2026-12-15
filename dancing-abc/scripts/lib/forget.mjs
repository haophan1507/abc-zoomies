// What the forget scripts of a format (FormatCli.forget) share: the project's files listing a script by hand, edited line by line.
import fs from "node:fs";
import path from "node:path";
import { root } from "./args.mjs";
import { writeAtomic } from "./files.mjs";

/** a script id as the importers make them */
export const isScriptId = (id) => typeof id === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);

/** the id given on the command line, or the end of the process with the reason */
export function idArg() {
  const id = process.argv[2];
  if (!isScriptId(id)) {
    console.error("usage: node <forget script> <script id>");
    process.exit(1);
  }
  return id;
}

/**
 * A file of the project (from the project root) without the lines `drop(line)` says yes to; line endings stay as they are.
 * `drop` may return false for every line (then the file is not written). Returns how many lines went; a missing file = 0.
 */
export function dropLines(file, drop) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) return 0;
  const lines = fs.readFileSync(full, "utf8").split(/(?<=\n)/);
  const kept = lines.filter((l) => !drop(l));
  if (kept.length !== lines.length) writeAtomic(full, kept.join(""));
  return lines.length - kept.length;
}

/** the name a default import gives the file `from` in `file`'s source, null when it is not imported */
export function importedAs(file, from) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) return null;
  const esc = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^import (\\w+) from "${esc}";`, "m").exec(fs.readFileSync(full, "utf8"))?.[1] ?? null;
}
