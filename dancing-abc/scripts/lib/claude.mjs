// Asking the Claude Code installed and logged in on this machine (`claude`) one question at a time,
// in print mode. Claude only answers with text: it gets no tool that writes a file or runs a
// command. "none": no tool at all, run from an empty temporary folder. "read": it may read and
// search the files of the project (dancing-abc/), nothing outside it and nothing of the app's data.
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
// after SIGTERM, how long Claude has to stop before it is killed
const KILL_AFTER_MS = 3000;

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

/** the arguments for one question */
export function claudeArgs(tools) {
  return [
    // print mode: one question (on stdin), one answer, then exit
    "-p",
    // one JSON object a line; stream-json needs --verbose in print mode; partial messages give the text as it is written
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    // the only built-in tools there are: none, or reading and searching files
    "--tools",
    tools === "read" ? "Read,Grep,Glob" : "",
    // anything not allowed without asking is refused (reading outside the working folder is)
    "--permission-mode",
    "dontAsk",
    // the app's data (the queue, later the YouTube sign-in), git's own files (of the project and of the checkout that
    // holds it) and any .env file are not Claude's to read. (Rules of the user's own settings that would let it read
    // outside the project stay: the flag that drops them, --restricted, drops the settings that hold the login too.)
    ...(tools === "read"
      ? [
          "--disallowedTools",
          `Read(${rulePath(dataDir)}/**)`,
          `Read(${rulePath(root)}/.git/**)`,
          `Read(${rulePath(path.dirname(root))}/.git/**)`,
          `Read(${rulePath(root)}/**/.env*)`,
        ]
      : []),
    // no CLAUDE.md, skills, plugins, hooks, MCP servers or custom agents of the user; login and model stay
    "--safe-mode",
    "--strict-mcp-config",
    "--disable-slash-commands",
    // the user's own settings only (they hold the login); none of a project's
    "--setting-sources",
    "user",
    // nothing written under ~/.claude/projects for this run
    "--no-session-persistence",
  ];
}

const LOGIN = /not logged in|please run \/login|invalid api key|oauth token|authentication/i;
const LIMIT = /usage limit|rate limit|limit reached|hit your limit|out of (extra )?usage|balance|credit|quota/i;

function stopChild(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (win) {
    execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => {});
    return;
  }
  child.kill("SIGTERM");
  setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  }, KILL_AFTER_MS).unref();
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
 * its last turn's text.
 * reason: "missing" = not installed, "login" = not logged in, "limit" = usage limit or no credit,
 * "failed" = anything else (detail says what; also a cancel through `signal`).
 */
export function askClaude({ prompt, tools, signal, onText, onTool }) {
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
    const temp = tools === "read" ? null : fs.mkdtempSync(path.join(os.tmpdir(), "abc-claude-"));
    const child = spawn(cmd.file, [...cmd.pre, ...claudeArgs(tools)], {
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
      stopChild(child);
    };
    const onAbort = () => stop("cancel");
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => stop("timeout"), TIMEOUT_MS);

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
      if (spawnError) {
        const gone = spawnError.code === "ENOENT";
        resolve({ ok: false, reason: gone ? "missing" : "failed", detail: gone ? "Không tìm thấy lệnh claude." : String(spawnError.message) });
      } else if (why === "cancel") resolve({ ok: false, reason: "failed", detail: "Đã huỷ." });
      else if (why === "timeout") resolve({ ok: false, reason: "failed", detail: `Claude không trả lời xong trong ${TIMEOUT_MS / 60_000} phút.` });
      else if (result && !result.is_error && result.subtype === "success" && typeof result.result === "string" && result.result.trim()) {
        resolve({ ok: true, text: result.result.trim() });
      } else {
        const detail = (typeof result?.result === "string" && result.result.trim()) || apiError?.text || stderr.trim() || `claude dừng với mã ${code}`;
        const status = result?.api_error_status ?? apiError?.status;
        const login = apiError?.error === "authentication_failed" || status === 401 || status === 403 || LOGIN.test(detail);
        const limit = ["rate_limit", "billing_error"].includes(apiError?.error) || status === 402 || status === 429 || LIMIT.test(detail);
        resolve({ ok: false, reason: login ? "login" : limit ? "limit" : "failed", detail });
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
