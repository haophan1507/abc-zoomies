// Runs the remotion CLI the same way on macOS and Windows: node + the CLI's own JS file, never `npx` (a .cmd shim on Windows).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { root } from "./args.mjs";

/** absolute path of the JS file behind the `remotion` command */
export const remotionBin = () => {
  const pkgFile = createRequire(import.meta.url).resolve("@remotion/cli/package.json");
  const { bin } = JSON.parse(fs.readFileSync(pkgFile, "utf8"));
  return path.join(path.dirname(pkgFile), typeof bin === "string" ? bin : bin.remotion);
};

/** `remotion <args>` as a child process, run from the project folder */
export const runRemotion = (args, opts = {}) => spawnSync(process.execPath, [remotionBin(), ...args], { cwd: root, ...opts });
