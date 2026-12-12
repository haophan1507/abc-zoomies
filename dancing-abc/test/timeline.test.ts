import { describe, expect, test } from "vitest";
import { DEFAULT_GROUPS, activeAt, defaultCues, musicCutWarning, timedDurationFrames, validateCues } from "../src/engine/timeline";

describe("timeline", () => {
  test("defaultCues reproduces Zoomies", () => {
    const c = defaultCues();
    expect(c.intro).toEqual({ start: 0, beats: 8 });
    expect(c.groups.map((g) => g.start)).toEqual([8, 52, 104, 144]);
    expect(c.letters[0]).toEqual({ start: 24, beats: 4 });
    expect(c.letters[7].start).toBe(68);
    expect(c.letters[20].start).toBe(136);
    expect(c.letters[25].start).toBe(172);
    expect(c.finale).toEqual({ start: 176, beats: 22 });
  });
  test("silent duration matches old ZoomiesABC (3600 frames)", () =>
    expect(timedDurationFrames(defaultCues(), 100, 0.603, 30)).toBe(3600));
  test("default cues are valid", () => expect(validateCues(defaultCues(), DEFAULT_GROUPS)).toEqual([]));
  test("overlap and order errors", () => {
    const c = defaultCues();
    c.letters[1] = { start: 25, beats: 4 };
    expect(validateCues(c, DEFAULT_GROUPS).join()).toMatch(/B.*A|overlap/i);
  });
  test("too short segments rejected", () => {
    const c = defaultCues();
    c.letters[3].beats = 1.5;
    expect(validateCues(c, DEFAULT_GROUPS)).not.toEqual([]);
  });
  test("gaps are allowed", () => {
    const c = defaultCues();
    c.finale.start += 8;
    expect(validateCues(c, DEFAULT_GROUPS)).toEqual([]);
  });
  test("music shorter than cues warns", () => {
    expect(musicCutWarning(defaultCues(), 100, 0.603, 100)).toMatch(/finale|kết/i);
    expect(musicCutWarning(defaultCues(), 100, 0.603, 125)).toBeNull();
  });
  test("music ending mid-alphabet names the cut letters and finale", () => {
    const m = musicCutWarning(defaultCues(), 100, 0.603, 82);
    expect(m).toMatch(/T\u2013V/); // T ends at beat 136 > musicBeat 135.7
    expect(m).toMatch(/W\u2013Z/);
    expect(m).toMatch(/finale/);
    expect(m).not.toMatch(/\bS\b/);
  });
  test("activeAt windows match old ZoomiesABC", () => {
    expect(activeAt(defaultCues(), 23.4, DEFAULT_GROUPS).some((a) => a.kind === "letter")).toBe(false);
    expect(activeAt(defaultCues(), 27.9, DEFAULT_GROUPS).some((a) => a.kind === "letter" && a.index === 0)).toBe(false);
  });
  test("activeAt gives t/len", () =>
    expect(activeAt(defaultCues(), 137, DEFAULT_GROUPS)).toContainEqual({ kind: "letter", index: 20, t: 1, len: 4 }));
  test("intro has no lower bound, finale no upper bound", () => {
    expect(activeAt(defaultCues(), -1, DEFAULT_GROUPS)).toContainEqual({ kind: "intro", index: 0, t: -1, len: 8 });
    expect(activeAt(defaultCues(), 8, DEFAULT_GROUPS).some((a) => a.kind === "intro")).toBe(false);
    expect(activeAt(defaultCues(), 500, DEFAULT_GROUPS).some((a) => a.kind === "finale")).toBe(true);
  });
  test("group window is [start, start+beats)", () => {
    expect(activeAt(defaultCues(), 8, DEFAULT_GROUPS).some((a) => a.kind === "group" && a.index === 0)).toBe(true);
    expect(activeAt(defaultCues(), 24, DEFAULT_GROUPS).some((a) => a.kind === "group")).toBe(false);
  });
});
