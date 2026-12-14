// JSON files in app/data/ (this machine's queue, history, settings).
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../../scripts/lib/machine.mjs";

function fileOf(name: string): string {
  if (path.basename(name) !== name) throw new Error(`not a file name: ${name}`);
  return path.join(dataDir, name);
}

// The fallback when the file is missing or unreadable.
export function readJson<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(fileOf(name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

// Written to a temporary file first, then renamed over, so a crash never leaves half a file.
export function writeJson(name: string, value: unknown): void {
  const file = fileOf(name);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
  fs.renameSync(tmp, file);
}
