import { describe, expect, test } from "vitest";
import { parseLedger, record, suggest } from "../src/recipes/ledger";
import { judge, type Recipe } from "../src/recipes/recipe";
import { formatJudgement, formatLedger } from "../src/recipes/report";

const WORDS = Array.from({ length: 26 }, (_, k) => `a${k}`);
const rec = (over: Partial<Recipe> = {}): Recipe => ({
  id: "s1/neon",
  date: "2026-12-14",
  file: "out/s1-neon.mp4",
  song: "s1",
  format: "song-az",
  words: WORDS,
  backdrop: "neon",
  places: [],
  set: "neon",
  choreo: "mix",
  ...over,
});
const withSet = (k: number, set: string) => rec({ id: `o${k}/${set}`, song: `o${k}`, set, backdrop: set, words: WORDS.map((w) => `${w}x${k}`) });
const HINT = { sets: ["pixel", "chalk"], choreos: ["classic"] };

describe("the ledger file", () => {
  test("reads { videos: [...] } and names the file when the shape is wrong", () => {
    expect(parseLedger({ videos: [] })).toEqual([]);
    expect(parseLedger({ videos: [rec()] })).toEqual([rec()]);
    expect(() => parseLedger([])).toThrow(/recipes\.json/);
    expect(() => parseLedger({ videos: [{ id: 1 }] })).toThrow(/recipes\.json/);
    expect(() => parseLedger({ videos: [{ ...rec(), words: ["a"] }] })).toThrow(/recipes\.json/);
  });
  test("exporting a video again replaces its line and moves it last", () => {
    const out = record([rec({ date: "2026-12-01" }), withSet(1, "chalk")], rec({ date: "2026-12-14" }));
    expect(out.map((r) => r.id)).toEqual(["o1/chalk", "s1/neon"]);
    expect(out[1].date).toBe("2026-12-14");
  });
});

describe("what to try next", () => {
  test("sets used in the 5 most recent videos are left out", () =>
    expect(suggest([withSet(1, "neon"), withSet(2, "chalk")], ["chalk", "neon", "pixel"], ["mix", "zoom"])).toEqual({ sets: ["pixel"], choreos: ["zoom"] }));
  test("never used first, then the one used longest ago", () => {
    const ledger = [withSet(0, "neon"), ...[1, 2, 3, 4, 5].map((k) => withSet(k, "chalk"))];
    expect(suggest(ledger, ["chalk", "neon", "pixel"], ["mix"]).sets).toEqual(["pixel", "neon"]);
  });
});

describe("the comparison report", () => {
  const twin = rec({ id: "s1/chalk", set: "chalk", backdrop: "chalk" });
  test("a refused 1080p export names the video it is too close to and how to go on", () => {
    const text = formatJudgement(rec(), judge(rec(), [twin]), true, HINT);
    expect(text).toContain("s1/chalk");
    expect(text).toContain("=");
    expect(text).toContain("≠");
    expect(text).toContain('Từ chối: quá giống "s1/chalk". Thêm --allow-similar nếu vẫn muốn xuất.');
    expect(text).toMatch(/Gợi ý:.*pixel, chalk/);
    expect(text).toContain("thiếu lớp 1 hoặc 2");
  });
  test("a draft is only warned", () => {
    const text = formatJudgement(rec(), judge(rec(), [twin]), false, HINT);
    expect(text).toContain("Cảnh báo");
    expect(text).not.toContain("Từ chối");
  });
  test("too few layers says how many", () => {
    const near = rec({ id: "s2/neon", song: "s2", words: WORDS.map((w) => `${w}z`) });
    expect(formatJudgement(rec(), judge(rec(), [near]), true, HINT)).toContain("chỉ khác 1 lớp");
  });
  test("an accepted video that reuses a recent song says so", () => {
    const same = rec({ id: "s1/zoo", set: "zoo", backdrop: "zoo", choreo: "zoom", words: WORDS.map((w) => `${w}z`) });
    const j = judge(rec(), [same]);
    expect(j.ok).toBe(true);
    expect(formatJudgement(rec(), j, true, HINT)).toContain('bài "s1" đã dùng trong 5 video gần nhất');
  });
  test("nothing to compare with", () => expect(formatJudgement(rec(), judge(rec(), []), true, HINT)).toBe("Sổ công thức chưa có video nào để so."));
  test("the ledger listing", () => {
    expect(formatLedger([], HINT)).toContain("Sổ công thức đang trống");
    const text = formatLedger([rec(), twin], HINT);
    expect(text).toContain("s1/neon");
    expect(text).toContain("s1/chalk");
    expect(text).toMatch(/Gợi ý:.*pixel/);
  });
});
