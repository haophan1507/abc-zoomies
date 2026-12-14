// Per-machine settings (thread count, server port). They live in app/data/machine.json,
// which is not in git: each computer has its own.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeAtomic } from "./files.mjs";

// Root from this file's own location. remotion.config.ts is bundled as CommonJS where import.meta
// is empty; there the working directory is always dancing-abc/.
const here = import.meta.dirname;
const root = here ? path.resolve(here, "..", "..") : process.cwd();

// ABC_DATA (a path, relative to dancing-abc/) puts a trial instance's data elsewhere; the server's
// jobs inherit it, so a render reads that instance's settings.
export const dataDir = process.env.ABC_DATA ? path.resolve(root, process.env.ABC_DATA) : path.join(root, "app", "data");
fs.mkdirSync(dataDir, { recursive: true });

// The app's copy of a script as the machine made it (kept by the first save from the review page).
// Whatever makes the script again (the app's prepare step, `make --force` on the command line) drops it.
export function originalFile(formatId, scriptId) {
  return path.join(dataDir, "originals", formatId, `${scriptId}.json`);
}

const file = path.join(dataDir, "machine.json");
const DEFAULT_PORT = 4173;

export function defaultConcurrency() {
  return Math.min(6, Math.max(1, os.availableParallelism() - 2));
}

function read() {
  try {
    const v = JSON.parse(fs.readFileSync(file, "utf8"));
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function readMachine() {
  const v = read();
  const c = v.concurrency;
  const p = v.port;
  return {
    concurrency: Number.isInteger(c) && c >= 1 && c <= 16 ? c : defaultConcurrency(),
    port: Number.isInteger(p) && p >= 1 && p <= 65535 ? p : DEFAULT_PORT,
  };
}

export function writeMachine(patch) {
  fs.mkdirSync(dataDir, { recursive: true });
  writeAtomic(file, JSON.stringify({ ...read(), ...patch }, null, 2) + "\n");
}
