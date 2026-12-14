import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
// @ts-expect-error plain .mjs helper shared by the scripts
import { flagsOf, resolveScript, root } from "../scripts/lib/args.mjs";
import { FORMAT_CLIS, cliById } from "../src/formats/cli";
import type { Flags, SetInfo } from "../src/formats/cliTypes";
import { FORMATS } from "../src/formats/registry";
import { PAIRINGS } from "../src/formats/song/songs/registry";

const flags = (argv: string[], valued: string[] = ["--choreo"]): Flags => flagsOf(argv, valued);
const NEON: SetInfo = { id: "neon", words: null, places: [] };

describe("the command-line side of every format", () => {
  test("each format has one, under the same id", () => expect(FORMAT_CLIS.map((c) => c.id)).toEqual(FORMATS.map((f) => f.id)));
  test.each(FORMAT_CLIS.map((c) => [c.id, c] as const))("%s: its script folder exists, its flags are --names", (_id, c) => {
    expect(fs.statSync(path.join(root, c.scriptsDir)).isDirectory()).toBe(true);
    for (const f of [...c.flags, ...(c.prepare?.flags ?? [])]) expect(f.name).toMatch(/^--[a-z-]+$/);
    if (c.prepare) expect(fs.existsSync(path.join(root, c.prepare.script))).toBe(true);
  });
  test("an unknown format says which ones exist", () => expect(() => cliById("nope")).toThrow(/nope.*song/s));
});

describe("song on the command line", () => {
  const song = cliById("song");
  const map = PAIRINGS[0].map;
  const missing = { ...map, lines: map.lines.filter((l) => !(l.kind === "letter" && l.letter === "Q")) };
  test("the choreography: --choreo, else the pairing's, else mix", () => {
    expect(song.defaultOptions("zoomies-sing-it-x2", "zoomies", flags([]))).toEqual({ choreo: "zoom" });
    expect(song.defaultOptions("zoomies-sing-it-x2", "zoomies", flags(["--choreo", "classic"]))).toEqual({ choreo: "classic" });
    expect(song.defaultOptions("zoomies-song", "neon", flags([]))).toEqual({ choreo: "mix" });
    expect(song.defaultOptions("no-such-song", "zoomies", flags([]))).toEqual({ choreo: "mix" });
  });
  test("a map that misses a letter: a draft is warned, a full render refused unless --allow-missing", () => {
    const draft = song.gate({ script: missing, scriptId: "x", set: NEON, draft: true, flags: flags([]) });
    expect(draft.ok).toBe(true);
    expect(draft.messages.join("\n")).toMatch(/Cảnh báo.*Q/);
    expect(song.gate({ script: missing, scriptId: "x", set: NEON, draft: false, flags: flags([]) }).ok).toBe(false);
    expect(song.gate({ script: missing, scriptId: "x", set: NEON, draft: false, flags: flags(["--allow-missing"]) }).ok).toBe(true);
  });
  test("an unknown choreography is refused, naming the ones that exist", () => {
    const g = song.gate({ script: map, scriptId: "x", set: NEON, draft: true, flags: flags(["--choreo", "nope"]) });
    expect(g.ok).toBe(false);
    expect(g.messages.join("\n")).toMatch(/nope.*classic.*mix/s);
  });
  test("a picture set drawn for other words is pointed out", () => {
    const g = song.gate({ script: map, scriptId: "x", set: { id: "pics", words: Array.from({ length: 26 }, () => "zzz"), places: [] }, draft: true, flags: flags([]) });
    expect(g.ok).toBe(true);
    expect(g.messages.join("\n")).toMatch(/pics/);
  });
  test("a healthy map with a code-drawn set passes without a word", () =>
    expect(song.gate({ script: PAIRINGS[2].map, scriptId: "x", set: NEON, draft: false, flags: flags([]) })).toEqual({ ok: true, messages: [] }));
  test("the song id of the prepare step comes from --id or the file name", () => {
    expect(song.prepare!.scriptId(["/x/ABC Zoomies_Theme (v2).mp3"], flags([], ["--id"]))).toBe("abc-zoomies-theme-v2");
    expect(song.prepare!.scriptId(["/x/a.mp3"], flags(["--id", "My Song"], ["--id"]))).toBe("my-song");
    expect(song.prepare!.scriptId([], flags([], ["--id"]))).toBeNull();
  });
});

describe("finding a script", () => {
  const song = cliById("song");
  test("by its name in the format's folder", () => {
    const r = resolveScript(song, "zoomies-theme");
    expect(r.scriptId).toBe("zoomies-theme");
    expect(r.script.bpm).toBeGreaterThan(0);
  });
  test("by the path of a JSON file anywhere", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "script-")), "My Quiz.json");
    fs.writeFileSync(file, JSON.stringify({ hello: 1 }));
    expect(resolveScript(song, file)).toEqual({ scriptId: "my-quiz", script: { hello: 1 } });
  });
  test("a name with no file says where it looked", () => expect(() => resolveScript(song, "nope")).toThrow(/nope.*src\/formats\/song\/songs/s));
  test("a file that is not JSON says so", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "script-")), "bad.json");
    fs.writeFileSync(file, "{ nope");
    expect(() => resolveScript(song, file)).toThrow(/bad\.json/);
  });
});
