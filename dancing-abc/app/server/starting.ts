// The first thing the server does, before any other of its modules runs: it says which process is starting
// (<ABC_DATA>/starting.json), so that scripts/claude/rescue.mjs --watch can stop a server that hangs while it starts
// after Claude changed its code. Standalone (node's own modules only); Claude may not change this file
// (scripts/lib/claude.mjs FORBIDDEN).
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const dataDir = process.env.ABC_DATA ? path.resolve(root, process.env.ABC_DATA) : path.join(root, "app", "data");
try {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, "starting.json"), JSON.stringify({ pid: process.pid, at: Date.now() }) + "\n");
} catch {
  // only the watch after a restart needs it
}
