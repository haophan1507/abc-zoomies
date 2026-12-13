import { describe, expect, test } from "vitest";
import { moveAt, REST_MOVE, type MoveKind } from "../src/engine/moves";
import { makeSetCtx } from "../src/engine/SetContext";
import { SETS } from "../src/sets/registry";

const KINDS: MoveKind[] = ["reach", "bounce", "tuck", "run", "shake", "spin", "swing", "stomp"];
const samples = (len: number) => Array.from({ length: 200 }, (_, k) => (k / 199) * len);

describe.each(KINDS)("%s", (kind) => {
  test.each([0.6, 1.4, 4, 8])("stays in bounds and finite for a %d-beat action", (len) => {
    for (const u of samples(len)) {
      const o = moveAt({ kind }, u, len);
      for (const v of [o.dx, o.m.h, o.m.sx, o.m.sy, o.m.scale, o.rot, o.spin, o.shake]) expect(Number.isFinite(v)).toBe(true);
      expect(o.m.sx).toBeGreaterThanOrEqual(0.75);
      expect(o.m.sx).toBeLessThanOrEqual(1.25);
      expect(o.m.sy).toBeGreaterThanOrEqual(0.75);
      expect(o.m.sy).toBeLessThanOrEqual(1.25);
      expect(o.m.h).toBeGreaterThanOrEqual(0);
    }
  });
  test("starts from rest", () => expect(moveAt({ kind }, 0, 4)).toMatchObject({ dx: 0, rot: 0, gone: false }));
  test("before the action it rests", () => expect(moveAt({ kind }, -1, 4)).toEqual(REST_MOVE));
});

test.each(KINDS.filter((k) => k !== "run"))("%s is back on its spot, upright, at the end", (kind) => {
  const o = moveAt({ kind }, 4, 4);
  expect(Math.abs(o.dx)).toBeLessThan(1);
  expect(Math.abs(o.rot)).toBeLessThan(0.5);
  expect(Math.abs(o.spin % 360)).toBeLessThan(0.5);
});
test("run leaves the frame on its own side and never comes back", () => {
  expect(moveAt({ kind: "run", dir: -1 }, 4, 4).dx).toBeLessThan(-1300);
  expect(moveAt({ kind: "run", dir: 1 }, 4, 4).dx).toBeGreaterThan(1300);
  expect(moveAt({ kind: "run", dir: 1 }, 5, 4).gone).toBe(true);
});
test("a slow run (tiptoe) still leaves the frame by the end", () => {
  expect(moveAt({ kind: "run", dir: 1, pace: 0.4 }, 1.4, 1.4).dx).toBeGreaterThan(1300);
});
test("run with laps re-enters from the far side, moving the same way", () => {
  const xs = samples(8).map((u) => moveAt({ kind: "run", dir: 1, laps: 2 }, u, 8).dx);
  expect(xs.some((x) => x < -1000)).toBe(true);
  expect(moveAt({ kind: "run", dir: 1, laps: 2 }, 8, 8).dx).toBeGreaterThan(1300);
});
test("a rolling spin travels and returns", () => {
  expect(Math.max(...samples(4).map((u) => moveAt({ kind: "spin", roll: true, dir: 1 }, u, 4).dx))).toBeGreaterThan(300);
});
test("bounce and stomp report their floor contacts", () => {
  expect(moveAt({ kind: "bounce" }, 3.9, 4).hits.length).toBeGreaterThanOrEqual(3);
  expect(moveAt({ kind: "stomp", pace: 0.5 }, 3.9, 4).hits.length).toBeLessThan(moveAt({ kind: "stomp" }, 3.9, 4).hits.length);
});
test("a set that names no moves has none", () => {
  const sticker = SETS.find((s) => s.id === "sticker")!;
  expect(makeSetCtx(sticker).letters.every((l) => l.move === null)).toBe(true);
});
