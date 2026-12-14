import { describe, expect, test } from "vitest";
import { SCENES } from "../src/formats/song/scenes/registry";
import { CHOREOS, type ShotKind } from "../src/formats/song/choreo";
import { cardsAt, CHORUS_MARKS, COUNT_CAST, countMarks, partyMarks } from "../src/formats/song/scenes/zoomMarks";
import { planShots, songDurationFrames, validateSong } from "../src/formats/song/plan";
import { planStrip } from "../src/formats/song/strip";
import { SETS } from "../src/sets/registry";
import { PAIRINGS } from "../src/formats/song/songs/registry";

const KINDS: ShotKind[] = ["intro", "recite", "letter", "group", "finale"];

describe("scene registry and pairings", () => {
  test("every scene named by every choreography is registered", () => {
    for (const c of Object.values(CHOREOS)) for (const k of KINDS) for (const name of c[k]) expect(SCENES[k][name], `${c.id}.${k}.${name}`).toBeTypeOf("function");
  });
  test("every registered scene is used by some choreography", () => {
    for (const k of KINDS) for (const name of Object.keys(SCENES[k])) expect(Object.values(CHOREOS).some((c) => c[k].includes(name)), `${k}.${name}`).toBe(true);
  });
  test("every pairing resolves and its song is valid", () => {
    for (const p of PAIRINGS) {
      expect(SETS.some((s) => s.id === p.set)).toBe(true);
      expect(CHOREOS[p.choreo]).toBeDefined();
      expect(validateSong(p.map).errors).toEqual([]);
    }
  });
  test("mix rotates three letter scenes across the sample song's choruses and alternates group scenes", () => {
    const s = planShots(PAIRINGS[0].map, CHOREOS.mix);
    expect(new Set(s.filter((x) => x.kind === "letter" && x.letter === 0).map((x) => x.scene)).size).toBe(3);
    expect(new Set(s.filter((x) => x.kind === "group").map((x) => x.scene))).toEqual(new Set(["row", "wave"]));
    const scenes = s.filter((x) => x.kind === "letter").map((x) => x.scene);
    expect(scenes.some((x, k) => k > 0 && x === scenes[k - 1])).toBe(false); // neighbours never look the same
  });
  test("sample song plans: recital first with a title banner, 15 chorus letter shots, finale last", () => {
    const s = planShots(PAIRINGS[0].map, CHOREOS.classic);
    expect(s[0]).toMatchObject({ kind: "recite", titleBanner: true });
    expect(s[0].beats).toBeCloseTo(32, 0); // recital + count-in
    expect(s.filter((x) => x.kind === "letter" && x.letter! < 3)).toHaveLength(15);
    expect(s.filter((x) => x.kind === "group").every((x) => x.ids.slice(-3).join() === "0,1,2" || x.status === "guess")).toBe(true);
    expect(s.at(-1)!.kind).toBe("finale");
  });
  test("the long song is staged by zoom: choruses preview their verse", () => {
    const p = PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!;
    expect(p.choreo).toBe("zoom");
    const g = planShots(p.map, CHOREOS.zoom).filter((s) => s.kind === "group");
    expect(g.map((s) => s.ids.length)).toEqual([8, 8, 8, 8, 8, 8]);
    expect(g[0].ids).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(g[2].ids[0]).toBe(16); // Q
    expect(g[3].card).toBe("One more time!");
    expect(g.every((s) => s.scene === "zoomChorus")).toBe(true);
  });
  test("letters come in a different way on the second round", () => {
    const s = planShots(PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!.map, CHOREOS.zoom).filter((x) => x.kind === "letter");
    for (let i = 0; i < 26; i++) {
      const [a, b] = s.filter((x) => x.letter === i);
      expect([a.round, b.round]).toEqual([0, 1]);
      expect(a.scene, String.fromCharCode(65 + i)).not.toBe(b.scene);
    }
  });
  test("the strip: a repeated letter hops again, a zoom chorus sends a wave along it and keeps it on screen", () => {
    const shots = planShots(PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!.map, CHOREOS.zoom);
    const plan = planStrip(shots, CHOREOS.zoom);
    expect(plan.again).toHaveLength(26);
    const a2 = shots.filter((x) => x.kind === "letter" && x.letter === 0)[1];
    expect(plan.again![0]).toEqual({ i: 0, from: a2.start, to: a2.start + a2.beats });
    expect(plan.waves).toHaveLength(6);
    expect(plan.waves![0].from).toBeCloseTo(shots[1].start + 8, 3);
    expect(plan.hide).toEqual([]);
    expect(plan.doneAt[0]).toBeCloseTo(shots[2].start + shots[2].beats, 3);
  });
  test("the strip of an old song is planned as before", () => {
    const plan = planStrip(planShots(PAIRINGS[0].map, CHOREOS.mix), CHOREOS.mix);
    expect(plan.again).toEqual([]);
    expect(plan.waves).toEqual([]);
  });
  test("the long song opens on a countdown and ends on one long finale that knows when to say goodbye and when to zoom", () => {
    const p = PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!;
    const s = planShots(p.map, CHOREOS.zoom);
    expect(s[0]).toMatchObject({ kind: "intro", scene: "countdown" });
    expect(s[0].beats).toBeCloseTo(12, 1);
    const f = s.at(-1)!;
    expect(f).toMatchObject({ kind: "finale", scene: "zoomParty" });
    expect(f.beats).toBeGreaterThan(36);
    expect(f.cues!.goodbye).toBeCloseTo(28, 0);
    expect(f.cues!.zoom).toBeCloseTo(36, 0);
    expect(songDurationFrames(p.map, 30) / 30).toBeGreaterThan(p.map.endSec + 2.4);
  });
  test("countdown marks: 3, 2, 1 on the last beats, go just before the first line", () => {
    expect(countMarks(12)).toEqual({ title: true, ready: 8, counts: [8.2, 9.2, 10.2], go: 11.2 });
    expect(countMarks(5).title).toBe(false);
    expect(countMarks(5).counts[0]).toBeGreaterThan(0);
  });
  test("party marks: the goodbye and the dash come from the line's cues, with fallbacks", () => {
    expect(partyMarks({ beats: 37, cues: { goodbye: 28, zoom: 36 } })).toEqual({ goodbye: 28, zoom: 36 });
    expect(partyMarks({ beats: 20, goodbyeAt: 9 })).toEqual({ goodbye: 9, zoom: 19 });
    expect(partyMarks({ beats: 10 })).toEqual({ goodbye: 4, zoom: 9 });
  });
  test("a line's card pops in before its line starts, during the fill", () => {
    const shots = planShots(PAIRINGS.find((x) => x.song === "zoomies-sing-it-x2")!.map, CHOREOS.zoom);
    const g = shots.filter((x) => x.card)[0];
    expect(cardsAt(shots, g.start - 0.3)).toEqual([{ id: g.id, text: "One more time!", t: expect.closeTo(-0.3, 5) }]);
    expect(cardsAt(shots, g.start - 2)).toEqual([]);
    expect(cardsAt(shots, g.start + 2)).toHaveLength(1);
    expect(cardsAt(shots, g.start + 6)).toEqual([]);
  });
  test("zoom chorus marks: the two zooms are a beat apart, and A, B, C pop whatever verse comes next", () => {
    expect(CHORUS_MARKS.dash).toEqual([0.3, 1.3]);
    expect(CHORUS_MARKS.dash[1] + CHORUS_MARKS.dashLen).toBeLessThanOrEqual(CHORUS_MARKS.pop[0]);
    expect(CHORUS_MARKS.lead).toEqual([0, 1, 2]);
  });
  test("the countdown puts A, B, C on the start line", () => {
    expect(COUNT_CAST).toEqual(["A", "B", "C"]);
  });
});
