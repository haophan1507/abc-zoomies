// Intro, "book" style: a big storybook with a coloured hard cover and a red ribbon bookmark rises from the bottom of the
// frame, seen from a little above, its curved cream pages open. Two pages turn over in turn, each arcing across with a soft
// shadow on the page below; then paper pop-ups (a folded tree, two stars on paper tabs, a cloud) spring up from the pages
// and the three friends pop up on the open book, standing on its pages at full size, wave and dance, and the set's title
// drops in above. As the intro ends the friends spring away and the pop-ups fold down and the book sinks. Laid out for 8
// beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { idle, leave, popIn, REST, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { rgba, W } from "../../../kit/stage";
import { mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const SX = W / 2; // spine
const FAR = 800; // far edge of the page surface
const NEAR = 935; // near edge of the page surface
const FOOT = 905; // where the friends stand on the pages
const HALF = 690; // half the width of the open pages

const page = "#FFF8E6";
const pageBack = "#F3E6C6";

/** the surface of one side of the open book; side -1 = left. */
const surface = (side: number, fill: string) => (
  <path d={`M ${SX} ${FAR + 12} Q ${SX + side * HALF * 0.6} ${FAR - 14} ${SX + side * HALF} ${FAR + 6} L ${SX + side * (HALF + 22)} ${NEAR} Q ${SX + side * HALF * 0.5} ${NEAR + 22} ${SX} ${NEAR - 6} Z`} fill={fill} />
);

/** a pop-up on a paper tab: grows from its base at (x, baseY) */
const Popup: React.FC<{ kind: number; x: number; baseY: number; grow: number; colors: string[] }> = ({ kind, x, baseY, grow, colors }) => {
  if (grow <= 0.01) return null;
  return (
    <g transform={`translate(${x} ${baseY}) scale(${grow})`}>
      <path d="M -34 6 L -20 -18 L 20 -18 L 34 6 Z" fill="#E2C48C" stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      {kind === 0 ? (
        <g strokeLinejoin="round" stroke="#FFFFFF" strokeWidth={6}>
          <rect x={-14} y={-90} width={28} height={76} fill="#B9824A" />
          <path d="M 0 -300 L 95 -170 L -95 -170 Z" fill={colors[0]} />
          <path d="M 0 -240 L 120 -90 L -120 -90 Z" fill={mix(colors[0], "#000000", 0.08)} />
          <path d="M -6 -230 L -60 -120" stroke="#FFFFFF" strokeWidth={9} opacity={0.4} />
        </g>
      ) : kind === 1 ? (
        <g stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round">
          <rect x={-8} y={-140} width={16} height={126} fill="#B9824A" />
          <path d="M 0 -340 L 28 -270 L 100 -266 L 44 -218 L 62 -148 L 0 -188 L -62 -148 L -44 -218 L -100 -266 L -28 -270 Z" fill={colors[1]} />
        </g>
      ) : (
        <g stroke="#FFFFFF" strokeWidth={6}>
          <rect x={-8} y={-160} width={16} height={146} fill="#B9824A" />
          <circle cx={-50} cy={-205} r={46} fill="#FFFFFF" stroke="#DCEBF7" />
          <circle cx={4} cy={-240} r={62} fill="#FFFFFF" stroke="#DCEBF7" />
          <circle cx={62} cy={-205} r={48} fill="#FFFFFF" stroke="#DCEBF7" />
          <rect x={-96} y={-210} width={200} height={48} rx={24} fill="#FFFFFF" stroke="none" />
          <circle cx={-14} cy={-212} r={6} fill="#4A5A78" stroke="none" />
          <circle cx={26} cy={-212} r={6} fill="#4A5A78" stroke="none" />
          <path d="M -8 -196 Q 6 -182 20 -196" fill="none" stroke="#4A5A78" strokeWidth={5} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
};

export const IntroBook: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const rise = smooth((beat + 0.3) / (1.0 * s));
  const sink = smooth((beat - (len - 1.3)) / 1);
  const dy = (1 - rise) * 420 + sink * 460;
  const cover = mix("#D9485B", set.palette.goodbye, 0.2);
  const ink = set.palette.ink;
  const cols = [letters[6].color, letters[10].color, letters[17].color];
  const flip = (t0: number) => Math.min(1, Math.max(0, (beat - t0 * s) / (0.9 * s + 0.1)));
  const turned = (u: number) => {
    // a page turning from the right to the left over the spine, arcing up as it goes
    if (u <= 0 || u >= 1) return null;
    const c = Math.cos(Math.PI * u);
    const lift = 300 * Math.sin(Math.PI * u);
    const fx = SX + HALF * c;
    return (
      <g>
        <ellipse cx={SX + (HALF * c) / 2} cy={NEAR - 50} rx={Math.abs(HALF * c) / 2 + 10} ry={26} fill={rgba(ink, 0.16 * Math.sin(Math.PI * u))} />
        <path d={`M ${SX} ${FAR + 12} L ${fx} ${FAR + 6 - lift} L ${fx + (c > 0 ? 20 : -20)} ${NEAR - lift} L ${SX} ${NEAR - 6} Z`} fill={u < 0.5 ? page : pageBack} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
      </g>
    );
  };
  const f1 = flip(0.9);
  const f2 = flip(1.8);
  const pops = [
    { kind: 0, x: 330, t0: 2.7, c: cols },
    { kind: 1, x: 770, t0: 3.0, c: cols },
    { kind: 1, x: 1150, t0: 3.3, c: cols },
    { kind: 2, x: 1590, t0: 3.6, c: cols },
  ];
  return (
    <>
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <g transform={`translate(0 ${dy})`}>
          <ellipse cx={SX} cy={NEAR + 80} rx={HALF + 60} ry={28} fill={rgba(ink, 0.14)} />
          {/* the hard cover, a little wider than the pages */}
          <path d={`M ${SX - HALF - 60} ${FAR + 30} L ${SX - HALF - 70} ${NEAR + 62} Q ${SX} ${NEAR + 98} ${SX + HALF + 70} ${NEAR + 62} L ${SX + HALF + 60} ${FAR + 30} Q ${SX} ${NEAR + 20} ${SX - HALF - 60} ${FAR + 30} Z`} fill={cover} stroke="#FFFFFF" strokeWidth={8} strokeLinejoin="round" />
          {/* the stack of pages below the surface, with its edge lines */}
          <path d={`M ${SX - HALF - 22} ${NEAR} Q ${SX} ${NEAR + 28} ${SX + HALF + 22} ${NEAR} L ${SX + HALF + 18} ${NEAR + 34} Q ${SX} ${NEAR + 62} ${SX - HALF - 18} ${NEAR + 34} Z`} fill={pageBack} stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round" />
          {[8, 18, 27].map((o) => (
            <path key={o} d={`M ${SX - HALF} ${NEAR + o} Q ${SX} ${NEAR + o + 28} ${SX + HALF} ${NEAR + o}`} fill="none" stroke={rgba(ink, 0.12)} strokeWidth={3} />
          ))}
          {surface(-1, page)}
          {surface(1, page)}
          {/* a few soft printed marks on the pages */}
          <g opacity={0.5}>
            {[0, 1, 2].map((r) => (
              <rect key={`l${r}`} x={SX - HALF + 60} y={FAR + 36 + r * 26} width={190 - r * 30} height={9} rx={4} fill={cols[r % 3]} />
            ))}
            {[0, 1, 2].map((r) => (
              <rect key={`r${r}`} x={SX + HALF - 250} y={FAR + 36 + r * 26} width={190 - r * 30} height={9} rx={4} fill={cols[(r + 1) % 3]} />
            ))}
          </g>
          <path d={`M ${SX - 6} ${FAR + 10} L ${SX - 6} ${NEAR - 6} L ${SX + 6} ${NEAR - 6} L ${SX + 6} ${FAR + 10} Z`} fill={rgba(ink, 0.16)} />
          {/* the ribbon bookmark */}
          <path d={`M ${SX + 26} ${NEAR - 4} L ${SX + 26} ${NEAR + 92} L ${SX + 44} ${NEAR + 76} L ${SX + 62} ${NEAR + 92} L ${SX + 62} ${NEAR - 2} Z`} fill="#F6C445" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
          {turned(f1)}
          {turned(f2)}
        </g>
        <g transform={`translate(0 ${dy})`}>
          {pops.map((p, i) => (
            <Popup key={i} kind={p.kind} x={p.x} baseY={FOOT - 20} grow={Math.min(1.04, popIn(beat - p.t0 * s, 0.55)) * (1 - smooth((beat - (len - 1.7)) / 0.5))} colors={[letters[(i * 4 + 5) % 26].color, letters[(i * 4 + 11) % 26].color]} />
          ))}
        </g>
      </svg>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const start = (3.0 + k * 0.45) * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t < 0.6) m = { ...REST, h: 70 * Math.sin(Math.PI * Math.min(1, t / 0.6)), scale: Math.min(1.04, popIn(t, 0.5)) };
        else m = idle(beat + k * 0.2, 10);
        const look = poseAt([[-9, "jump"], [start + 0.6, "stand"], [(5.2 + k * 0.2) * s, "wave"], [(6.4 + k * 0.2) * s, "action"], [exit + 0.1, "jump"]], beat);
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT + dy} t={t - 0.4} spread={170} />
            <Actor upper={u} look={look} x={x} footY={FOOT + dy} height={CAST_H} m={m} rot={te < 0 && t > 0.6 ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT + dy - CAST_H * 0.5} t={t - 0.05} color={L.color} size={230} />
            <Sparkle x={x} y={FOOT - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
      <DropTitle b={beat} len={len} from={3.9 * s} step={0.12 * s} />
    </>
  );
};
