// The Zoomies' world: five places a song can visit (park, jungle, road, star hill, party), by day or at night.
// Three flat layers drift slowly at different speeds; the ground is one calm band so the words below stay readable.
// Everything is drawn pale (see sceneryColors.ts): the characters stay the brightest thing on screen.
import React from "react";
import { AbsoluteFill, random } from "remotion";
import { ACT_FOOT, ACT_X, H, W } from "../../engine/stage";
import type { TimeOfDay } from "../../engine/song/types";
import { mix } from "../../theme";
import { sceneryColors, type PlaceName, type SceneryColors } from "./sceneryColors";

const GROUND = ACT_FOOT + 22;
const PASTELS = ["#F6C9D6", "#F6E4B4", "#BFE6D0", "#C4DCF4", "#D9CCF2", "#F8D2B8"];
/** x of a thing that drifts left at `speed` px per beat and comes round again; span = how far apart repeats are */
const drift = (x0: number, beat: number, speed: number, span: number) => ((((x0 - beat * speed) % span) + span) % span) - (span - W) / 2;

/** a rolling line of hills from y down to the bottom of the frame */
const hills = (y: number, amp: number, wave: number, phase: number) => {
  let d = `M0 ${H} L0 ${y}`;
  for (let x = 0; x <= W; x += 40) d += ` L${x} ${(y - amp * (0.5 + 0.5 * Math.sin(x / wave + phase)) - amp * 0.25 * Math.sin(x / (wave * 0.37) + phase * 2.1)).toFixed(1)}`;
  return `${d} L${W} ${H} Z`;
};

const Cloud: React.FC<{ x: number; y: number; s: number; fill: string }> = ({ x, y, s, fill }) => (
  <g transform={`translate(${x.toFixed(1)} ${y}) scale(${s})`} fill={fill}>
    <ellipse cx={0} cy={0} rx={90} ry={34} />
    <ellipse cx={-46} cy={-22} rx={46} ry={34} />
    <ellipse cx={22} cy={-34} rx={58} ry={44} />
    <ellipse cx={78} cy={-10} rx={40} ry={26} />
  </g>
);

/** little glowing dots that twinkle and wander: fireflies at night */
const Fireflies: React.FC<{ beat: number; color: string; n: number; top: number; bottom: number }> = ({ beat, color, n, top, bottom }) => (
  <>
    {Array.from({ length: n }, (_, k) => {
      const x = random(`ffx${k}`) * W + Math.sin(beat * 0.3 + k * 1.7) * 40;
      const y = top + random(`ffy${k}`) * (bottom - top) + Math.cos(beat * 0.23 + k) * 26;
      const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(beat * 0.9 + k * 2.3), 2);
      return (
        <g key={k} opacity={tw}>
          <circle cx={x} cy={y} r={16} fill={color} opacity={0.25} />
          <circle cx={x} cy={y} r={5} fill={color} />
        </g>
      );
    })}
  </>
);

const Park: React.FC<{ c: SceneryColors; beat: number; night: boolean }> = ({ c, beat, night }) => (
  <>
    {[0, 1, 2, 3, 4].map((k) => (
      <Cloud key={k} x={drift(k * 520 + 80, beat, 2.2, 2600)} y={170 + (k % 3) * 70} s={0.9 + (k % 2) * 0.5} fill={night ? mix(c.skyBot, "#FFFFFF", 0.25) : "#FFFFFF"} />
    ))}
    <path d={hills(640, 150, 310, 0.6 + beat * 0.004)} fill={c.far} />
    <path d={hills(730, 110, 240, 2.4 + beat * 0.008)} fill={c.mid} />
    {/* low picket fence */}
    <g fill={c.near} opacity={night ? 0.55 : 0.9}>
      {Array.from({ length: 34 }, (_, k) => {
        const x = drift(k * 64, beat, 5, 34 * 64);
        return <path key={k} d={`M${x.toFixed(1)} ${GROUND} v-58 l14 -16 l14 16 v58 Z`} />;
      })}
      <rect x={0} y={GROUND - 46} width={W} height={10} />
      <rect x={0} y={GROUND - 22} width={W} height={10} />
    </g>
  </>
);

const Jungle: React.FC<{ c: SceneryColors; beat: number }> = ({ c, beat }) => (
  <>
    <path d={hills(620, 170, 280, 1.1 + beat * 0.004)} fill={c.far} />
    <path d={hills(740, 100, 210, 3.0 + beat * 0.008)} fill={c.mid} />
    {/* big leaves crowding in from both sides */}
    {[-1, 1].map((side) =>
      [0, 1, 2, 3].map((k) => {
        const sway = Math.sin(beat * 0.35 + k * 1.3 + side) * 3;
        const x = side < 0 ? -40 + k * 70 : W + 40 - k * 70;
        return (
          <g key={`${side}${k}`} transform={`translate(${x} ${GROUND - 30 - k * 40}) rotate(${side * (-28 - k * 14) + sway})`} fill={k % 2 ? c.near : c.mid}>
            <path d="M0 0 C-70 -160 -60 -360 0 -470 C60 -360 70 -160 0 0Z" />
          </g>
        );
      }),
    )}
    {/* vines hanging from the top */}
    {[150, 420, 1480, 1760].map((x, k) => {
      const len = 190 + (k % 2) * 110;
      const sway = Math.sin(beat * 0.4 + k * 2) * 22;
      return (
        <g key={x}>
          <path d={`M${x} -10 Q${x + sway} ${len * 0.55} ${x + sway * 1.6} ${len}`} fill="none" stroke={c.near} strokeWidth={12} strokeLinecap="round" />
          {[0.3, 0.55, 0.8].map((f, j) => (
            <ellipse key={j} cx={x + sway * 1.6 * f * f + (j % 2 ? 22 : -22)} cy={len * f} rx={26} ry={13} fill={c.mid} transform={`rotate(${j % 2 ? 30 : -30} ${x + sway * 1.6 * f * f} ${len * f})`} />
          ))}
        </g>
      );
    })}
  </>
);

const Road: React.FC<{ c: SceneryColors; beat: number; night: boolean }> = ({ c, beat, night }) => (
  <>
    {/* far row of little houses */}
    {Array.from({ length: 12 }, (_, k) => {
      const x = drift(k * 230, beat, 2.5, 12 * 230);
      const h = 130 + ((k * 37) % 90);
      const w = 170;
      return (
        <g key={k}>
          <rect x={x} y={GROUND - 60 - h} width={w} height={h + 60} fill={k % 2 ? c.far : c.mid} />
          <path d={`M${x - 12} ${GROUND - 60 - h} l${w / 2 + 12} -70 l${w / 2 + 12} 70 Z`} fill={k % 2 ? c.mid : c.far} />
          {[0, 1].map((j) => (
            <rect key={j} x={x + 30 + j * 70} y={GROUND - 30 - h} width={38} height={46} rx={8} fill={night ? c.light : c.skyBot} opacity={night ? 0.9 : 0.7} />
          ))}
        </g>
      );
    })}
    {/* street lamps */}
    {Array.from({ length: 5 }, (_, k) => {
      const x = drift(k * 520 + 140, beat, 5, 2600);
      return (
        <g key={k}>
          <rect x={x - 6} y={GROUND - 330} width={12} height={330} rx={6} fill={c.near} />
          <rect x={x - 6} y={GROUND - 336} width={70} height={12} rx={6} fill={c.near} />
          <circle cx={x + 62} cy={GROUND - 312} r={22} fill={c.light} opacity={night ? 1 : 0.6} />
          {night ? <circle cx={x + 62} cy={GROUND - 312} r={90} fill={c.light} opacity={0.18} /> : null}
        </g>
      );
    })}
  </>
);

const Stars: React.FC<{ c: SceneryColors; beat: number }> = ({ c, beat }) => (
  <>
    {Array.from({ length: 70 }, (_, k) => {
      const tw = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(beat * 0.7 + k * 1.9), 2);
      return <circle key={k} cx={random(`stx${k}`) * W} cy={random(`sty${k}`) * 600} r={2 + random(`str${k}`) * 4} fill={c.light} opacity={tw} />;
    })}
    <circle cx={1560} cy={210} r={150} fill={c.near} opacity={0.14} />
    <circle cx={1560} cy={210} r={92} fill={c.near} />
    <path d={hills(660, 140, 330, 0.2 + beat * 0.003)} fill={c.far} />
    <path d={hills(750, 90, 250, 2.0 + beat * 0.006)} fill={c.mid} />
  </>
);

const Party: React.FC<{ c: SceneryColors; beat: number }> = ({ c, beat }) => (
  <>
    {/* soft lights */}
    {Array.from({ length: 14 }, (_, k) => {
      const tw = 0.5 + 0.5 * Math.sin(beat * 0.5 + k * 1.3);
      return <circle key={k} cx={random(`pbx${k}`) * W} cy={120 + random(`pby${k}`) * 520} r={40 + random(`pbr${k}`) * 70} fill={c.light} opacity={0.08 + 0.1 * tw} />;
    })}
    <path d={hills(700, 110, 300, 1.4 + beat * 0.004)} fill={c.far} />
    {/* two strings of flags */}
    {[0, 1].map((row) => {
      const y0 = 150 + row * 86;
      const sag = 70;
      const n = 17;
      const pts = Array.from({ length: n + 1 }, (_, k) => ({ x: (k / n) * W, y: y0 + sag * Math.sin((k / n) * Math.PI) + Math.sin(beat * 0.5 + k + row) * 4 }));
      return (
        <g key={row}>
          <path d={pts.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")} fill="none" stroke={c.near} strokeWidth={5} />
          {pts.slice(0, -1).map((p, k) => (
            <path key={k} d={`M${(p.x + 14).toFixed(1)} ${(p.y + 4).toFixed(1)} l${(W / n - 28).toFixed(1)} 0 l${(-(W / n - 28) / 2).toFixed(1)} 62 Z`} fill={PASTELS[(k + row * 2) % PASTELS.length]} />
          ))}
        </g>
      );
    })}
    {/* balloons at the sides */}
    {[150, 300, 1620, 1770].map((x, k) => {
      const bob = Math.sin(beat * 0.45 + k * 1.7) * 14;
      const y = 470 + (k % 2) * 90 + bob;
      return (
        <g key={x}>
          <path d={`M${x} ${y + 78} Q${x + 14} ${y + 200} ${x - 6} ${GROUND}`} fill="none" stroke={c.near} strokeWidth={4} />
          <ellipse cx={x} cy={y} rx={62} ry={78} fill={PASTELS[(k * 2 + 1) % PASTELS.length]} />
          <ellipse cx={x - 20} cy={y - 28} rx={12} ry={20} fill="#FFFFFF" opacity={0.5} />
        </g>
      );
    })}
  </>
);

/** One place at one time of day, full frame. beat moves its layers; color (the letter on stage) tints the floor only. */
export const Scenery: React.FC<{ place: PlaceName; time: TimeOfDay; beat: number; color: string }> = ({ place, time, beat, color }) => {
  const c = sceneryColors(place, time);
  const night = time === "night" && place !== "stars" && place !== "party";
  const t = Math.max(0, beat);
  const ground = mix(c.ground, color, 0.08);
  const band = mix(c.band, color, 0.08);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: `linear-gradient(180deg, ${c.skyTop} 0%, ${c.skyBot} 72%)` }}>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {place === "park" ? <Park c={c} beat={t} night={night} /> : null}
        {place === "jungle" ? <Jungle c={c} beat={t} /> : null}
        {place === "road" ? <Road c={c} beat={t} night={night} /> : null}
        {place === "stars" ? <Stars c={c} beat={t} /> : null}
        {place === "party" ? <Party c={c} beat={t} /> : null}
        {night ? <Fireflies beat={t} color={c.light} n={place === "road" ? 8 : 18} top={260} bottom={GROUND - 40} /> : null}
        {/* the floor, and below it a calm band for the words */}
        <rect x={0} y={GROUND} width={W} height={H - GROUND} fill={ground} />
        <rect x={0} y={GROUND + 34} width={W} height={H - GROUND - 34} fill={band} />
        {place === "road" ? Array.from({ length: 9 }, (_, k) => <rect key={k} x={drift(k * 260, t, 5, 9 * 260)} y={GROUND + 12} width={120} height={10} rx={5} fill="#FFFFFF" opacity={0.55} />) : null}
      </svg>
      {/* the star hill has a soft spotlight where the singer stands */}
      {place === "stars" ? (
        <div style={{ position: "absolute", left: ACT_X - 520, top: ACT_FOOT - 760, width: 1040, height: 900, borderRadius: "50%", background: `radial-gradient(ellipse, ${c.light}55 0%, ${c.light}00 68%)` }} />
      ) : null}
    </AbsoluteFill>
  );
};
