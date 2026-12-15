// Last line of the song, "fireworks" style: the sky dims a little, all 26 drop in and dance (a roll call A to Z on a long
// line), and fireworks in the set's colours go up and burst on every beat; once the goodbye pops, smaller ones burst behind its ends.
import React from "react";
import { random } from "remotion";
import { smooth } from "../../../kit/motion";
import { useSet } from "../../../kit/SetContext";
import { W } from "../../../kit/stage";
import { Group } from "../../../kit/acts/Chorus";
import { finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

const FIRST = 1; // beat the first rocket goes up
const RISE = 0.5; // beats a rocket climbs
const BURST = 1.4; // beats a burst lasts
const SPARKS = 16;
const LONG = 16; // a finale this long has a roll call
const BYE_BOTTOM = 380; // the goodbye's lowest line (top 150, at most 170 high, its outline and bob)

/** one firework: a rocket from the floor line to (x, y), then a ring of sparks falling a little as it fades; t = beats since launch */
const Rocket: React.FC<{ x: number; y: number; r: number; color: string; t: number }> = ({ x, y, r, color, t }) => {
  if (t < 0 || t > RISE + BURST) return null;
  const from = 600;
  if (t < RISE) {
    const u = smooth(t / RISE);
    const cy = from + (y - from) * u;
    return <div style={{ position: "absolute", left: x - 6, top: cy - 6, width: 12, height: 40, borderRadius: 6, background: `linear-gradient(180deg, #FFFFFF, ${color}00)` }} />;
  }
  const u = (t - RISE) / BURST;
  const spread = r * (1 - (1 - u) * (1 - u) * (1 - u));
  const fall = 70 * u * u;
  const fade = 1 - smooth((u - 0.45) / 0.55);
  const pad = r + 40;
  return (
    <svg width={pad * 2} height={pad * 2 + 80} style={{ position: "absolute", left: x - pad, top: y - pad, overflow: "visible", opacity: fade }}>
      <circle cx={pad} cy={pad} r={r * 0.7} fill={color} opacity={0.25 * (1 - u)} />
      {Array.from({ length: SPARKS }, (_, k) => {
        const a = (k / SPARKS) * Math.PI * 2;
        const ex = pad + Math.cos(a) * spread;
        const ey = pad + Math.sin(a) * spread + fall;
        const tail = 0.45 + 0.25 * u; // the streak shortens towards the end of the burst
        return (
          <g key={k}>
            <line x1={pad + Math.cos(a) * spread * tail} y1={pad + Math.sin(a) * spread * tail + fall * tail} x2={ex} y2={ey} stroke={k % 2 ? "#FFFFFF" : color} strokeWidth={9} strokeLinecap="round" />
            <circle cx={ex} cy={ey} r={k % 2 ? 9 : 12} fill={color} stroke="#FFFFFF" strokeWidth={4} />
          </g>
        );
      })}
    </svg>
  );
};

export const Fireworks: React.FC<SceneProps> = ({ shot, t: c }) => {
  const { set } = useSet();
  const len = shot.beats;
  const bye = shot.goodbyeAt ?? len * 0.4;
  const colors = set.palette.confetti;
  // a rocket on every beat, up to a beat before now (each lasts less than two beats)
  const rockets: React.ReactNode[] = [];
  const lateRockets: React.ReactNode[] = []; // in front of the dancers: under the goodbye they would hide them
  for (let n = Math.max(0, Math.floor(c - FIRST - RISE - BURST)); FIRST + n <= c; n++) {
    const at = FIRST + n;
    // before the goodbye high over the dancers; any still bursting once it pops: smaller ones under its two ends, never
    // behind it. Every burst stays inside the frame (its sparks reach r + 14 from the centre).
    const late = at + RISE + BURST >= bye;
    const side = n % 2 ? 1 : -1; // left and right in turn
    const r = late ? 110 : 170 + random(`fwr${n}`) * 60;
    const near = late ? 500 : 120;
    const x = W / 2 + side * (near + random(`fwx${n}`) * (W / 2 - r - 30 - near));
    const y = late ? BYE_BOTTOM + r + 20 + random(`fwy${n}`) * 30 : r + 20 + random(`fwy${n}`) * 100;
    (late ? lateRockets : rockets).push(<Rocket key={n} x={x} y={y} r={r} color={colors[n % colors.length]} t={c - at} />);
  }
  const long = len >= LONG;
  return (
    <>
      {/* the sky dims a little so the fireworks show; the floor and the dancers keep their colours */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 620, background: "linear-gradient(180deg, rgba(28,24,72,0.5) 0%, rgba(28,24,72,0) 100%)", opacity: smooth(c / 2) }} />
      {rockets}
      <Group c={c} len={Math.max(len, 12)} ids={IDS} homes={finHomes} exitAt={Infinity} dropStep={long ? 0.1 : 0.04} callStart={4} callStep={0.42} {...(long ? {} : { callAt: [] })} />
      {lateRockets}
      <Goodbye t={c - bye} c={c} top={150} size={170} oneLine />
    </>
  );
};
