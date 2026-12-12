// Where the face goes on a solid letter: the biggest face whose two eyes and mouth all sit on the letter.
// The flat characters may let a face hang over an edge or a hole; on a solid that reads as a broken eye.
import { distAt, type PuffMesh } from "./puffMesh";

/** Face layout at scale 1, around the eye line: eyes at (±EYE_X, 0), mouth centre at (0, MOUTH_Y); y up. */
export const EYE_X = 9.8;
export const MOUTH_Y = -10;
const SCALES = [1, 0.9, 0.8, 0.7];
/** How far inside the outline an eye centre and the mouth centre must be, per unit of scale. */
const EYE_IN = 3.5;
const MOUTH_IN = 2.5;

// What makes a spot good, in character units: a face in the middle of the letter matters most, then a big
// face, then a high one (a tenth of scale is worth 6 units off-centre, or 20 units of height).
const W_SIZE = 60;
const W_HIGH = 0.3;
const W_OFF = 1;

/**
 * [x, y of the eye line, scale]. Among every spot and scale where both eyes and the mouth sit on the letter,
 * takes the most central, biggest, highest one. A letter too thin for any face (I) gets the smallest face
 * where it overhangs least.
 */
export const faceSpot = (m: PuffMesh): [number, number, number] => {
  const { x0, y0, cell, nx, ny } = m.field;
  const x1 = x0 + (nx - 1) * cell;
  const y1 = y0 + (ny - 1) * cell;
  const mid = (x0 + x1) / 2;
  const kMin = SCALES[SCALES.length - 1];
  let best = -Infinity;
  let spot: [number, number, number] | null = null;
  let loose = -Infinity;
  let fallback: [number, number, number] = [mid, (y0 + y1) / 2, kMin];
  for (let y = y0; y <= y1; y += 0.5)
    for (let x = x0; x <= x1; x += 0.5) {
      const place = W_HIGH * (y - y0) - W_OFF * Math.abs(x - mid);
      for (const k of SCALES) {
        const l = distAt(m, x - EYE_X * k, y);
        const r = distAt(m, x + EYE_X * k, y);
        const mo = distAt(m, x, y + MOUTH_Y * k);
        if (l >= EYE_IN * k && r >= EYE_IN * k && mo >= MOUTH_IN * k) {
          if (W_SIZE * k + place > best) {
            best = W_SIZE * k + place;
            spot = [x, y, k];
          }
          break; // smaller faces at the same spot can only score lower
        }
        if (k === kMin && mo > 0) {
          const q = Math.min(l, r) + 0.06 * (y - y0) - 0.03 * Math.abs(x - mid);
          if (q > loose) {
            loose = q;
            fallback = [x, y, k];
          }
        }
      }
    }
  return spot ?? fallback;
};
