// Composition layout (1920x1080). All positions are FEET positions of buddies.
export const W = 1920;
export const H = 1080;

// Progress strip at the top: one slot per letter
export const SLOT_W = 68;
export const STRIP_FOOT_Y = 150;
export const MINI_SIZE = 64;
export const slotX = (i: number) => (W - 26 * SLOT_W) / 2 + SLOT_W / 2 + i * SLOT_W;

// Parade (one letter pair on stage)
export const STAGE_FOOT_Y = 965;
export const UPPER_X = 720;
export const UPPER_SIZE = 530;
export const LOWER_X = 1290;
export const LOWER_SIZE = 450;

// Intro hook
export const INTRO_X = [540, 960, 1380];
export const INTRO_FOOT_Y = 930;
export const INTRO_SIZE = 400;

// Party grid: 4 rows (7,6,7,6)
export const PARTY_SIZE = 162;
const ROWS = [7, 6, 7, 6];
const ROW_FOOT_Y = [395, 595, 795, 995];
const COL_GAP = 250;
export const partyCell = (i: number) => {
  let idx = i;
  for (let r = 0; r < ROWS.length; r++) {
    if (idx < ROWS[r]) {
      const n = ROWS[r];
      return { x: W / 2 + (idx - (n - 1) / 2) * COL_GAP, y: ROW_FOOT_Y[r], row: r, col: idx };
    }
    idx -= ROWS[r];
  }
  throw new Error(`cell ${i} out of range`);
};
