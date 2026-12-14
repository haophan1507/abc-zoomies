// The files of code this server has loaded (resolved through Node's module hooks from the moment this module runs:
// index.ts imports it first, so every feature module and what it imports is seen). edits.ts restarts the server
// when Claude changed one of them; app/server/ and scripts/lib/ always count (index.ts's own imports come before).
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

export const loadedFiles = new Set<string>();

registerHooks({
  resolve(specifier, context, next) {
    const r = next(specifier, context);
    if (r.url.startsWith("file:")) loadedFiles.add(fileURLToPath(r.url));
    return r;
  },
});
