// How the newer scenes split n letters into rows: at most `max` a row, rows as even as they can be, the fuller rows first.
// Pure.

/** row sizes for n letters, e.g. (26, 9) -> [9, 9, 8]; (12, 9) -> [6, 6] */
export const rowSizes = (n: number, max: number): number[] => {
  const rows = Math.max(1, Math.ceil(n / max));
  const base = Math.floor(n / rows);
  return Array.from({ length: rows }, (_, r) => base + (r < n % rows ? 1 : 0));
};

/** for each of n letters (in order): its row, its place in the row, and how many share the row */
export const rowPlaces = (n: number, max: number): { row: number; col: number; per: number; rows: number }[] => {
  const sizes = rowSizes(n, max);
  const out: { row: number; col: number; per: number; rows: number }[] = [];
  sizes.forEach((per, row) => {
    for (let col = 0; col < per; col++) out.push({ row, col, per, rows: sizes.length });
  });
  return out;
};
