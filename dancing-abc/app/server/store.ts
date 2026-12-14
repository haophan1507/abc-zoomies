// JSON files in app/data/ (this machine's queue, history, settings).
import fs from "node:fs";
import path from "node:path";
import { writeAtomic } from "../../scripts/lib/files.mjs";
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

// Written to a temporary file first, then renamed over (again while another program holds the file a moment).
export function writeJson(name: string, value: unknown): void {
  writeAtomic(fileOf(name), JSON.stringify(value, null, 2) + "\n");
}
