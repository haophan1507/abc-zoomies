// Where the letters of a round stand: one row for up to 4, two rows of up to 3 for 5 or 6. Plain numbers (1920x1080).
export type Slot = { x: number; foot: number; h: number; row: number };

const CX = 960;

/** the standing places of n letters, left to right, top row first */
export const slotsFor = (n: number): Slot[] => {
  if (n <= 4) {
    const sp = n <= 2 ? 520 : n === 3 ? 460 : 400;
    return Array.from({ length: n }, (_, k) => ({ x: CX + (k - (n - 1) / 2) * sp, foot: 810, h: 300, row: 0 }));
  }
  const top = Math.ceil(n / 2);
  const bottom = n - top;
  return Array.from({ length: n }, (_, k) => {
    const row = k < top ? 0 : 1;
    const m = row === 0 ? top : bottom;
    const j = row === 0 ? k : k - top;
    return { x: CX + (j - (m - 1) / 2) * 400, foot: row === 0 ? 620 : 880, h: 220, row };
  });
};

/** the row of the goodbye: n letters in one row, or two rows when there are many */
export const outroSlots = (n: number): Slot[] => {
  const rows = n > 8 ? 2 : 1;
  const per = Math.ceil(n / rows);
  const sp = Math.min(240, 1680 / per);
  const h = Math.min(260, sp * 1.0);
  return Array.from({ length: n }, (_, k) => {
    const row = Math.floor(k / per);
    const inRow = row === rows - 1 ? n - per * (rows - 1) : per;
    const j = k - row * per;
    return { x: CX + (j - (inRow - 1) / 2) * sp, foot: rows === 1 ? 800 : 640 + row * 250, h, row };
  });
};
