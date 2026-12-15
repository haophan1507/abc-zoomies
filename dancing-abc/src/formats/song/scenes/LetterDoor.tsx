// Letter line, "door" style: a door in the letter's colour pops up beside the word card; on the beat it swings open and
// the letter steps out with a hop, dances in front of it, and as the line ends steps back in and the door closes and
// shrinks away.
import React from "react";
import { Actor } from "../../../kit/characters/Character";
import { Puff } from "../../../kit/fx/Puff";
import { idle, popIn, REST, smooth, type Motion } from "../../../kit/motion";
import { poseAt, type Sched } from "../../../kit/poses";
import { useSet } from "../../../kit/SetContext";
import { CHAR_H, CHAR_X, FOOT_Y, rgba } from "../../../kit/stage";
import { lighten } from "../../../kit/theme";
import { DANCE } from "../../../kit/acts/danceOrder";
import { LetterText } from "../../../kit/acts/LetterText";
import type { SceneProps } from "./registry";

const DW = 420; // the doorway
const DH = 640;
const FRAME = 26;
const OPEN_AT = -0.1; // beat the door starts to swing open
const OPEN_T = 0.45;
const OUT_AT = 0.15; // beat the letter starts to step out
const OUT_T = 0.6;
const SWING = 1.15; // of the door's width it turns through (past 1 it shows its back; kept small so the open door stays clear of the word picture)

export const LetterDoor: React.FC<SceneProps> = ({ shot, t: b }) => {
  const { set, letters } = useSet();
  const { ink } = set.palette;
  const i = shot.letter ?? 0;
  const L = letters[i];
  const len = shot.beats;
  const EXIT = len - 1; // the letter steps back in
  const CLOSE_AT = EXIT + 0.35;
  const sched: Sched = [
    [-9, "jump"],
    [OUT_AT + OUT_T - 0.1, "stand"],
    [1, "wave"],
    [2, "action"],
  ];
  if (len > 4) for (let k = 3, j = 0; k < EXIT; k += 2, j++) sched.push([k, DANCE[j % DANCE.length]]);
  sched.push([EXIT, "jump"]);

  // the door pops up before the line and shrinks after it
  const size = b < CLOSE_AT ? popIn(b + 0.5, 0.4) : 1 - smooth((b - CLOSE_AT - 0.35) / 0.3);
  const open = smooth((b - OPEN_AT) / OPEN_T) * (1 - smooth((b - CLOSE_AT) / 0.35));
  const left = CHAR_X - DW / 2;
  const top = FOOT_Y + 6 - DH;

  // stepping out: from a little smaller and further back, with a hop; stepping back in the same way, reversed
  const u = b < EXIT ? smooth((b - OUT_AT) / OUT_T) : 1 - smooth((b - EXIT) / 0.4);
  const inside = b < OUT_AT || b >= CLOSE_AT + 0.3;
  let m: Motion;
  if (u < 1) m = { ...REST, h: 60 * Math.sin(Math.PI * u) + 24 * (1 - u), scale: 0.72 + 0.28 * u };
  else m = idle(b, 10);
  const rot = b > 1 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 1) / 0.4) : 0;
  const sx = 1 - SWING * open; // the door's width as seen: 1 shut, below 0 swung out towards us
  const back = sx < 0;

  return (
    <>
      <LetterText i={i} b={b} exit={EXIT} word={shot.word ?? ""} hi={shot.hi} />
      {size > 0.01 ? (
        <div style={{ position: "absolute", left: left - FRAME, top: top - FRAME, width: DW + FRAME * 2, height: DH + FRAME, scale: size, transformOrigin: "50% 100%" }}>
          {/* frame and the bright room behind (light, so the letter reads against it) */}
          <div style={{ position: "absolute", inset: 0, borderRadius: `${DW / 2 + FRAME}px ${DW / 2 + FRAME}px 10px 10px`, background: "#FFFFFF", boxShadow: `0 10px 0 ${rgba(ink, 0.12)}` }} />
          <div style={{ position: "absolute", left: FRAME, top: FRAME, width: DW, height: DH, borderRadius: `${DW / 2}px ${DW / 2}px 0 0`, background: `radial-gradient(ellipse at 50% 70%, #FFFFFF 0%, ${lighten(L.color, 0.72)} 75%, ${lighten(L.color, 0.55)} 100%)` }} />
        </div>
      ) : null}
      {!inside ? <Puff x={CHAR_X} y={FOOT_Y} t={b - OUT_AT - OUT_T} spread={CHAR_H * 0.45} /> : null}
      {!inside ? <Actor upper={L.upper} look={poseAt(sched, b)} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} m={m} rot={rot} /> : null}
      {size > 0.01 ? (
        <div style={{ position: "absolute", left, top, width: DW, height: DH, scale: size, transformOrigin: "50% 100%" }}>
          {/* the door itself, turning on its left hinge */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              transformOrigin: "0 50%",
              scale: `${sx} 1`,
              borderRadius: `${DW / 2}px ${DW / 2}px 0 0`,
              background: back ? lighten(L.color, 0.35) : `linear-gradient(180deg, ${lighten(L.color, 0.2)}, ${L.color})`,
              border: "8px solid #FFFFFF",
              boxSizing: "border-box",
            }}
          >
            {back ? null : (
              <>
                <div style={{ position: "absolute", left: DW * 0.3, top: DH * 0.12, width: DW * 0.4 - 16, height: DW * 0.4 - 16, borderRadius: "50%", background: lighten(L.color, 0.75), border: "8px solid #FFFFFF" }} />
                <div style={{ position: "absolute", right: DW * 0.1, top: DH * 0.55, width: 44, height: 44, borderRadius: "50%", background: "#F6C445", border: "6px solid #FFFFFF" }} />
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
};
