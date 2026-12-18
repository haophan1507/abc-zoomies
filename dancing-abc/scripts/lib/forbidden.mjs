// The files Claude's turns may not change, for scripts/lib/claude.mjs (which exports them on) and
// scripts/claude/remove.mjs. No import here, on purpose: what reads the list must not run code a turn could have changed.

/**
 * Files an "edit" turn may not change, from this checkout's top ("/" between folders; "*" = any name part; two stars and a
 * slash = any folders): what holds these rules, the server's chat and its checks, the self-update, the packages, what says which
 * files git keeps (a changed one would make the app's data look like Claude's change), the checks' own settings, what
 * starts the page and saves it when a change breaks it (main.tsx, Rescue.tsx, rescue.html, app/server/starting.ts,
 * scripts/claude/rescue.mjs)
 * and the two launchers. The app's data, git's own files and .env files are refused to read too. edits.ts restores
 * any of them a turn changed.
 */
export const FORBIDDEN = [
  "dancing-abc/scripts/lib/forbidden.mjs",
  "dancing-abc/scripts/lib/claude.mjs",
  "dancing-abc/scripts/lib/claude.d.mts",
  "dancing-abc/scripts/claude/*",
  "dancing-abc/app/server/claude*.ts",
  "dancing-abc/app/server/chats.ts",
  "dancing-abc/app/server/edits.ts",
  "dancing-abc/app/server/update*.ts",
  "dancing-abc/app/server/changes.ts",
  "dancing-abc/app/server/system.ts",
  "dancing-abc/app/server/starting.ts",
  "dancing-abc/app/server/youtube*.ts",
  "dancing-abc/scripts/lib/youtube.mjs",
  "dancing-abc/scripts/lib/youtube.d.mts",
  "dancing-abc/scripts/youtube/*",
  "dancing-abc/package.json",
  "dancing-abc/package-lock.json",
  "dancing-abc/eslint.config.mjs",
  "dancing-abc/tsconfig.json",
  "dancing-abc/app/web/vite.config.mts",
  "dancing-abc/app/web/index.html",
  "dancing-abc/app/web/rescue.html",
  "dancing-abc/app/web/src/main.tsx",
  "dancing-abc/app/web/src/Rescue.tsx",
  "**/.gitignore",
  "**/.gitattributes",
  "Mo-ung-dung.command",
  "Mo-ung-dung.bat",
];

/** a FORBIDDEN pattern as a regular expression on a path from the checkout's top */
export function forbiddenRe(f) {
  const esc = f.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${esc.replaceAll("**/", "\0").replaceAll("*", "[^/]*").replaceAll("\0", "(?:.*/)?")}$`);
}
