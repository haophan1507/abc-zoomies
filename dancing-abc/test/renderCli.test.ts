// The render and make commands, run for real with arguments that must be refused before any slow step.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { cliById, parseScript } from "../src/formats/cli";
import { FORMATS } from "../src/formats/registry";
import { PAIRINGS } from "../src/formats/song/songs/registry";

const ROOT = path.resolve(import.meta.dirname, "..");
const run = (script: string, args: string[]) => {
  const r = spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(ROOT, "scripts", script), ...args], { encoding: "utf8", timeout: 20000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const tmpJson = (name: string, value: unknown) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "script-")), name);
  fs.writeFileSync(file, JSON.stringify(value));
  return file;
};
const map = PAIRINGS[0].map;

describe("a script is checked against the format before anything else uses it", () => {
  const song = cliById("song");
  test("a good script comes back parsed", () => expect(parseScript(song, map)).toEqual(map));
  test("a bad field is named", () => expect(() => parseScript(song, { ...map, bpm: "fast" })).toThrow(/kịch bản sai.*bpm/s));
  test("render refuses it without a stack trace", () => {
    for (const bad of [{ ...map, bpm: "fast" }, { ...map, lines: "x" }]) {
      const r = run("render.mjs", ["song", tmpJson("bad.json", bad), "--draft"]);
      expect(r.code).toBe(1);
      expect(r.out).toMatch(/kịch bản sai/);
      expect(r.out).not.toMatch(/TypeError|at .*\.mjs/);
    }
  });
});

describe("render refuses what it does not understand", () => {
  test("a second positional argument (the old `<song> <set>` shape)", () => {
    const r = run("render.mjs", ["song", "zoomies-song", "neon"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/neon.*--set/s);
  });
});

describe("make checks everything it can before the slow import", () => {
  const mp3 = tmpJson("tune.mp3", "not really audio");
  test("a lyrics file that does not exist", () => {
    const r = run("make.mjs", ["song", mp3, "--lyrics", "/no/such/lyrics.txt"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/không thấy.*lyrics\.txt/);
    expect(r.out).not.toMatch(/1\/2/);
  });
  test("a source file that does not exist", () => {
    const r = run("make.mjs", ["song", "/no/such/tune.mp3"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/không thấy.*tune\.mp3/);
  });
  test("an unknown choreography", () => {
    const r = run("make.mjs", ["song", mp3, "--choreo", "nope"]);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/nope.*classic/s);
    expect(r.out).not.toMatch(/1\/2/);
  });
});

describe("a format with no healthy script in its library still has its `<format>` composition", () => {
  test.each(FORMATS.map((f) => [f.id, f] as const))("%s: the sample script is valid", (_id, f) => {
    const sample = f.schema.parse(f.sample);
    expect(f.durationFrames(sample, 30)).toBeGreaterThan(0);
  });
});
