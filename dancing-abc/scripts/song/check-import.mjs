// Checks of the song importer, offline (no listening): node scripts/song/check-import.mjs [-v] [songId…]
// 1. the lyric sheet parser on known patterns and near-misses;
// 2. every song with a lyric sheet and a transcript in sets-src/songs/<id>/ built again from them and compared with its
//    map in src/formats/song/songs/ (checked by hand): lines by kind, lines the same (kind, letter, word, text),
//    start errors, guesses, missing letters. -v lists each difference. Nothing is written.
import fs from "node:fs";
import path from "node:path";
import { buildSongMap } from "../../src/formats/song/import/build.ts";
import { parseLyrics } from "../../src/formats/song/import/lyrics.ts";
import { wordsOf } from "../../src/formats/song/import/parse.ts";
import { validateSong } from "../../src/formats/song/plan.ts";

const root = path.resolve(import.meta.dirname, "../..");
const args = process.argv.slice(2);
const verbose = args.includes("-v");

// 1. the parser: each sheet -> its units as "kind letter word | text" (recite: its letters)
const show = (u) =>
  u.kind === "recite"
    ? `recite ${u.letters.map((l) => l.letter).join("")}`
    : u.kind === "group"
      ? `group | ${u.text}`
      : `letter ${u.letter} ${u.word ?? "-"} | ${u.text}`;
const CASES = [
  ["A is for apple, B is for bear,", ["letter A apple | A is for apple,", "letter B bear | B is for bear,"]],
  ["C is for cookie and D is for goat.", ["letter C cookie | C is for cookie and", "letter D - | D is for goat."]],
  ["A is for Apple, A-A-Apple, A-A-Apple, A - Apple!", ["letter A apple | A is for Apple, A-A-Apple, A-A-Apple, A - Apple!"]],
  ["I is for Ice cream, I-I-Ice cream, I - Ice cream!", ["letter I ice cream | I is for Ice cream, I-I-Ice cream, I - Ice cream!"]],
  ["X is for Xmas tree, X-X-Xmas tree!", ["letter X xmas tree | X is for Xmas tree, X-X-Xmas tree!"]],
  ["C is for caterpillar crawling with care.", ["letter C caterpillar | C is for caterpillar crawling with care."]],
  ["A is for an apple", ["letter A apple | A is for an apple"]],
  ["A is for apple and also ant", ["letter A apple | A is for apple and also ant"]],
  ["A, A, This is letter A!", ["letter A - | A, A, This is letter A!"]],
  ["T, T, This is letter T!", ["letter T - | T, T, This is letter T!"]],
  ["A, A, apple, reach up high,", ["letter A apple | A, A, apple, reach up high,"]],
  ["B, b, ball", ["letter B ball | B, b, ball"]],
  ['X, X, fox, hear "ks", take a bow!', ['letter X fox | X, X, fox, hear "ks", take a bow!']],
  ["D goes dig, in the dirt we play", ["letter D dig | D goes dig, in the dirt we play"]],
  ["L, M, N, O, P—say each one right.", ["recite LMNOP"]],
  ["W-X-Y and Z!", ["recite WXYZ"]],
  [
    "A-B-C, D-E-F-G,\nH-I-J-K, L-M-N-O-P,\nQ-R-S, T-U-V,\nW-X-Y and Z!\nYay! We know our ABC!",
    ["recite ABCDEFGHIJKLMNOPQRSTUVWXYZ", "group | Yay! We know our ABC!"],
  ],
  [
    "K is for kite,\nL, M, N, O, P—say each one right.\nQ is for quiet,",
    ["letter K kite | K is for kite,", "recite LMNOP", "letter Q quiet | Q is for quiet,"],
  ],
  ["I can sing, and so can you!", ["group | I can sing, and so can you!"]],
  ["U and me", ["group | U and me"]],
  ["Why", ["group | Why"]],
  ["See you", ["group | See you"]],
  ["I go to school", ["group | I go to school"]],
  ["Zoom, zoom, A-B-C,", ["group | Zoom, zoom, A-B-C,"]],
  ["[Intro]\nHey, kids!\nReady? Let's go!\n\n[Outro]\nBye bye!", ["group | Hey, kids! / Ready? Let's go!", "group | Bye bye!"]],
  ["B is for... banana!", ["letter B banana | B is for... banana!"]],
  ["B is for—ball", ["letter B ball | B is for—ball"]],
  ["B is for, ball", ["letter B ball | B is for, ball"]],
  ["A-B-C is for you and me", ["recite ABC"]],
  ["A is for apple (x2)", ["letter A apple | A is for apple (x2)"]],
  ["E is for 'egg'", ["letter E egg | E is for 'egg'"]],
  ['"A is for apple"', ["letter A apple | A is for apple"]],
  ["T, T, T-Rex, stomp", ["letter T t-rex | T, T, T-Rex, stomp"]],
  ["O, O, oh my", ["letter O - | O, O, oh my"]],
  ["A goes ah", ["letter A - | A goes ah"]],
  ["A B C D E F G\n\nH I J K L M N O P", ["recite ABCDEFG", "recite HIJKLMNOP"]],
];
let failed = 0;
for (const [sheet, want] of CASES) {
  const got = parseLyrics(sheet).map(show);
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  if (!ok || verbose)
    console.log(`${ok ? "ok  " : "SAI "} ${JSON.stringify(sheet)}${ok ? "" : `\n     cần: ${JSON.stringify(want)}\n     ra:  ${JSON.stringify(got)}`}`);
}
console.log(`Lời: ${CASES.length - failed}/${CASES.length} mẫu đúng`);

// 2. the songs
const key = (l) =>
  l.kind === "letter" ? `L|${l.letter}|${l.word ?? ""}|${l.text}` : l.kind === "recite" ? `R|${l.letters.map((x) => x.letter).join("")}` : `G|${l.text}`;
const line = (l) =>
  `${l.start.toFixed(2).padStart(7)} ${l.kind.padEnd(6)} ${l.status === "guess" ? "?" : " "} ${l.kind === "letter" ? `${l.letter} ${l.word ?? "-"} | ${l.text}` : l.kind === "recite" ? l.letters.map((x) => `${x.letter}@${x.at}`).join(" ") : l.text}`;
/** the longest run of lines that are the same in both, in order */
const same = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) d[i][j] = key(a[i]) === key(b[j]) ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const pairs = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (key(a[i]) === key(b[j])) pairs.push([i++, j++]);
    else if (d[i + 1][j] >= d[i][j + 1]) i++;
    else j++;
  }
  return pairs;
};
const stats = (xs) =>
  `${(xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0).toFixed(2)}/${(xs.length ? Math.max(...xs) : 0).toFixed(2)}/${xs.filter((x) => x > 0.3).length}`;

const srcRoot = path.resolve(root, "../sets-src/songs");
const ids = args.filter((a) => !a.startsWith("-"));
const songs = (ids.length ? ids : fs.readdirSync(srcRoot)).filter(
  (id) =>
    ["lyrics.txt", "transcript.json"].every((f) => fs.existsSync(path.join(srcRoot, id, f))) &&
    fs.existsSync(path.join(root, "src/formats/song/songs", `${id}.json`)),
);
const rows = [];
for (const id of songs) {
  const dir = path.join(srcRoot, id);
  const hand = JSON.parse(fs.readFileSync(path.join(root, "src/formats/song/songs", `${id}.json`), "utf8"));
  const relisten = path.join(dir, "relisten.json");
  const { map } = buildSongMap({
    words: wordsOf(JSON.parse(fs.readFileSync(path.join(dir, "transcript.json"), "utf8"))),
    lyricsText: fs.readFileSync(path.join(dir, "lyrics.txt"), "utf8"),
    bpm: hand.bpm,
    firstBeatSec: hand.firstBeatSec,
    endSec: hand.endSec,
    audio: hand.audio,
    relistened: fs.existsSync(relisten) ? JSON.parse(fs.readFileSync(relisten, "utf8")) : [],
  });
  const a = map.lines;
  const b = hand.lines;
  const pairs = same(a, b);
  const err = { letter: [], recite: [], group: [], at: [] };
  for (const [i, j] of pairs) {
    err[a[i].kind].push(Math.abs(a[i].start - b[j].start));
    if (a[i].kind === "recite") a[i].letters.forEach((x, k) => err.at.push(Math.abs(x.at - b[j].letters[k].at)));
  }
  const all = [...err.letter, ...err.recite, ...err.group];
  const n = (ls, k) => ls.filter((l) => l.kind === k).length;
  const ok = (k) => pairs.filter(([i]) => a[i].kind === k).length;
  rows.push({
    id,
    "lines new/hand": `${a.length}/${b.length}`,
    "letter same/new/hand": `${ok("letter")}/${n(a, "letter")}/${n(b, "letter")}`,
    "start err mean/max/>0.3": stats(err.letter),
    "recite same/new/hand": `${ok("recite")}/${n(a, "recite")}/${n(b, "recite")}`,
    "at err mean/max/>0.3": stats(err.at),
    "group same/new/hand": `${ok("group")}/${n(a, "group")}/${n(b, "group")}`,
    "starts ≤0.3s": `${all.length ? Math.round((100 * all.filter((x) => x <= 0.3).length) / all.length) : 0}%`,
    guess: a.filter((l) => l.status === "guess").length,
    missing: validateSong(map).missing.join("") || "-",
  });
  if (verbose) {
    console.log(`\n${id}: - only in the new build, + only in the map, ~ the same line starting more than 0.3 s apart`);
    let i = 0;
    let j = 0;
    for (const [pi, pj] of [...pairs, [a.length, b.length]]) {
      for (; i < pi; i++) console.log(`- ${line(a[i])}`);
      for (; j < pj; j++) console.log(`+ ${line(b[j])}`);
      if (pi < a.length && Math.abs(a[pi].start - b[pj].start) > 0.3) console.log(`~ ${line(a[pi])}\n    ${line(b[pj])}`);
      i = pi + 1;
      j = pj + 1;
    }
  }
}
console.log();
console.table(rows);

// 3. what is sung, not when: songs whose old maps were importer output (fixtures/), and sung material changed on purpose
const fixtures = path.join(import.meta.dirname, "fixtures");
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const build = (words, lyricsText, song) => buildSongMap({ words, lyricsText, ...song, audio: "x.mp3", relistened: [] });
const lettersOf = (map) =>
  map.lines
    .filter((l) => l.kind === "letter")
    .map((l) => l.letter)
    .join("");
const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const content = [];
const expect = (name, ok, detail) => {
  content.push(ok);
  if (!ok || verbose) console.log(`${ok ? "ok  " : "SAI "} ${name}${ok ? "" : `: ${detail}`}`);
};
const fixture = (id) => {
  const dir = path.join(fixtures, id);
  return build(wordsOf(json(path.join(dir, "transcript.json"))), fs.readFileSync(path.join(dir, "lyrics.txt"), "utf8"), json(path.join(dir, "song.json")));
};
{
  // a chorus of letter lines written once, sung four times more
  const { map } = fixture("zoomies-theme");
  const got = lettersOf(map);
  const recites = map.lines.filter((l) => l.kind === "recite").length;
  const want = "ABCDEFGHIABCJKLMNOPQABCRSTUVWXABCYZABC";
  expect("zoomies-theme: 38 câu chữ đúng thứ tự, 1 câu đọc tên chữ", got === want && recites === 1, `${got.length} câu ${got}, ${recites} câu đọc`);
}
{
  const { map } = fixture("zoomies-song");
  expect("zoomies-song: 26 câu chữ A–Z", lettersOf(map) === AZ, lettersOf(map));
}
const base = path.join(srcRoot, "zoomies-sing-it");
if (fs.existsSync(path.join(base, "transcript.json"))) {
  const words = wordsOf(json(path.join(base, "transcript.json")));
  const lyrics = fs.readFileSync(path.join(base, "lyrics.txt"), "utf8");
  const hand = json(path.join(root, "src/formats/song/songs/zoomies-sing-it.json"));
  const song = { bpm: hand.bpm, firstBeatSec: hand.firstBeatSec, endSec: hand.endSec };
  {
    // the audio played twice, the lyrics written once: every line twice, and the report says so
    const shift = Math.round((hand.endSec + 0.5) / (60 / hand.bpm)) * (60 / hand.bpm);
    const twice = [...words, ...words.map((w) => ({ ...w, start: w.start + shift, end: w.end + shift }))];
    const { map, notes } = build(twice, lyrics, { ...song, endSec: hand.endSec + shift });
    const again = notes.filter((n) => n.kind === "again").length;
    expect(
      "bài phát hai lần, lời viết một lần: 52 câu chữ A–Z hai lượt, có ghi chú",
      lettersOf(map) === AZ + AZ && again > 0,
      `${lettersOf(map)}, ${again} ghi chú`,
    );
  }
  {
    // the transcript has a hole (30–60 s): its lines are placed as guesses to be heard again, never dropped silently
    const { map, notes, gaps } = build(
      words.filter((w) => w.start < 30 || w.start >= 60),
      lyrics,
      song,
    );
    const lost = [...AZ].filter((c) => !lettersOf(map).includes(c) && !notes.some((n) => n.msg.includes(`"${c}, ${c},`)));
    const guessed = map.lines.filter((l) => l.status === "guess").length;
    expect(
      "bản ghi có lỗ 30–60 s: các câu ở đó được đặt đoán (và nghe lại), không câu nào mất lặng lẽ",
      !lost.length && guessed > 0 && gaps.length > 0,
      `mất ${lost.join("") || "-"}, ${guessed} câu đoán, ${gaps.length} đoạn nghe lại`,
    );
  }
  {
    // lyrics of another song: nothing placed by guess, and a note
    const { map, notes } = build(words, "A is for alligator snapping\nB is for butterfly flapping\nC is for crocodile napping", song);
    expect(
      "lời của bài khác: không đặt câu đoán, có ghi chú",
      map.lines.every((l) => l.status !== "guess") && notes.some((n) => n.msg.includes("có đúng là của bài này")),
      lettersOf(map),
    );
  }
}
const bad = content.filter((x) => !x).length;
console.log(`Nội dung: ${content.length - bad}/${content.length} đúng`);
process.exit(failed || bad ? 1 : 0);
