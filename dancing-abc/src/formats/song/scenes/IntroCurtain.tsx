// Intro, "curtain" style: the video opens on a closed curtain; the set's title drops in on it, the curtain draws open to
// the sides, three friends drop in, wave and dance, and as the intro ends they spring away while the curtain slides off
// and the title flies up. Laid out for 8 beats; a shorter intro squeezes its early marks.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { Sparkle } from "../../../kit/fx/Sparkle";
import { drop, DROP_TOTAL, FALL, idle, leave, smooth, SPARKLE_AT, type Motion } from "../../../kit/motion";
import { poseAt } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { FOOT_Y, rgba, W } from "../../../kit/stage";
import { mix } from "../../../kit/theme";
import type { SceneProps } from "./registry";
import { DropTitle } from "./introTitle";

const CAST_X = [560, 960, 1360];
const CAST_H = 330;
const OPEN_AT = 1.6; // beat (of 8) the curtain starts to open
const OPEN_T = 1.1; // beats it takes
const GATHER = 0.84; // how much of its width a side gives up when open
const HALF = W / 2 + 30;
const VALANCE = 110;

/** one side of the curtain; side -1 = left. open 0..1 gathers it to its edge, off 0..1 slides it out of the frame */
const Drape: React.FC<{ side: -1 | 1; open: number; off: number; color: string; ink: string }> = ({ side, open, off, color, ink }) => {
  const dark = mix(color, "#000000", 0.28);
  const sx = 1 - GATHER * open;
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        height: 1080,
        width: HALF,
        left: side < 0 ? 0 : W - HALF,
        transformOrigin: side < 0 ? "0 0" : "100% 0",
        scale: `${sx} 1`,
        translate: `${side * HALF * sx * off}px 0`,
        background: `repeating-linear-gradient(90deg, ${color} 0px, ${dark} 70px, ${color} 140px)`,
        boxShadow: `${-side * 14}px 0 24px ${rgba(ink, 0.25)}`,
        borderBottom: "28px solid #F6C445",
      }}
    />
  );
};

export const IntroCurtain: React.FC<SceneProps> = ({ shot, t: beat }) => {
  const { set, letters } = useSet();
  const len = shot.beats;
  const s = Math.min(1, len / 8);
  const color = mix("#D64550", set.palette.goodbye, 0.25);
  const open = smooth((beat - OPEN_AT * s) / (OPEN_T * s));
  const off = smooth((beat - (len - 1.4)) / 1);
  return (
    <>
      {set.texts.introCast.map((u, k) => {
        const x = CAST_X[k];
        const start = (OPEN_AT + 0.6 + k * 0.3) * s;
        const t = beat - start;
        if (t < 0) return null;
        const exit = len - 1.6 + k * 0.15;
        const te = beat - exit;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t < DROP_TOTAL) m = drop(t, 950);
        else m = idle(beat, 10);
        const look = poseAt(
          [
            [-9, "jump"],
            [start + FALL - 0.05, "stand"],
            [(3.6 + k * 0.2) * s, "wave"],
            [(5.2 + k * 0.2) * s, "action"],
            [exit + 0.1, "jump"],
          ],
          beat,
        );
        const L = letters[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y} t={t - FALL} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={CAST_H} m={m} rot={te < 0 && t > DROP_TOTAL ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}

      {off < 1 ? (
        <>
          <Drape side={-1} open={open} off={off} color={color} ink={set.palette.ink} />
          <Drape side={1} open={open} off={off} color={color} ink={set.palette.ink} />
          {/* the pelmet along the top, scalloped, lifting away with the curtain */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: W,
              height: VALANCE + 40,
              translate: `0 ${-(VALANCE + 60) * off}px`,
              background: `radial-gradient(circle at 50% 0, ${mix(color, "#000000", 0.12)} 62%, transparent 64%) 0 ${VALANCE - 40}px / 80px 80px repeat-x, linear-gradient(${mix(color, "#000000", 0.12)}, ${mix(color, "#000000", 0.12)}) 0 0 / 100% ${VALANCE}px no-repeat`,
            }}
          />
        </>
      ) : null}

      <DropTitle b={beat} len={len} from={0.3 * s} step={0.1 * s} />
    </>
  );
};
