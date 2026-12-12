import { describe, expect, test } from "vitest";
import { poseAt, still, type Sched } from "../src/engine/poses";

const S: Sched = [
  [0, "stand"],
  [4, "spin"],
];

describe("Look.since", () => {
  test("poseAt reports the beats since the current pose began", () => {
    expect(poseAt(S, 5.5)).toEqual({ pose: "spin", prev: "stand", fade: 1, since: 1.5, prevLen: 4 });
    expect(poseAt(S, 2).since).toBe(2);
    expect(poseAt(S, 2).prevLen).toBeUndefined();
  });
  test("a still look has no since", () => {
    expect(still("stand").since).toBeUndefined();
  });
});
