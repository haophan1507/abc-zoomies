// Asking the Claude Code installed and logged in on this machine (`claude`) one question at a time,
// in print mode. "none": no tool at all, run from an empty temporary folder. "read": it may read and
// search the files of the project (dancing-abc/), nothing outside it and nothing of the app's data.
// "edit" (the chat): it may also change the files of this checkout and run a fixed list of commands,
// never the app's data, git's own files, a .env file, nor the files that hold these rules (FORBIDDEN);
// the server checks what a turn changed afterwards (app/server/edits.ts), as these rules are not a wall.
// Its turns are one Claude Code session per chat (--session-id, then --resume).
// The flags were chosen from `claude --help` of Claude Code 2.1.x.
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { root } from "./args.mjs";
import { dataDir } from "./machine.mjs";

const win = process.platform === "win32";
// an answer that takes longer than this has gone wrong (print mode has no turn limit)
const TIMEOUT_MS = 5 * 60_000;
// a turn that changes things: at most this long and this many steps (Claude's own turns, each a message with its tools)
const EDIT_TIMEOUT_MS = 20 * 60_000;
export const EDIT_TURNS = 60;
// after SIGTERM, how long Claude has to stop before it is killed
const KILL_AFTER_MS = 3000;
// an edit turn is stopped with SIGINT first (Claude ends the tool it is in), SIGTERM after this long
const INTERRUPT_MS = 5000;

function inPath(name) {
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!dir) continue;
    const file = path.join(dir, name);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return file;
  }
  return null;
}

/**
 * How to start `claude` without a shell: { file, pre } (pre = arguments before Claude's own), or
 * null when it is not installed. On Windows the installer gives claude.exe; an npm install gives a
 * claude.cmd shim, which Node cannot start without a shell: the file it starts is read out of it.
 */
export function claudeCommand() {
  if (!win) return { file: "claude", pre: [] };
  const exe = inPath("claude.exe");
  if (exe) return { file: exe, pre: [] };
  const shim = inPath("claude.cmd");
  if (!shim) return null;
  let text = "";
  try {
    text = fs.readFileSync(shim, "utf8");
  } catch {
    return null;
  }
  // npm's shim: ... "%_prog%" "%dp0%\node_modules\@anthropic-ai\claude-code\cli.js" %*
  const targets = [...text.matchAll(/"%dp0%\\([^"]+)"/gi)].map((m) => m[1]).filter((t) => !/^node\.exe$/i.test(t));
  const target = targets.length ? path.join(path.dirname(shim), targets[targets.length - 1]) : null;
  if (!target || !fs.existsSync(target)) return null;
  if (/\.(c|m)?js$/i.test(target)) return { file: process.execPath, pre: [target] };
  if (/\.exe$/i.test(target)) return { file: target, pre: [] };
  return null;
}

// Variables a Claude Code session sets for the programs it runs (this server may have been started
// from one): a child that inherits them takes itself for part of that session. What the user set
// up to log in (ANTHROPIC_*, CLAUDE_CONFIG_DIR, CLAUDE_CODE_OAUTH_TOKEN, CLAUDE_CODE_USE_*, ...) stays.
const SESSION_VARS = [
  /^CLAUDECODE$/,
  /^CLAUDE_PID$/,
  /^CLAUDE_EFFORT$/,
  /^CLAUDE_PREVIEW_/,
  /^CLAUDE_AGENT_SDK_/,
  /^CLAUDE_CODE_(ENTRYPOINT|EXECPATH|SIMPLE|SAFE_MODE|SESSION_|CHILD_|HOST_|MESSAGING_|SDK_|DESKTOP_|STARTER_|STARTUP_|EMIT_|EAGER_|REPORT_|TERMINAL_|ENABLE_|DISABLE_|ACCOUNT_|ORGANIZATION_|USER_EMAIL)/,
  /^MCP_(SERVER_CONNECTION_BATCH_SIZE|CONNECTION_NONBLOCKING)$/,
];

/** the environment for `claude`: this process's, without what belongs to a running Claude Code session */
export function claudeEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (SESSION_VARS.some((re) => re.test(key))) delete env[key];
  return env;
}

// A path as Claude Code's permission rules write an absolute one: //Users/x/..., //c/Users/x/...
function rulePath(p) {
  const abs = path.resolve(p).replaceAll("\\", "/");
  const drive = /^([A-Za-z]):(.*)$/.exec(abs);
  return "/" + (drive ? `/${drive[1].toLowerCase()}${drive[2]}` : abs);
}

const checkout = path.dirname(root);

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

// The commands an "edit" turn may run without asking: the project's own npm scripts (with any arguments), and git's
// read-only commands. ffmpeg and ffprobe only through their npm scripts (scripts/claude/ffmpeg.mjs), which refuse a
// file outside the project, the app's data and the network. Anything else is refused (dontAsk); a compound command
// needs each part allowed.
const NPM_SCRIPTS = ["lint", "song", "song:check", "loop", "render", "make", "words", "rich-text:check", "app:build", "ffmpeg", "ffprobe"];
const COMMANDS = [...NPM_SCRIPTS.map((s) => `npm run ${s}`), "git status", "git diff", "git log"];
// Refused even where the user's own settings would allow them: the server commits and pushes, nothing is installed
// and nothing goes on the network; ffmpeg and ffprobe only through their npm scripts.
const REFUSED_COMMANDS = ["git commit", "git push", "git pull", "git fetch", "git reset", "git checkout", "git restore", "git clean", "git stash", "git rebase", "git merge", "git config", "curl", "wget", "npm install", "npm i", "npm ci", "npx", "ssh", "scp", "ffmpeg", "ffprobe"];

const shells = win ? ["Bash", "PowerShell"] : ["Bash"];
const commandRules = (cmds) => shells.flatMap((t) => cmds.flatMap((c) => [`${t}(${c})`, `${t}(${c} *)`]));

/**
 * the arguments for one question; session (edit): the chat's Claude Code session, started (resume false) or taken up
 * again (resume true)
 */
export function claudeArgs(tools, session) {
  const edit = tools === "edit";
  const secret = (tool) => [
    `${tool}(${rulePath(dataDir)}/**)`,
    `${tool}(${rulePath(root)}/.git/**)`,
    `${tool}(${rulePath(checkout)}/.git/**)`,
    `${tool}(${rulePath(checkout)}/**/.env*)`,
  ];
  return [
    // print mode: one question (on stdin), one answer, then exit
    "-p",
    // one JSON object a line; stream-json needs --verbose in print mode; partial messages give the text as it is written
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    // the only built-in tools there are: none, reading and searching files, or those and changing files and commands
    "--tools",
    edit ? ["Read", "Grep", "Glob", "Edit", "Write", ...shells].join(",") : tools === "read" ? "Read,Grep,Glob" : "",
    // anything not allowed without asking is refused (reading outside the working folder is)
    "--permission-mode",
    "dontAsk",
    // the app's data (the queue, later the YouTube sign-in), git's own files (of the project and of the checkout that
    // holds it) and any .env file are not Claude's to read. (Rules of the user's own settings that would let it read
    // outside the project stay: the flag that drops them, --restricted, drops the settings that hold the login too.)
    ...(tools === "read" ? ["--disallowedTools", ...secret("Read")] : []),
    ...(edit
      ? [
          // the whole checkout (the user's guide is beside dancing-abc/), to read and change
          "--add-dir",
          checkout,
          // reading only inside the checkout: Read rules cover Grep and Glob too, and nothing outside the working
          // folders (this checkout) is allowed without asking, which dontAsk refuses
          "--allowedTools",
          `Read(${rulePath(checkout)}/**)`,
          `Edit(${rulePath(checkout)}/**)`,
          ...commandRules(COMMANDS),
          // an Edit rule covers Write too
          "--disallowedTools",
          ...secret("Read"),
          ...secret("Edit"),
          ...FORBIDDEN.map((f) => `Edit(${rulePath(path.join(checkout, f))})`),
          ...commandRules(REFUSED_COMMANDS),
          "--max-turns",
          String(EDIT_TURNS),
        ]
      : []),
    // no CLAUDE.md, skills, plugins, hooks, MCP servers or custom agents of the user; login and model stay
    "--safe-mode",
    "--strict-mcp-config",
    "--disable-slash-commands",
    // the user's own settings only (they hold the login); none of a project's
    "--setting-sources",
    "user",
    // an edit turn is one of the chat's session (kept under ~/.claude/projects); nothing written for any other question
    ...(edit && session ? (session.resume ? ["--resume", session.id] : ["--session-id", session.id]) : ["--no-session-persistence"]),
  ];
}

const LOGIN = /not logged in|please run \/login|invalid api key|oauth token|authentication/i;
const LIMIT = /usage limit|rate limit|limit reached|hit your limit|out of (extra )?usage|balance|credit|quota/i;

// interrupt: SIGINT first (an edit turn ends the tool it is in), then SIGTERM, then SIGKILL
function stopChild(child, interrupt = false) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (win) {
    execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => {});
    return;
  }
  const alive = () => child.exitCode === null && child.signalCode === null;
  const term = () => {
    if (!alive()) return;
    child.kill("SIGTERM");
    setTimeout(() => {
      if (alive()) child.kill("SIGKILL");
    }, KILL_AFTER_MS).unref();
  };
  if (!interrupt) return term();
  child.kill("SIGINT");
  setTimeout(term, INTERRUPT_MS).unref();
}

/**
 * What the user is told when Claude cannot answer, by reason (askClaude's), and what to do about it:
 * the queue shows them as one sentence each, the chat page the two apart. "failed" has none: each says its own.
 */
export const CLAUDE_PROBLEMS = {
  missing: { text: "Máy này chưa cài Claude Code.", fix: "Xem dòng Claude Code trong Cài đặt." },
  login: { text: "Claude Code trên máy này chưa đăng nhập.", fix: "Xem dòng Claude Code trong Cài đặt." },
  limit: {
    text: "Claude đã hết lượt dùng, tài khoản hết tiền, hoặc mô hình đang chọn trong Claude Code không dùng được.",
    fix: "Đợi lượt dùng được làm mới rồi bấm lại; nếu vẫn lỗi, nhờ người cài máy xem mô hình đang chọn.",
  },
};

/**
 * One question to Claude. `onText` gets Claude's text as it is written (a blank line between its
 * turns); `onTool` gets each tool Claude uses ({ name, input }), once, as Claude calls it. The answer is
 * its last turn's text. "edit": session = the chat's session ({ id, resume }); the answer may be empty (Claude
 * only changed files), and `denied` lists the tool uses Claude Code refused ({ name, input }).
 * reason: "missing" = not installed, "login" = not logged in, "limit" = usage limit or no credit,
 * "nosession" = the session to resume is not there (edit), "failed" = anything else (detail says what; also a
 * cancel through `signal`; stopped = "turns" or "time" when an edit turn reached its limit).
 */
export function askClaude({ prompt, tools, session, signal, onText, onTool }) {
  const edit = tools === "edit";
  return new Promise((resolve) => {
    const cmd = claudeCommand();
    if (!cmd) {
      resolve({ ok: false, reason: "missing", detail: "Không tìm thấy lệnh claude." });
      return;
    }
    if (signal?.aborted) {
      resolve({ ok: false, reason: "failed", detail: "Đã huỷ." });
      return;
    }
    // "none": an empty folder, so nothing of the project is there to be read
    const temp = tools === "none" ? fs.mkdtempSync(path.join(os.tmpdir(), "abc-claude-")) : null;
    const child = spawn(cmd.file, [...cmd.pre, ...claudeArgs(tools, session)], {
      cwd: temp ?? root,
      env: claudeEnv(),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    let result = null;
    let apiError = null;
    let wrote = false;
    // the ids of the tool uses told already (a message may come again as it grows)
    const told = new Set();
    let stderr = "";
    let spawnError = null;
    let why = null;
    const stop = (reason) => {
      why ??= reason;
      stopChild(child, edit);
    };
    const onAbort = () => stop("cancel");
    signal?.addEventListener("abort", onAbort, { once: true });
    const timeout = edit ? EDIT_TIMEOUT_MS : TIMEOUT_MS;
    const timer = setTimeout(() => stop("timeout"), timeout);

    child.on("error", (err) => (spawnError = err));
    child.stdin.on("error", () => {});
    child.stdin.end(prompt);
    child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-4000)));
    readline.createInterface({ input: child.stdout }).on("line", (line) => {
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        return;
      }
      if (e?.type === "stream_event") {
        const ev = e.event;
        if (ev?.type === "content_block_start" && ev.content_block?.type === "text" && wrote) onText?.("\n\n");
        if (ev?.type === "content_block_delta" && ev.delta?.type === "text_delta" && typeof ev.delta.text === "string") {
          wrote = true;
          onText?.(ev.delta.text);
        }
      } else if (e?.type === "assistant" && (e.error || e.is_api_error_message)) {
        const text = (e.message?.content ?? []).map((c) => (c?.type === "text" ? c.text : "")).join("");
        apiError = { error: e.error, status: e.api_error_status, text };
      } else if (e?.type === "assistant" && Array.isArray(e.message?.content)) {
        for (const c of e.message.content) {
          if (c?.type !== "tool_use" || typeof c.name !== "string" || told.has(c.id)) continue;
          told.add(c.id);
          onTool?.({ name: c.name, input: c.input && typeof c.input === "object" ? c.input : {} });
        }
      } else if (e?.type === "result") result = e;
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (temp) fs.rmSync(temp, { recursive: true, force: true });
      const denied = (Array.isArray(result?.permission_denials) ? result.permission_denials : [])
        .filter((d) => d && typeof d.tool_name === "string")
        .map((d) => ({ name: d.tool_name, input: d.tool_input && typeof d.tool_input === "object" ? d.tool_input : {} }));
      const extra = edit ? { denied } : {};
      if (spawnError) {
        const gone = spawnError.code === "ENOENT";
        resolve({ ok: false, reason: gone ? "missing" : "failed", detail: gone ? "Không tìm thấy lệnh claude." : String(spawnError.message), ...extra });
      } else if (why === "cancel") resolve({ ok: false, reason: "failed", detail: "Đã huỷ.", ...extra });
      else if (why === "timeout") {
        resolve({ ok: false, reason: "failed", detail: `Claude không trả lời xong trong ${timeout / 60_000} phút.`, ...(edit ? { stopped: "time" } : {}), ...extra });
      } else if (result && !result.is_error && result.subtype === "success" && typeof result.result === "string" && (edit || result.result.trim())) {
        resolve({ ok: true, text: result.result.trim(), ...extra });
      } else if (edit && result?.subtype === "error_max_turns") {
        resolve({ ok: false, reason: "failed", detail: `Claude đã làm tới ${EDIT_TURNS} bước.`, stopped: "turns", ...extra });
      } else {
        const detail = (typeof result?.result === "string" && result.result.trim()) || apiError?.text || stderr.trim() || `claude dừng với mã ${code}`;
        const status = result?.api_error_status ?? apiError?.status;
        const login = apiError?.error === "authentication_failed" || status === 401 || status === 403 || LOGIN.test(detail);
        const limit = ["rate_limit", "billing_error"].includes(apiError?.error) || status === 402 || status === 429 || LIMIT.test(detail);
        const nosession = edit && session?.resume && /no conversation found|session .*not found/i.test(detail);
        resolve({ ok: false, reason: nosession ? "nosession" : login ? "login" : limit ? "limit" : "failed", detail, ...extra });
      }
    });
  });
}

/**
 * Whether `claude` is installed and logged in, without asking the model anything:
 * `claude --version` and `claude auth status` (JSON with loggedIn; exit 1 when logged out).
 */
export async function claudeStatus() {
  const cmd = claudeCommand();
  if (!cmd) return { ready: false, reason: "missing" };
  const run = (args) =>
    new Promise((resolve) => {
      execFile(cmd.file, [...cmd.pre, ...args], { env: claudeEnv(), timeout: 15_000, windowsHide: true }, (err, stdout) =>
        resolve({ err, out: String(stdout) }),
      );
    });
  const ver = await run(["--version"]);
  if (ver.err) return { ready: false, reason: "missing" };
  const version = ver.out.trim().split(/\r?\n/)[0] ?? "";
  const auth = await run(["auth", "status", "--json"]);
  try {
    const loggedIn = JSON.parse(auth.out).loggedIn;
    if (loggedIn === false) return { ready: false, reason: "login", version };
  } catch {
    // an answer this app cannot read: no reason to stop the user, the question itself tells
  }
  return { ready: true, version };
}
