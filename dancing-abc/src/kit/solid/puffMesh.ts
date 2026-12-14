// A letter outline blown up into a puffy solid, like an inflatable toy (pure math, no WebGL).
// Every point inside the letter gets a thickness from its distance to the outline: zero at the rim, full in
// the middle of a stroke. The front is that height field, the back is its mirror, and both share the rim.

export type Pt = [number, number];
/** Closed polylines (y up). A point is inside when its winding number is not zero. */
export type Contours = Pt[][];
/** Vertex grid over the letter: point (i, j) is at (x0 + i·cell, y0 + j·cell). */
export type PuffField = {
  x0: number;
  y0: number;
  cell: number;
  nx: number;
  ny: number;
  /** distance to the outline of the letter: positive inside, zero or negative outside */
  d: Float32Array;
};
export type PuffMesh = { positions: Float32Array; indices: Uint32Array; field: PuffField; maxD: number };

/** Winding number of the contours around (x, y). */
export const windingAt = (c: Contours, x: number, y: number): number => {
  let wn = 0;
  for (const p of c)
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[(i + 1) % p.length];
      const side = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
      if (ay <= y) {
        if (by > y && side > 0) wn++;
      } else if (by <= y && side < 0) wn--;
    }
  return wn;
};

/** Thickness of one side at inside distance d: a quarter circle from the rim up to T at distance R. */
export const puffHeight = (d: number, R: number, T: number): number => {
  if (d <= 0) return 0;
  if (d >= R) return T;
  const u = 1 - d / R;
  return T * Math.sqrt(1 - u * u);
};

/**
 * The outline of the letter as short segments [ax, ay, bx, by, ...]. Variable fonts draw overlapping
 * contours: the pieces that run inside the letter are dropped, or they would cut grooves into it.
 */
const rimSegments = (c: Contours, step: number): Float32Array => {
  const out: number[] = [];
  const eps = step * 0.02;
  for (const p of c)
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[(i + 1) % p.length];
      const len = Math.hypot(bx - ax, by - ay);
      if (len === 0) continue;
      const n = Math.max(1, Math.ceil(len / step));
      const nx = (-(by - ay) / len) * eps;
      const ny = ((bx - ax) / len) * eps;
      for (let k = 0; k < n; k++) {
        const x0 = ax + ((bx - ax) * k) / n;
        const y0 = ay + ((by - ay) * k) / n;
        const x1 = ax + ((bx - ax) * (k + 1)) / n;
        const y1 = ay + ((by - ay) * (k + 1)) / n;
        const mx = (x0 + x1) / 2;
        const my = (y0 + y1) / 2;
        if ((windingAt(c, mx + nx, my + ny) !== 0) !== (windingAt(c, mx - nx, my - ny) !== 0)) out.push(x0, y0, x1, y1);
      }
    }
  return Float32Array.from(out);
};

export const puffField = (c: Contours, cell: number): PuffField => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of c)
    for (const [x, y] of p) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  // half a cell of offset keeps grid points off axis-aligned outlines
  const x0 = minX - cell * 1.5;
  const y0 = minY - cell * 1.5;
  const nx = Math.ceil((maxX - minX) / cell) + 4;
  const ny = Math.ceil((maxY - minY) / cell) + 4;
  const seg = rimSegments(c, cell);
  const d = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * cell;
      const y = y0 + j * cell;
      let best = Infinity;
      for (let s = 0; s < seg.length; s += 4) {
        const ax = seg[s];
        const ay = seg[s + 1];
        const ex = seg[s + 2] - ax;
        const ey = seg[s + 3] - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
        const dx = x - ax - ex * t;
        const dy = y - ay - ey * t;
        const q = dx * dx + dy * dy;
        if (q < best) best = q;
      }
      const dist = Math.sqrt(best);
      d[j * nx + i] = windingAt(c, x, y) !== 0 ? dist : -dist;
    }
  return { x0, y0, cell, nx, ny, d };
};

export const buildPuffMesh = (c: Contours, o: { cell: number; R: number; T: number }): PuffMesh => {
  const f = puffField(c, o.cell);
  const { nx, ny, d, x0, y0, cell } = f;
  const pos: number[] = [];
  const idx: number[] = [];
  const front = new Int32Array(nx * ny).fill(-1);
  const back = new Int32Array(nx * ny).fill(-1);
  const rim = new Map<number, number>();
  let maxD = 0;
  const corner = (g: number, side: 1 | -1): number => {
    const ids = side === 1 ? front : back;
    if (ids[g] < 0) {
      ids[g] = pos.length / 3;
      pos.push(x0 + (g % nx) * cell, y0 + Math.floor(g / nx) * cell, side * puffHeight(d[g], o.R, o.T));
      if (d[g] > maxD) maxD = d[g];
    }
    return ids[g];
  };
  /** The point where the outline crosses the grid edge a-b; shared by the front and the back. */
  const crossing = (a: number, b: number): number => {
    const lo = Math.min(a, b);
    const key = lo * 2 + (Math.abs(a - b) === 1 ? 0 : 1);
    let id = rim.get(key);
    if (id === undefined) {
      const t = d[a] / (d[a] - d[b]);
      const ax = x0 + (a % nx) * cell;
      const ay = y0 + Math.floor(a / nx) * cell;
      const bx = x0 + (b % nx) * cell;
      const by = y0 + Math.floor(b / nx) * cell;
      id = pos.length / 3;
      pos.push(ax + (bx - ax) * t, ay + (by - ay) * t, 0);
      rim.set(key, id);
    }
    return id;
  };
  const poly: [number, boolean][] = []; // grid index or crossing id, and whether it is a crossing
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const g = j * nx + i;
      const cs = [g, g + 1, g + nx + 1, g + nx];
      poly.length = 0;
      for (let k = 0; k < 4; k++) {
        const a = cs[k];
        const b = cs[(k + 1) % 4];
        if (d[a] > 0) poly.push([a, false]);
        if (d[a] > 0 !== d[b] > 0) poly.push([crossing(a, b), true]);
      }
      if (poly.length < 3) continue;
      for (const side of [1, -1] as const) {
        const v = poly.map(([p, isRim]) => (isRim ? p : corner(p, side)));
        for (let k = 1; k < v.length - 1; k++) {
          if (side === 1) idx.push(v[0], v[k], v[k + 1]);
          else idx.push(v[0], v[k + 1], v[k]);
        }
      }
    }
  return { positions: Float32Array.from(pos), indices: Uint32Array.from(idx), field: f, maxD };
};

/** Distance to the outline at (x, y), from the distance field (bilinear): positive inside; -Infinity off the grid. */
export const distAt = (m: PuffMesh, x: number, y: number): number => {
  const { x0, y0, cell, nx, ny, d } = m.field;
  const u = (x - x0) / cell;
  const v = (y - y0) / cell;
  const i = Math.floor(u);
  const j = Math.floor(v);
  if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return -Infinity;
  const fu = u - i;
  const fv = v - j;
  const g = j * nx + i;
  return (d[g] * (1 - fu) + d[g + 1] * fu) * (1 - fv) + (d[g + nx] * (1 - fu) + d[g + nx + 1] * fu) * fv;
};

/** Thickness of the front surface at (x, y), from the distance field (bilinear); zero outside the letter. */
export const heightAt = (m: PuffMesh, o: { R: number; T: number }, x: number, y: number): number => puffHeight(distAt(m, x, y), o.R, o.T);
