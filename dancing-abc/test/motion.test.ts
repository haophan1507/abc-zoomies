import { describe, expect, test } from "vitest";
import { DROP_TOTAL, FALL, LEAVE_T, REST, SPARKLE_AT, drop, idle, leave } from "../src/engine/motion";
import { POSES, XF, poseAt, still } from "../src/engine/poses";

describe("motion helpers", () => {
  test("drop starts at full fall height and lands on the floor", () => {
    expect(drop(0, 950).h).toBe(950);
    expect(drop(FALL + 0.05, 950).h).toBe(0);
    expect(drop(FALL + 0.05, 950).sy).toBeLessThan(1);
    expect(drop(DROP_TOTAL + 1, 950)).toEqual(REST);
  });

  test("leave shrinks to nothing by LEAVE_T", () => {
    expect(leave(LEAVE_T, 260).scale).toBeCloseTo(0);
    expect(SPARKLE_AT).toBeGreaterThan(0);
    expect(SPARKLE_AT).toBeLessThan(LEAVE_T);
  });

  test("idle at beat 0 has no bob", () => {
    expect(idle(0, 10).h).toBe(0);
  });
});

describe("pose helpers", () => {
  test("POSES lists the six poses", () => {
    expect([...POSES]).toEqual(["stand", "wave", "jump", "lean", "spin", "action"]);
  });

  test("poseAt cross-fades from the previous pose", () => {
    expect(XF).toBe(0.2);
    const look = poseAt([[-9, "jump"], [0.45, "stand"]], 0.55);
    expect(look.pose).toBe("stand");
    expect(look.prev).toBe("jump");
    expect(look.fade).toBeCloseTo(0.5);
  });

  test("still returns a fully settled pose", () => {
    expect(still("wave")).toEqual({ pose: "wave", prev: "wave", fade: 1 });
  });
});
