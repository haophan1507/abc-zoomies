import { describe, expect, test } from "vitest";
import { CHOREOS, type Choreo } from "../src/formats/song/choreo";
import { firstDoneBeat, planShots, secOf, shotsAt, songDurationFrames, validateSong } from "../src/formats/song/plan";
import { PAIRINGS } from "../src/formats/song/songs/registry";
import { songMapSchema, type SongLine, type SongMap } from "../src/formats/song/types";

// 120 BPM, first beat at 0: one beat = 0.5 s
const L = (start: number, letter: string, word = "w"): SongLine => ({ kind: "letter", start, letter, word, text: `${letter} is for ${word}` });
const G = (start: number): SongLine => ({ kind: "group", start, text: "dance" });
const mk = (lines: SongLine[], endSec: number): SongMap => ({ audio: "a.mp3", bpm: 120, firstBeatSec: 0, endSec, lines });

describe("song plan", () => {
  test("repeated letters each get their own shot", () => {
    const s = planShots(mk([L(0, "A"), L(4, "B"), L(8, "A"), G(12)], 24), CHOREOS.classic);
    expect(s.filter((x) => x.kind === "letter").map((x) => x.letter)).toEqual([0, 1, 0]);
  });
  test("group takes the letters sung just before it", () => {
    const s = planShots(mk([L(0, "A"), L(4, "B"), G(8), L(12, "D"), G(16), G(20)], 30), CHOREOS.classic);
    expect(s[2]).toMatchObject({ kind: "group", ids: [0, 1], start: 16, beats: 8 });
    expect(s[4]).toMatchObject({ kind: "group", ids: [3] });
  });
  test("last group becomes the finale with all 26 and an early goodbye when short", () => {
    const s = planShots(mk([L(0, "A"), G(4)], 8), CHOREOS.classic);
    expect(s.at(-1)).toMatchObject({ kind: "finale", beats: 8, goodbyeAt: 3.2 });
    expect(s.at(-1)!.ids).toHaveLength(26);
  });
  test("long finale says goodbye 3.1 beats before the end", () =>
    expect(planShots(mk([L(0, "A"), G(4)], 16), CHOREOS.classic).at(-1)!.goodbyeAt).toBeCloseTo(24 - 3.1));
  test("a chorus in the middle is never the finale when the song ends on letter lines", () => {
    const s = planShots(mk([L(0, "A"), L(4, "B"), G(8), L(12, "Y"), L(16, "Z")], 24), CHOREOS.classic);
    expect(s.map((x) => x.kind)).toEqual(["letter", "letter", "group", "letter", "letter"]);
    expect(s.at(-1)!.goodbyeAt).toBeDefined();
    expect(shotsAt(s, 40).map((x) => x.shot.kind)).toEqual(["letter"]);
  });
  test("a short last shout that melts into the last letter leaves no finale behind", () => {
    const s = planShots(mk([L(0, "A"), G(4), L(8, "Z"), G(11.5)], 12), CHOREOS.classic);
    expect(s.map((x) => x.kind)).toEqual(["letter", "group", "letter"]);
  });
  test("a hand-edited status passes the schema", () =>
    expect(songMapSchema.safeParse(mk([{ ...L(0, "A"), status: "edited" } as SongLine, G(4)], 8)).success).toBe(true));
  test("song ending on a letter line still says goodbye", () => {
    const s = planShots(mk([L(0, "A"), L(4, "B")], 8), CHOREOS.classic);
    expect(s.at(-1)).toMatchObject({ kind: "letter", goodbyeAt: 4 });
  });
  test("group shorter than 4 beats merges into the line before", () => {
    const s = planShots(mk([L(0, "A"), G(4), L(5, "B"), G(9)], 20), CHOREOS.classic);
    expect(s.map((x) => x.kind)).toEqual(["letter", "letter", "finale"]);
    expect(s[0].beats).toBe(10);
  });
  test("short group at the very top merges into the line after", () => {
    const s = planShots(mk([G(0), L(1, "A"), G(5)], 12), CHOREOS.classic);
    expect(s[0]).toMatchObject({ kind: "letter", start: 0, beats: 10 });
  });
  test("no room before the first line -> title banner on it; room -> intro shot", () => {
    expect(planShots(mk([L(0.2, "A"), G(4)], 12), CHOREOS.classic)[0].titleBanner).toBe(true);
    const s = planShots(mk([L(3, "A"), G(7)], 15), CHOREOS.classic);
    expect(s[0]).toMatchObject({ kind: "intro", start: 0, beats: 6 });
    expect(s[1].titleBanner).toBeUndefined();
  });
  test("recite carries per-letter call beats", () => {
    const rec: SongLine = { kind: "recite", start: 1, letters: [{ letter: "A", at: 1 }, { letter: "B", at: 1.5 }] };
    const s = planShots(mk([rec, L(6, "A"), G(10)], 20), CHOREOS.classic);
    expect(s[0]).toMatchObject({ kind: "recite", ids: expect.arrayContaining([0, 25]), calls: [{ i: 0, at: 0 }, { i: 1, at: 1 }] });
  });
  test("a tag line right after the recital extends the recital", () => {
    const rec: SongLine = { kind: "recite", start: 0, letters: [{ letter: "A", at: 0 }] };
    const s = planShots(mk([rec, G(4), L(8, "A"), G(12)], 20), CHOREOS.classic);
    expect(s.map((x) => x.kind)).toEqual(["recite", "letter", "finale"]);
    expect(s[0].beats).toBe(16);
  });
  test("song with no recital and no group line still plans", () => {
    const s = planShots(mk([L(0, "A"), L(4, "B")], 8), CHOREOS.classic);
    expect(s).toHaveLength(2);
    expect(s[0].titleBanner).toBe(true);
  });
  test("scene choice is deterministic, rotates for a repeated letter, and honours line.scene", () => {
    const ch: Choreo = { ...CHOREOS.classic, id: "t", letter: ["drop", "slide", "pop"] };
    const m = mk([L(0, "A"), L(4, "A"), { ...L(8, "A"), scene: "pop" } as SongLine, G(12)], 24);
    const a = planShots(m, ch).map((x) => x.scene);
    expect(a).toEqual(planShots(m, ch).map((x) => x.scene));
    expect(a[0]).not.toBe(a[1]);
    expect(a[2]).toBe("pop");
  });
  test("changing bpm keeps every shot at the same second", () => {
    const m = mk([L(0, "A"), L(4, "B"), G(8)], 20);
    const secs = (x: SongMap) => planShots(x, CHOREOS.classic).map((s) => secOf(x, s.start));
    expect(secs({ ...m, bpm: 60 })).toEqual(secs(m));
  });
  test("guess status travels to the shot", () =>
    expect(planShots(mk([{ ...L(0, "A"), status: "guess" } as SongLine, G(4)], 12), CHOREOS.classic)[0].status).toBe("guess"));
  test("validateSong: short letter line is an error, missing letters are listed", () => {
    const v = validateSong(mk([L(0, "A"), L(0.5, "B"), G(4)], 12));
    expect(v.errors.join()).toMatch(/A/);
    expect(v.missing).toContain("Z");
    expect(v.missing).not.toContain("B");
  });
  test("shotsAt: a letter shows half a beat early; finale never ends", () => {
    const s = planShots(mk([G(0), L(4, "A"), G(8)], 16), CHOREOS.classic);
    expect(shotsAt(s, 7.6).some((x) => x.shot.kind === "letter")).toBe(true);
    expect(shotsAt(s, 999).some((x) => x.shot.kind === "finale")).toBe(true);
  });
  test("firstDoneBeat: end of the first letter line of each letter", () =>
    expect(firstDoneBeat(planShots(mk([L(0, "A"), L(4, "A"), G(8)], 16), CHOREOS.classic))[0]).toBe(8));
});

describe("zoom additions: upcoming groups, cues, card, round, tail", () => {
  const mk = (lines: SongLine[], extra: Partial<SongMap> = {}): SongMap => ({ audio: "", bpm: 60, firstBeatSec: 0, endSec: 60, lines, ...extra });
  const L = (letter: string, start: number, extra = {}) => ({ kind: "letter" as const, letter, start, text: "", ...extra });
  const G = (start: number, extra = {}) => ({ kind: "group" as const, start, text: "", ...extra });

  test("upcoming: a group takes the letters sung after it, up to the next group", () => {
    const s = planShots(mk([G(0), L("A", 8), L("B", 12), G(16), L("C", 24), G(28)]), { ...CHOREOS.classic, groupIds: "upcoming" });
    expect(s.filter((x) => x.kind === "group").map((x) => x.ids)).toEqual([[0, 1], [2]]);
  });
  test("upcoming: a group with no letter line after it takes all 26", () => {
    const s = planShots(mk([L("A", 0), G(4), G(12), L("B", 20)]), { ...CHOREOS.classic, groupIds: "upcoming" });
    expect(s[1].ids).toHaveLength(26);
  });
  test("upcoming: groupMax keeps the first letters of a long verse", () => {
    const s = planShots(mk([G(0), L("A", 8), L("B", 12), L("C", 16), G(20)]), { ...CHOREOS.classic, groupIds: "upcoming", groupMax: 2 });
    expect(s[0].ids).toEqual([0, 1]);
  });
  test("sung stays the default", () => {
    expect(planShots(mk([L("A", 0), G(4), L("B", 12)]), CHOREOS.classic)[1].ids).toEqual([0]);
  });
  test("cues become beats from the shot start; card and round ride along", () => {
    const s = planShots(mk([G(0, { card: "One more time!" }), L("A", 8, { cues: { pose: 11 } }), L("A", 12), G(16)], { bpm: 120 }), CHOREOS.classic);
    expect(s[0].card).toBe("One more time!");
    expect(s[1].cues).toEqual({ pose: 6 });
    expect([s[1].round, s[2].round]).toEqual([0, 1]);
  });
  test("tailSec sets the picture after the audio; 0.5 s without it", () => {
    expect(songDurationFrames(mk([], { endSec: 10 }), 30)).toBe(315);
    expect(songDurationFrames(mk([], { endSec: 10, tailSec: 2.5 }), 30)).toBe(375);
  });
  test("an old map plans exactly as before", () => {
    const s = planShots(PAIRINGS[0].map, CHOREOS.mix);
    expect(s.every((x) => x.cues === undefined && x.card === undefined)).toBe(true);
  });
});
