// The layering of src/: the kit and the letter sets know no format, and formats do not use each other's code.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const SRC = path.resolve(import.meta.dirname, "../src");
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [path.join(dir, d.name)] : []));
const FILES = walk(SRC);
/** the relative imports of a file, as paths from src/ (extension-less) */
const importsOf = (file: string): string[] =>
  [...fs.readFileSync(file, "utf8").matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']*)["']/g)].map((m) => path.relative(SRC, path.resolve(path.dirname(file), m[1])));
const rel = (file: string) => path.relative(SRC, file);
const under = (p: string, dir: string) => p === dir || p.startsWith(`${dir}${path.sep}`);

describe("layers of src/", () => {
  test("the walker sees the project", () => {
    expect(FILES.length).toBeGreaterThan(50);
    expect(FILES.filter((f) => under(rel(f), "kit")).some((f) => importsOf(f).length > 0)).toBe(true);
  });
  test("the kit and the letter sets import nothing from a format", () => {
    const bad = FILES.filter((f) => under(rel(f), "kit") || under(rel(f), "sets")).flatMap((f) =>
      importsOf(f)
        .filter((i) => under(i, "formats") || under(i, "engine"))
        .map((i) => `${rel(f)} -> ${i}`),
    );
    expect(bad).toEqual([]);
  });
  test("a format imports nothing from another format", () => {
    const formatOf = (p: string) => (under(p, "formats") ? p.split(path.sep)[1] : null);
    const bad = FILES.flatMap((f) => {
      const own = formatOf(rel(f));
      // files directly in formats/ (the registries) may name every format
      if (!own || !fs.existsSync(path.join(SRC, "formats", own)) || !fs.statSync(path.join(SRC, "formats", own)).isDirectory()) return [];
      return importsOf(f)
        .filter((i) => {
          const other = formatOf(i);
          return other !== null && other !== own && fs.existsSync(path.join(SRC, "formats", other)) && fs.statSync(path.join(SRC, "formats", other)).isDirectory();
        })
        .map((i) => `${rel(f)} -> ${i}`);
    });
    expect(bad).toEqual([]);
  });
});
