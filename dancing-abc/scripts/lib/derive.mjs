// A script as a video's options make it from the one on disk (FormatCli.derive: a song sung faster, or twice), with its
// sound made by ffmpeg the first time and kept under public/variants/ (git ignores it), where the videos and the app's
// page find it like any sound of public/. A file is named <format>-<script>-<base>-<variant>.mp3: base = the script and
// its sound as they are now, variant = what the options make of them. Once a script or its sound changes, its files
// made from before are removed as a new one is made.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { root } from "./args.mjs";
import { freeBytes, sizeText } from "./disk.mjs";
import { retryHeld } from "./files.mjs";

/** the folder of the made sounds, under public/ */
export const VARIANTS = "variants";
const dir = path.join(root, "public", VARIANTS);
// a sound of a few minutes takes a few MB; this much room is asked for before one is made
const NEED = 100 * 1024 ** 2;

// the same script gives the same text whatever order its keys were read in
const stable = (v) =>
  Array.isArray(v) ? `[${v.map(stable).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}` : JSON.stringify(v);
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex").slice(0, 12);

/** ffmpeg, its stderr kept for the log; missing = there is no ffmpeg on this machine */
const ffmpeg = (args) =>
  new Promise((resolve) => {
    const child = spawn("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-4000)));
    child.on("error", (e) => resolve({ ok: false, missing: e.code === "ENOENT", stderr: String(e) }));
    child.on("close", (code) => resolve({ ok: code === 0, missing: false, stderr }));
  });

// a sound being made by this process: asked twice at once, it is made once
const making = new Map();

/**
 * The script to render or play for these options: null = the one on disk; { problem } = what cannot be done, in words;
 * else { script, file, seconds, made }: file = its sound under public/, made = it was made now (not found ready).
 * onTemp(path from the project folder) is told of the half-written file while ffmpeg writes it.
 */
export const derive = async (cli, scriptId, script, flags, onTemp) => {
  const d = cli.derive?.({ script, scriptId, flags }) ?? null;
  if (!d || "problem" in d) return d;
  const source = path.join(root, "public", d.sound.from);
  if (!fs.existsSync(source)) return { problem: `không thấy file nhạc public/${d.sound.from}` };
  const base = hash(stable(script) + hash(fs.readFileSync(source)));
  const prefix = `${cli.id}-${scriptId}-`;
  const name = `${prefix}${base}-${hash(d.key)}.mp3`;
  const rel = `${VARIANTS}/${name}`;
  const file = path.join(dir, name);
  const ready = { script: d.script(rel), file: rel, seconds: d.seconds };
  if (fs.existsSync(file)) return { ...ready, made: false };
  if (!making.has(name)) {
    making.set(
      name,
      (async () => {
        fs.mkdirSync(dir, { recursive: true });
        const free = freeBytes(dir);
        if (free !== null && free < NEED) return { problem: `máy còn trống ${sizeText(free)}, cần khoảng ${sizeText(NEED)} để làm nhạc theo lựa chọn. Xoá bớt video không cần rồi thử lại` };
        const part = `${file}.${process.pid}.part.mp3`;
        onTemp?.(path.relative(root, part));
        const r = await ffmpeg(["-i", source, "-filter_complex", d.sound.filter, "-map", "[o]", "-c:a", "libmp3lame", "-b:a", "192k", part]);
        if (!r.ok) {
          fs.rmSync(part, { force: true });
          return { problem: r.missing ? "máy chưa có ffmpeg. Mở Cài đặt để xem cách cài" : "ffmpeg không làm được nhạc theo lựa chọn này", detail: r.stderr };
        }
        retryHeld(() => fs.renameSync(part, file));
        // the files of this script (not of another whose id starts the same) made from an older script or sound
        const own = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([0-9a-f]{12})-[0-9a-f]{12}\\.mp3$`);
        for (const f of fs.readdirSync(dir)) {
          if (own.exec(f) && own.exec(f)[1] !== base) {
            try {
              retryHeld(() => fs.rmSync(path.join(dir, f), { force: true }));
            } catch {
              // held open (a page still playing it): the next one made removes it
            }
          }
        }
        return null;
      })().finally(() => making.delete(name)),
    );
  }
  const failed = await making.get(name);
  return failed ?? { ...ready, made: true };
};
