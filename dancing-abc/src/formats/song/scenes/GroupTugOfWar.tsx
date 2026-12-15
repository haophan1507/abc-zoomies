// Group line, "tug of war" style: two teams of letters (the first half of the line on the left, the rest on the right, A at
// the far left) run in from both sides and take hold of a long rope, leaning back away from the middle. A red flag
// hangs on the rope over a white line on the ground. Then the teams pull: slowly, the flag drifts to one side and back
// again over four beats, the teams and the rope go with it, each letter stepping in time with a small hop and a puff
// of dust from the feet of the team that is winning. A line with one letter pulls against a friendly round rock. As the
// line ends the teams let go and run off the way they came. Up to 26 letters (rows of 4 or 5 a side, up to three ropes).
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { idle, runIn, runOut, RUN_T, smooth, type Motion } from "../../../kit/motion";
import { still } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import type { SceneProps } from "./registry";
import { rowSizes } from "./rowSplit";

const OFF = 260;
const PULL_FROM = 2.2;
const SWAY = 125; // px the flag drifts either way

/** A round rock with a face, for a line with a single letter */
const Rock: React.FC<{ x: number; y: number; s: number; wob: number }> = ({ x, y, s, wob }) => (
  <svg viewBox="0 0 120 100" width={s} height={s * (100 / 120)} style={{ position: "absolute", left: x - s / 2, top: y - s * (100 / 120), rotate: `${wob}deg`, transformOrigin: "50% 100%", overflow: "visible" }}>
    <path d="M 8 94 Q 0 50 30 28 Q 60 4 92 28 Q 120 52 112 94 Z" fill="#B9B5C9" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
    <ellipse cx={46} cy={36} rx={22} ry={9} fill="#FFFFFF" opacity={0.5} />
    <circle cx={44} cy={58} r={6} fill="#4A3A5A" />
    <circle cx={76} cy={58} r={6} fill="#4A3A5A" />
    <path d="M 48 72 Q 60 82 72 72" fill="none" stroke="#4A3A5A" strokeWidth={5} strokeLinecap="round" />
    <circle cx={34} cy={70} r={6} fill="#F2A7B5" opacity={0.7} />
    <circle cx={86} cy={70} r={6} fill="#F2A7B5" opacity={0.7} />
  </svg>
);

export const GroupTugOfWar: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const { ids, beats: len } = shot;
  const n = ids.length;
  const mL = Math.ceil(n / 2);
  const mR = n - mL;
  const m = Math.max(mL, mR);
  const rows = m <= 4 ? 1 : m <= 8 ? 2 : 3;
  const perRow = m <= 8 ? 4 : 5;
  const feet = rows === 1 ? [900] : rows === 2 ? [690, 925] : [570, 750, 930];
  const h0 = rows === 1 ? 250 : rows === 2 ? 175 : 135;
  const cols = Math.min(m, perRow);
  // the outer letter, with the flag at its furthest drift, must stay inside the frame
  const near = 100 + h0 * 0.45; // a clear gap round the flag
  const gap = Math.min(240, (W / 2 - SWAY - near - h0 * 0.45 - 20) / Math.max(1, cols - 1));
  const h = Math.min(h0, gap * 0.98); // neighbours do not overlap
  const exitAt = len - 1.6;
  // the flag's drift: 0 until the pull begins, then a slow swing, eased in
  const amp = smooth((c - PULL_FROM) / 1.5) * (1 - smooth((c - exitAt + 0.3) / 0.6));
  const drift = SWAY * amp * Math.sin((Math.PI * (c - PULL_FROM)) / 2);
  const cx = W / 2 + drift;
  // team positions: j = 0 is nearest the middle
  const teamRows = (count: number) => rowSizes(count, perRow);
  const sizesL = teamRows(mL);
  const sizesR = mR > 0 ? teamRows(mR) : [];
  type Spot = { k: number; side: -1 | 1; row: number; j: number };
  const spots: Spot[] = [];
  const place = (sizes: number[], side: -1 | 1, firstIndex: number) => {
    let at = 0;
    sizes.forEach((per, row) => {
      for (let q = 0; q < per; q++) {
        // left team reads from the left edge, so the letter furthest from the middle comes first
        const j = side === -1 ? per - 1 - q : q;
        spots.push({ k: firstIndex + at + q, side, row, j });
      }
      at += per;
    });
  };
  place(sizesL, -1, 0);
  place(sizesR, 1, mL);
  const ropeY = (row: number) => feet[Math.min(row, rows - 1)] - h * 0.42;
  const winner = Math.cos((Math.PI * (c - PULL_FROM)) / 2) > 0 ? -1 : 1; // the team the flag is moving away from is winning
  const out: React.ReactNode[] = [];
  const ropeIn = smooth((c + 0.2) / 0.9);
  const ropeOut = 1 - smooth((c - exitAt) / 0.5);
  // the white line and the rope of every row
  for (let row = 0; row < rows; row++) {
    const y = ropeY(row);
    const reach = (Math.max(sizesL[row] ?? 0, 1) - 1) * gap + near + 70;
    const reachR = mR > 0 ? (Math.max(sizesR[row] ?? 0, 1) - 1) * gap + near + 70 : 90;
    const x0 = cx - reach;
    const x1 = cx + reachR;
    const wob = Math.sin(c * Math.PI * 2 + row) * 3 * amp;
    out.push(
      <div key={`line${row}`} style={{ position: "absolute", left: W / 2 - 5, top: feet[row] - 8, width: 10, height: 16, borderRadius: 5, background: "rgba(255,255,255,0.9)", opacity: ropeIn * ropeOut }} />,
    );
    out.push(
      <svg key={`rope${row}`} width={W} height={1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: ropeIn * ropeOut, zIndex: 0 }}>
        <path d={`M ${x0} ${y} Q ${cx} ${y + 22 + wob} ${x1} ${y}`} fill="none" stroke={rgba(ink, 0.14)} strokeWidth={17} strokeLinecap="round" transform="translate(0 8)" />
        <path d={`M ${x0} ${y} Q ${cx} ${y + 22 + wob} ${x1} ${y}`} fill="none" stroke="#E2B777" strokeWidth={14} strokeLinecap="round" />
        <path d={`M ${x0} ${y} Q ${cx} ${y + 22 + wob} ${x1} ${y}`} fill="none" stroke="#FFF0CF" strokeWidth={5} strokeLinecap="round" strokeDasharray="10 16" />
      </svg>,
    );
  }
  const rockX = cx + near + 60;
  if (mR === 0) {
    const rs = h * 1.1;
    out.push(<Rock key="rock" x={rockX + rs * 0.2} y={feet[0] + 4} s={rs} wob={Math.sin(c * Math.PI) * 3 * amp} />);
  }
  // the letters
  spots.forEach(({ k, side, row, j }) => {
    const L = letters[ids[k]];
    const tIn = c - j * 0.07 - row * 0.05;
    const tOut = c - exitAt - j * 0.05;
    if (tIn < 0) return;
    const home = cx + side * (near + j * gap);
    const from = side * (W / 2 + OFF);
    let dx = 0;
    let mo: Motion;
    let lean: number;
    if (tOut >= 0) {
      const r = runOut(tOut, side * (W / 2 + OFF + 200));
      dx = r.dx;
      mo = r.m;
      lean = r.lean;
    } else if (tIn < RUN_T) {
      const r = runIn(tIn, from - drift);
      dx = r.dx;
      mo = r.m;
      lean = r.lean;
    } else {
      // pulling: each letter steps on the beat; the team the flag is leaving digs in with bigger steps
      const step = Math.abs(Math.sin(Math.PI * (c + j * 0.12)));
      const strong = amp > 0.05 && side === winner ? 1 : 0.5;
      mo = { ...idle(c + k * 0.1, 0), h: 14 * step * strong * (amp > 0.05 ? 1 : 0.3) };
      lean = side * (9 + 7 * (side === winner ? amp : 0) + 3 * Math.sin(c * Math.PI * 2 + j));
    }
    const foot = feet[row];
    const x = home + dx;
    out.push(
      <React.Fragment key={L.upper}>
        {tOut < 0 && tIn > RUN_T && amp > 0.05 && side === winner && Math.abs(Math.sin(Math.PI * (c + j * 0.12))) < 0.45 ? <Puff x={x - side * h * 0.1} y={foot} t={(c + j * 0.12) % 1} spread={h * 0.45} /> : null}
        <Actor upper={L.upper} look={still("lean")} x={x} footY={foot} height={h} m={mo} rot={lean} />
      </React.Fragment>,
    );
  });
  // the flag, hanging on the middle of the first rope, and a little cheer
  const y = ropeY(0);
  const fl = Math.sin(c * Math.PI * 2) * 6;
  out.push(
    <svg key="flag" width={110} height={130} viewBox="0 0 110 130" style={{ position: "absolute", left: cx - 55, top: y + 6, opacity: ropeIn * ropeOut, overflow: "visible", rotate: `${-drift * 0.03 + fl}deg`, transformOrigin: "50% 0" }}>
      <circle cx={55} cy={8} r={9} fill="#FFFFFF" stroke="#F76C6C" strokeWidth={4} />
      <path d="M 22 14 L 88 14 L 88 100 L 55 82 L 22 100 Z" fill="#F76C6C" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
      <path d="M 30 22 L 46 22 L 46 70 L 30 80 Z" fill="#FFFFFF" opacity={0.4} />
      <path d="M 55 40 l 6 12 l 13 2 l -9 9 l 2 13 l -12 -6 l -12 6 l 2 -13 l -9 -9 l 13 -2 Z" fill="#FFE08A" />
    </svg>,
  );
  return <>{out}</>;
};
