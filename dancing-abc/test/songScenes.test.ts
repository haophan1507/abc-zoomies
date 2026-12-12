import { describe, expect, test } from "vitest";
import { SCENES } from "../src/engine/scenes/registry";
import { CHOREOS, type ShotKind } from "../src/engine/song/choreo";
import { planShots, validateSong } from "../src/engine/song/plan";
import { SETS } from "../src/sets/registry";
import { PAIRINGS } from "../src/songs/registry";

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
});
