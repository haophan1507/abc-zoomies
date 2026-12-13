import { describe, expect, test } from "vitest";
import { actState, actTiming, followers, type Entrance } from "../src/engine/scenes/actPlan";
import { zoomies } from "../src/sets/zoomies/set";

const near = (v: number) => expect.closeTo(v, 5);
const ENTRANCES: Entrance[] = ["drop", "run", "pop"];

describe("act letter timing", () => {
  test("timing of a normal 4-beat line", () => expect(actTiming(4)).toEqual({ actAt: near(2.2), poseAt: near(2.2), exitAt: near(3.6), actLen: near(1.4) }));
  test("cues move the action and the pose change", () => {
    expect(actTiming(4, { pose: 3.3 })).toMatchObject({ actAt: near(2.2), poseAt: 3.3 });
    expect(actTiming(12, { act: 4.6 })).toMatchObject({ actAt: 4.6, poseAt: 4.6, exitAt: near(11.6), actLen: near(7) });
  });
  test.each([2, 2.5, 3])("a %d-beat line still has a positive action window", (len) => {
    const t = actTiming(len);
    expect(t.actAt).toBeGreaterThan(0);
    expect(t.actLen).toBeGreaterThan(0.3);
    expect(t.exitAt).toBeGreaterThan(t.actAt);
  });
  test("followers are the two letters before, wrapping", () => {
    expect(followers(2)).toEqual([0, 1]);
    expect(followers(0)).toEqual([24, 25]);
    expect(followers(1)).toEqual([25, 0]);
  });
});

describe("act letter state", () => {
  const finite = (len: number, move: Parameters<typeof actState>[0], entrance: Entrance) => {
    for (let b = -0.5; b <= len + 0.35; b += 0.05) {
      const s = actState(move, entrance, b, len);
      for (const v of [s.x, s.m.h, s.m.sx, s.m.sy, s.m.scale, s.rot, s.spin, s.shake]) expect(Number.isFinite(v), `b=${b}`).toBe(true);
      expect(s.m.sx).toBeGreaterThan(0); // never mirrored
    }
  };
  test.each(ENTRANCES)("every Zoomies move stays finite through a 4-beat line (%s)", (e) => {
    for (const l of zoomies.letters) finite(4, l.move!, e);
  });
  test.each([2, 2.5, 3, 8, 12])("a %d-beat line stays finite, with and without a move", (len) => {
    for (const e of ENTRANCES) {
      finite(len, { kind: "bounce" }, e);
      finite(len, { kind: "run", dir: -1 }, e);
      finite(len, null, e);
    }
  });
  test("it waves at the letter name, takes the action pose when the action is sung, and does its move", () => {
    const m = { kind: "bounce" as const };
    expect(actState(m, "drop", 1, 4).pose.pose).toBe("wave");
    expect(actState(m, "drop", 2.6, 4).pose.pose).toBe("action");
    expect(Math.max(...[2.4, 2.6, 2.8, 3.0, 3.2].map((b) => actState(m, "drop", b, 4).m.h))).toBeGreaterThan(60);
  });
  test("a pose cue holds the action pose back (the egg hatches on the third crack)", () => {
    expect(actState({ kind: "shake" }, "drop", 2.8, 4, { pose: 3.3 }).pose.pose).not.toBe("action");
    expect(actState({ kind: "shake" }, "drop", 3.5, 4, { pose: 3.3 }).pose.pose).toBe("action");
  });
  test("a runner is off the frame at the end and does not spring away", () => {
    const s = actState({ kind: "run", dir: -1 }, "drop", 3.7, 4);
    expect(s.x).toBeLessThan(-300);
    expect(s.m.scale).toBe(1);
  });
  test("other letters spring away at the end", () => expect(actState({ kind: "reach" }, "drop", 4.15, 4).m.scale).toBeLessThan(0.5));
  test("a set with no move dances through its line instead", () => {
    const poses = new Set([2.1, 2.6, 3.1, 3.5].map((b) => actState(null, "drop", b, 4).pose.pose));
    expect(poses.size).toBeGreaterThan(1);
    expect(actState(null, "drop", 3, 4).x).toBe(960);
  });
  test("each entrance arrives on its spot by the first letter name", () => {
    for (const e of ENTRANCES) {
      const s = actState({ kind: "reach" }, e, 0.8, 4);
      expect(Math.abs(s.x - 960)).toBeLessThan(2);
      expect(s.m.h).toBeLessThan(20);
    }
    expect(actState({ kind: "reach" }, "run", -0.4, 4).x).toBeLessThan(400);
    expect(actState({ kind: "reach" }, "drop", -0.4, 4).m.h).toBeGreaterThan(300);
    expect(actState({ kind: "reach" }, "pop", -0.4, 4).m.scale).toBeLessThan(0.3);
  });
});

describe("Zoomies moves", () => {
  test("every letter has a move; runners follow their picture", () => {
    const L = zoomies.letters;
    expect(L.every((l) => l.move)).toBe(true);
    expect([L[3].move, L[21].move, L[25].move, L[19].move].map((m) => [m!.kind, m!.dir])).toEqual([["run", -1], ["run", -1], ["run", 1], ["run", 1]]);
  });
});
