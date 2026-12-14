// ffmpeg and ffprobe for Claude's turns that change the app (npm run ffmpeg -- <args>, npm run ffprobe -- <args>):
// the program as given, only when every file it names lies inside this checkout, outside the app's data and git's own
// files, and nothing comes from the network. Claude may not run ffmpeg or ffprobe themselves (scripts/lib/claude.mjs).
// Standalone on purpose (node's own modules only): it must not run code a turn could have changed.
// Generated sources are fine (-f lavfi -i anullsrc=...); a list of files (-f concat), a protocol (http:, rtmp:,
// file:, concat:, ...), a file read through an option (-filter_script, -/vf, presets, ...) and any written beside the
// output (-report, -progress, -f hls, -f tee, -f segment, ...) are refused.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const checkout = path.dirname(root);
const dataDir = process.env.ABC_DATA ? path.resolve(root, process.env.ABC_DATA) : path.join(root, "app", "data");

const [program, ...args] = process.argv.slice(2);
if (program !== "ffmpeg" && program !== "ffprobe") {
  console.error("Cách dùng: npm run ffmpeg -- <tham số>  hoặc  npm run ffprobe -- <tham số>");
  process.exit(2);
}

function refuse(why) {
  console.error(`Không chạy ${program}: ${why}. Chỉ dùng được file trong dự án (không phải thư mục dữ liệu của ứng dụng), không dùng mạng.`);
  process.exit(2);
}

// The real place of a path: symbolic links of the part that exists already followed.
function real(p) {
  const abs = path.resolve(root, p);
  let dir = abs;
  const rest = [];
  while (!fs.existsSync(dir)) {
    const up = path.dirname(dir);
    if (up === dir) return abs;
    rest.unshift(path.basename(dir));
    dir = up;
  }
  return path.join(fs.realpathSync(dir), ...rest);
}

const within = (dir, p) => {
  const rel = path.relative(dir, p);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

function checkPath(p) {
  const file = real(p.replace(/^~(?=$|[/\\])/, process.env.HOME ?? process.env.USERPROFILE ?? "~"));
  const top = fs.existsSync(checkout) ? fs.realpathSync(checkout) : checkout;
  const data = fs.existsSync(dataDir) ? fs.realpathSync(dataDir) : dataDir;
  if (!within(top, file)) refuse(`“${p}” nằm ngoài dự án`);
  if (within(data, file)) refuse(`“${p}” nằm trong thư mục dữ liệu của ứng dụng`);
  const rel = path.relative(top, file).split(path.sep);
  if (rel.includes(".git")) refuse(`“${p}” là file riêng của git`);
  if (/^\.env/.test(rel[rel.length - 1] ?? "")) refuse(`“${p}” là file .env`);
}

// a protocol or a web address (http:, rtmp:, file:, concat:, subfile:, ...); a drive letter (C:) is not one
const PROTOCOL = /^[A-Za-z][A-Za-z0-9+.-]+:/;
const URL_IN = /[A-Za-z][A-Za-z0-9+.-]+\\?:\/\//;
// options that read or write a file of their own, or open the network
const REFUSED = /^-(?:\/.*|filter_script|filter_complex_script|protocol_whitelist|protocol_blacklist|attach|dump_attachment|progress|report|sdp_file|vstats|vstats_file|passlogfile|[avsf]pre|pre|stats_enc_pre|stats_enc_post|stats_mux_pre|listen|rtsp_transport|headers|cookies|user_agent|method)$/;
// formats that read a list of other files, or write files beside the output
const REFUSED_FORMATS = new Set(["concat", "hls", "dash", "tee", "segment", "ssegment", "stream_segment", "rtsp", "rtp", "rtp_mpegts", "sdp", "sap", "fifo"]);

// the files a value may name: a path itself, or one inside a filter (movie=..., subtitles=..., fontfile=...)
function checkPieces(a) {
  for (const piece of [a, ...a.split(/[=:,;'"[\]]/)]) {
    if (/[/\\]/.test(piece) || /^~(?:$|[/\\])/.test(piece) || piece === "..") checkPath(piece);
  }
}

let lavfi = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (URL_IN.test(a)) refuse(`“${a}” là một địa chỉ mạng`);
  if (REFUSED.test(a)) refuse(`tham số ${a} không dùng được ở đây`);
  if (a === "-f" && i + 1 < args.length) {
    const f = args[i + 1];
    if (REFUSED_FORMATS.has(f)) refuse(`định dạng -f ${f} không dùng được ở đây`);
    lavfi = f === "lavfi";
    i++;
    continue;
  }
  if (a === "-i" && i + 1 < args.length) {
    const input = args[i + 1];
    if (lavfi) checkPieces(input);
    else {
      if (input === "-" || PROTOCOL.test(input)) refuse(`“${input}” không phải một file`);
      checkPath(input);
    }
    lavfi = false;
    i++;
    continue;
  }
  if (a.startsWith("-")) continue;
  // an output file, or an option's value
  if (a === "-" || PROTOCOL.test(a)) refuse(`“${a}” không phải một file`);
  checkPieces(a);
}

const child = spawn(program, [...(program === "ffmpeg" ? ["-nostdin"] : []), "-hide_banner", ...args], { stdio: "inherit", cwd: root, windowsHide: true });
child.on("error", (err) => {
  console.error(`Không chạy được ${program}: ${err.message}`);
  process.exit(1);
});
child.on("close", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
