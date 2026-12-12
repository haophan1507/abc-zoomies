// "Zoom Zoom ABC" preview (~2:00, no music yet). Letters come in alphabet-song groups
// A-G | H-P | Q-V | W-Z: each group dances together, then its letters take the stage one bar each (100 BPM).
// Each letter drops onto the stage and bounces, shows "Aa" + its word, waves, does its move,
// then springs up and vanishes in a sparkle. Pose changes cross-fade for smooth motion.
import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import { z } from "zod";
import { lighten, mix, theme } from "../theme";
import { ZoomiesBackground } from "../sets/zoomies/Background";
import { BEATS_PER_LETTER, GROUP_LEN, GROUPS, hasArt, LETTERS, letterStart, poseOf, scaleFor, SEC, TOTAL_BEATS, type PoseName } from "./data";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

export const zoomiesSchema = z.object({
  musicFile: z.string().nullable(),
  bpm: z.number().min(40).max(220),
  firstBeatSec: z.number().min(0),
  /** Video length when there is no music file */
  silentSec: z.number().min(10),
});
export type ZoomiesProps = z.infer<typeof zoomiesSchema>;
export const defaultZoomiesProps: ZoomiesProps = { musicFile: null, bpm: 100, firstBeatSec: 0.603, silentSec: Math.ceil((TOTAL_BEATS * 60) / 100 + 0.603 + 0.5) };

const W = 1920;
const CHAR_X = 1290;
const FOOT_Y = 965;
const CHAR_H = 540;
const SLOT_W = 66;
const STRIP_FOOT = 120;
const ICON_H = 60;
const slotX = (i: number) => (W - 26 * SLOT_W) / 2 + SLOT_W / 2 + i * SLOT_W;
const INK = "#3B2A20";
const NEUTRAL = "#6CC6E8"; // stage color between letters (pale sky once washed out)

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
/** ease-out with one gentle overshoot */
const backOut = (t: number) => {
  const x = clamp01(t);
  const c1 = 1.4;
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const popIn = (t: number, dur: number) => (t <= 0 ? 0 : backOut(t / dur));
/** damped wobble after an impact, t in beats since impact */
const wobble = (t: number, amp: number) => (t < 0 || t > 0.8 ? 0 : amp * Math.exp(-t * 7) * Math.cos(t * 22));
/** Stage color for a letter (zebra Z is near-black, so it gets a lavender wash instead) */
const stageColor = (i: number) => (LETTERS[i].upper === "Z" ? "#9C8FE0" : LETTERS[i].color);

const outlineText = (color: string, stroke: number): React.CSSProperties => ({
  fontFamily,
  fontWeight: 700,
  color,
  WebkitTextStroke: `${stroke}px #FFFFFF`,
  paintOrder: "stroke fill",
  textShadow: "0 9px 0 rgba(59,42,32,0.14)",
  lineHeight: 1,
});

// ---------- motion helpers ----------
type Motion = { h: number; sx: number; sy: number; scale: number };
const REST: Motion = { h: 0, sx: 1, sy: 1, scale: 1 };

const FALL = 0.5; // beats to fall onto the stage
const SETTLE: ["c" | "a", number, number][] = [
  ["c", 0.1, 0.16], // contact: squash amount
  ["a", 0.28, 55], // air: bounce height
  ["c", 0.08, 0.07],
  ["a", 0.16, 14],
  ["c", 0.08, 0.025],
];
const DROP_TOTAL = FALL + SETTLE.reduce((s, x) => s + x[1], 0);

/** Fall from fallH px above the floor, land with two soft bounces. t = beats since the fall began. */
const drop = (t: number, fallH: number): Motion => {
  if (t < FALL) {
    const u = clamp01(t / FALL);
    return { h: fallH * (1 - u * u), sx: 1 - 0.05 * u, sy: 1 + 0.08 * u, scale: 1 };
  }
  let tt = t - FALL;
  for (const [kind, dur, amt] of SETTLE) {
    if (tt < dur) {
      const u = tt / dur;
      if (kind === "c") {
        const s = amt * Math.sin(Math.PI * u);
        return { h: 0, sx: 1 + s, sy: 1 - s, scale: 1 };
      }
      return { h: 4 * amt * u * (1 - u), sx: 1, sy: 1, scale: 1 };
    }
    tt -= dur;
  }
  return REST;
};

const LEAVE_T = 0.6;
const SPARKLE_AT = 0.42;
/** Crouch, spring up and shrink into a sparkle. t = beats since leaving began. */
const leave = (t: number, jumpH: number): Motion => {
  if (t < 0.15) {
    const s = 0.12 * smooth(t / 0.15);
    return { h: 0, sx: 1 + s, sy: 1 - s, scale: 1 };
  }
  const u = clamp01((t - 0.15) / (LEAVE_T - 0.15));
  return { h: jumpH * theme.ease.out(u), sx: 1 - 0.06 * (1 - u), sy: 1 + 0.1 * (1 - u), scale: 1 - Math.pow(u, 1.6) };
};

/** Gentle breathing + bob while standing. */
const idle = (b: number, bob: number): Motion => {
  const br = Math.sin(b * Math.PI * 2) * 0.018;
  return { h: (bob * (1 - Math.cos(b * Math.PI * 2))) / 2, sx: 1 - br, sy: 1 + br, scale: 1 };
};

// ---------- poses with cross-fade ----------
type Sched = [number, PoseName][];
type Look = { pose: PoseName; prev: PoseName; fade: number };
const XF = 0.2; // beats of cross-fade between poses
const poseAt = (s: Sched, b: number): Look => {
  let i = 0;
  for (let k = 0; k < s.length; k++) if (b >= s[k][0]) i = k;
  return { pose: s[i][1], prev: i > 0 ? s[i - 1][1] : s[i][1], fade: i > 0 ? clamp01((b - s[i][0]) / XF) : 1 };
};
const still = (pose: PoseName): Look => ({ pose, prev: pose, fade: 1 });

// ---------- characters ----------
type CharProps = {
  upper: string;
  look: Look;
  x: number;
  footY: number;
  height: number;
  rot?: number;
  sx?: number;
  sy?: number;
  opacity?: number;
};

/** Stand-in for letters whose art is not generated yet (U, Z): a chunky font letter with a face. */
const FallbackChar: React.FC<CharProps> = ({ upper, look, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 }) => {
  const L = LETTERS[upper.charCodeAt(0) - 65];
  const w = height * 0.82;
  const closed = look.pose === "jump" || look.pose === "action";
  const eye = (dx: number): React.CSSProperties => ({
    position: "absolute",
    left: w / 2 + dx * height - height * 0.035,
    top: height * 0.3,
    width: height * 0.07,
    height: closed ? height * 0.025 : height * 0.08,
    borderRadius: 99,
    background: INK,
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: footY - height,
        width: w,
        height,
        transformOrigin: `${w / 2}px ${height}px`,
        transform: `rotate(${rot + (look.pose === "lean" ? -8 : 0)}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    >
      <div style={{ position: "absolute", inset: 0, textAlign: "center", fontSize: height * 1.12, fontFamily, fontWeight: 700, lineHeight: 1, color: L.color, WebkitTextStroke: `${height * 0.022}px #5A3A28`, marginTop: -height * 0.1 }}>
        {upper}
      </div>
      <div style={eye(-0.09)} />
      <div style={eye(0.09)} />
      <div style={{ position: "absolute", left: w / 2 - height * 0.2, top: height * 0.4, width: height * 0.09, height: height * 0.05, borderRadius: 99, background: "#FF9DB5" }} />
      <div style={{ position: "absolute", left: w / 2 + height * 0.11, top: height * 0.4, width: height * 0.09, height: height * 0.05, borderRadius: 99, background: "#FF9DB5" }} />
      <div style={{ position: "absolute", left: w / 2 - height * 0.04, top: height * 0.4, width: height * 0.08, height: height * 0.05, borderRadius: `0 0 ${height}px ${height}px`, background: INK }} />
      {[-1, 1].map((s) => (
        <div key={s} style={{ position: "absolute", left: w / 2 + s * height * 0.14 - height * 0.07, top: height * 0.96, width: height * 0.14, height: height * 0.07, borderRadius: 99, background: "#E8453C", border: `${height * 0.01}px solid #5A3A28` }} />
      ))}
    </div>
  );
};

const PoseImg: React.FC<{ upper: string; pose: PoseName; x: number; footY: number; height: number; rot: number; sx: number; sy: number; opacity: number }> = ({ upper, pose, x, footY, height, rot, sx, sy, opacity }) => {
  const m = poseOf(upper, pose);
  const s = scaleFor(upper, height);
  const h = m.h * s;
  return (
    <Img
      src={staticFile(m.file)}
      style={{
        position: "absolute",
        left: x - m.comX * s,
        top: footY - h,
        width: m.w * s,
        height: h,
        transformOrigin: `${m.comX * s}px ${h}px`,
        transform: `rotate(${rot}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    />
  );
};

const Char: React.FC<CharProps> = (p) => {
  if (!hasArt(p.upper)) return <FallbackChar {...p} />;
  const { upper, look, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 } = p;
  const common = { upper, x, footY, height, rot, sx, sy };
  if (look.fade >= 1 || look.prev === look.pose) return <PoseImg {...common} pose={look.pose} opacity={opacity} />;
  // old pose stays solid underneath while the new one fades in on top, then fades out
  return (
    <>
      <PoseImg {...common} pose={look.prev} opacity={opacity * (look.fade < 0.5 ? 1 : 2 * (1 - look.fade))} />
      <PoseImg {...common} pose={look.pose} opacity={opacity * look.fade} />
    </>
  );
};

const Shadow: React.FC<{ x: number; y: number; w: number; lift: number }> = ({ x, y, w, lift }) => {
  const k = 1 / (1 + lift / 250);
  return (
    <div
      style={{
        position: "absolute",
        left: x - (w * k) / 2,
        top: y - 12 * k,
        width: w * k,
        height: 24 * k,
        borderRadius: "50%",
        background: "rgba(59,42,32,0.16)",
        opacity: k,
      }}
    />
  );
};

/** A character driven by a Motion (height off the floor, squash and overall scale). */
const Actor: React.FC<{ upper: string; look: Look; x: number; footY: number; height: number; m: Motion; rot?: number }> = ({ upper, look, x, footY, height, m, rot = 0 }) => {
  if (m.scale <= 0.01) return null;
  const fy = footY - m.h - (1 - m.scale) * height * 0.5; // shrink toward the middle of the body
  return (
    <>
      <Shadow x={x} y={footY} w={height * 0.55 * m.scale} lift={m.h} />
      <Char upper={upper} look={look} x={x} footY={fy} height={height} rot={rot} sx={m.sx * m.scale} sy={m.sy * m.scale} />
    </>
  );
};

const starD = (() => {
  const pts: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = k % 2 === 0 ? 50 : 24;
    pts.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
})();

/** Stars bursting outward. t = beats since the burst. */
const Sparkle: React.FC<{ x: number; y: number; t: number; color: string; size: number }> = ({ x, y, t, color, size }) => {
  if (t < 0 || t > 0.9) return null;
  const p = theme.ease.out(t / 0.9);
  return (
    <>
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2 + 0.4;
        const d = size * (0.15 + 0.9 * p);
        const s = size * 0.34 * (k % 2 ? 0.7 : 1) * (1 - 0.6 * p);
        return (
          <svg
            key={k}
            viewBox="0 0 100 100"
            width={s}
            height={s}
            style={{ position: "absolute", left: x + Math.cos(a) * d - s / 2, top: y + Math.sin(a) * d - s / 2, rotate: `${p * 90}deg`, opacity: 1 - p * p }}
          >
            <path d={starD} fill={k % 2 ? "#FFFFFF" : color} stroke={k % 2 ? color : "#FFFFFF"} strokeWidth={6} strokeLinejoin="round" />
          </svg>
        );
      })}
    </>
  );
};

/** Little dust puffs at the feet on landing. t = beats since touchdown. */
const Puff: React.FC<{ x: number; y: number; t: number; spread: number }> = ({ x, y, t, spread }) => {
  if (t < 0 || t > 0.7) return null;
  const p = theme.ease.out(t / 0.7);
  return (
    <>
      {[-1, 1].map((side) =>
        [0, 1].map((k) => {
          const r = (18 + k * 10) * (0.6 + p * 0.8) * (spread / 300);
          const cx = x + side * (spread * 0.35 + p * spread * (0.4 + k * 0.25));
          const cy = y - r * 0.6 - k * 8 - p * 10;
          return (
            <div
              key={`${side}${k}`}
              style={{ position: "absolute", left: cx - r, top: cy - r, width: r * 2, height: r * 2, borderRadius: "50%", background: "#FFFFFF", opacity: 0.9 * (1 - p) }}
            />
          );
        }),
      )}
    </>
  );
};

const PASTEL = ["#FF8FA8", "#FFC23D", "#7ED6A6", "#6EC3EA", "#B79BF0", "#FF9F5B"];
const Confetti: React.FC<{ t: number; seed: string; count?: number }> = ({ t, seed, count = 70 }) => {
  if (t < 0) return null;
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const delay = random(`${seed}d${k}`) * 3;
        const tt = t - delay;
        if (tt < 0) return null;
        const speed = 90 + random(`${seed}s${k}`) * 110;
        const y = -40 + ((tt * speed) % 1180);
        const x = random(`${seed}x${k}`) * W + Math.sin(tt * 1.2 + k) * 50;
        const s = 14 + random(`${seed}z${k}`) * 14;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: s,
              height: s * 0.6,
              borderRadius: 3,
              rotate: `${tt * 120 + k * 37}deg`,
              background: PASTEL[k % PASTEL.length],
            }}
          />
        );
      })}
    </>
  );
};

// ---------- top strip: letters met so far ----------
const Strip: React.FC<{ beat: number }> = ({ beat }) => {
  const fadeIn = smooth((beat - SEC.firstLetter + 1) / 1.5);
  const fadeOut = smooth((beat - SEC.finalChorus) / 1.5);
  if (fadeIn <= 0 || fadeOut >= 1) return null;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fadeIn * (1 - fadeOut) }}>
      <div
        style={{
          position: "absolute",
          left: slotX(0) - SLOT_W / 2 - 14,
          width: 26 * SLOT_W + 28,
          top: 34,
          height: 104,
          borderRadius: 52,
          background: "rgba(255,255,255,0.6)",
        }}
      />
      {LETTERS.map((L, i) => {
        const got = beat - (letterStart(i) + BEATS_PER_LETTER);
        const curAmt = smooth((beat - letterStart(i) + 0.3) / 0.4) * (1 - smooth(got / 0.3));
        return (
          <React.Fragment key={L.upper}>
            {got < 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: slotX(i) - 26,
                  top: 60,
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  background: mix("#FFFFFF", L.color, curAmt),
                  textAlign: "center",
                  fontFamily,
                  fontWeight: 700,
                  fontSize: 34,
                  lineHeight: "52px",
                  color: mix("#BCB2AA", "#FFFFFF", curAmt),
                  scale: 1 + 0.18 * curAmt,
                }}
              >
                {L.upper}
              </div>
            ) : (
              <Char upper={L.upper} look={still("stand")} x={slotX(i)} footY={STRIP_FOOT} height={ICON_H * popIn(got, 0.5)} sy={1 + wobble(got, 0.2)} sx={1 - wobble(got, 0.2)} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ---------- one letter on stage (one bar) ----------
const EXIT = 3.25; // beat inside the bar where the letter springs away
const LETTER_SCHED: Sched = [
  [-9, "jump"],
  [FALL - 0.05, "stand"],
  [1, "wave"],
  [2, "action"],
  [EXIT + 0.1, "jump"],
];

const LetterScene: React.FC<{ i: number; b: number }> = ({ i, b }) => {
  const L = LETTERS[i];
  const tDrop = b + FALL;
  let m: Motion;
  if (b >= EXIT) m = leave(b - EXIT, 260);
  else if (tDrop < DROP_TOTAL) m = drop(tDrop, 950);
  else m = idle(b, 10);
  const look = poseAt(LETTER_SCHED, b);
  const rot = b > 0.7 && b < EXIT ? Math.sin(b * Math.PI) * 2.5 * smooth((b - 0.7) / 0.4) : 0;

  // text
  const bigPop = popIn(b, 0.55);
  const lowPop = popIn(b - 0.45, 0.55);
  const wordPop = popIn(b - 1, 0.6);
  const textOut = 1 - smooth((b - EXIT) / 0.4);
  const float = Math.sin(b * Math.PI * 0.5) * 6;
  const glow = smooth((b + 0.2) / 0.6) * textOut;
  const wordSize = L.word.length > 6 ? 126 : 150;

  return (
    <>
      {/* soft colored halo behind the character */}
      <div
        style={{
          position: "absolute",
          left: CHAR_X - 420,
          top: FOOT_Y - CHAR_H / 2 - 420,
          width: 840,
          height: 840,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${lighten(stageColor(i), 0.72)}CC 0%, ${lighten(stageColor(i), 0.85)}00 66%)`,
          opacity: glow,
        }}
      />

      {/* big "Aa" */}
      <div
        style={{
          position: "absolute",
          left: 110,
          width: 860,
          top: 190,
          textAlign: "center",
          fontSize: 320,
          ...outlineText(L.color, 22),
          scale: bigPop * (0.85 + 0.15 * textOut),
          opacity: clamp01(bigPop * 2) * textOut,
          translate: `0 ${float}px`,
        }}
      >
        {L.upper}
        <span style={{ display: "inline-block", fontSize: 270, marginLeft: 26, scale: lowPop, opacity: clamp01(lowPop * 2) }}>{L.lower}</span>
      </div>

      {/* word card: just the word */}
      <div
        style={{
          position: "absolute",
          left: 180,
          width: 720,
          top: 640,
          height: 220,
          borderRadius: 64,
          background: "rgba(255,255,255,0.94)",
          border: `6px solid ${lighten(L.color, 0.55)}`,
          boxShadow: "0 12px 0 rgba(59,42,32,0.1)",
          textAlign: "center",
          scale: wordPop * (0.85 + 0.15 * textOut),
          opacity: clamp01(wordPop * 2) * textOut,
          translate: `0 ${-float}px`,
        }}
      >
        <div style={{ fontFamily, fontWeight: 700, fontSize: wordSize, color: INK, lineHeight: "208px" }}>
          {L.word.split("").map((ch, k) => (
            <span key={k} style={{ color: k === L.hi ? L.color : INK }}>
              {ch}
            </span>
          ))}
        </div>
      </div>

      <Puff x={CHAR_X} y={FOOT_Y} t={b} spread={CHAR_H * 0.55} />
      <Actor upper={L.upper} look={look} x={CHAR_X} footY={FOOT_Y} height={CHAR_H} m={m} rot={rot} />
      <Sparkle x={CHAR_X} y={FOOT_Y - 260 - CHAR_H * 0.5} t={b - EXIT - SPARKLE_AT} color={L.color} size={240} />
    </>
  );
};

// ---------- group dance (choruses + finale) ----------
type Home = { x: number; y: number; h: number };
const DANCE: PoseName[] = ["wave", "jump", "action", "stand", "lean", "wave", "action", "jump"];

const Group: React.FC<{
  c: number;
  ids: number[];
  homes: Home[];
  dropStep: number;
  callStart: number;
  callStep: number;
  exitAt: number;
}> = ({ c, ids, homes, dropStep, callStart, callStep, exitAt }) => (
  <>
    {ids.map((i, k) => {
      const L = LETTERS[i];
      const home = homes[k];
      const t = c - 0.2 - k * dropStep;
      if (t < 0) return null;
      const settled = 0.2 + k * dropStep + DROP_TOTAL;
      const sched: Sched = [
        [-9, "jump"],
        [0.2 + k * dropStep + FALL - 0.05, "stand"],
      ];
      for (let j = 1; j < 14; j++) if (j * 2 > settled + 0.3) sched.push([j * 2, DANCE[(j - 1) % DANCE.length]]);
      let look = poseAt(sched, c);
      let m: Motion;
      let rot = 0;
      const te = c - exitAt - k * 0.07;
      if (te >= 0) {
        m = leave(te, 180);
        look = poseAt([[-9, look.pose], [0.1, "jump"]], te);
      } else if (t < DROP_TOTAL) {
        m = drop(t, 750);
      } else {
        const jumping = look.pose === "jump";
        m = idle(c, 8);
        if (jumping) m = { ...m, h: 40 * Math.abs(Math.sin(Math.PI * c)) };
        rot = Math.sin(c * Math.PI * 0.5 + k * 0.6) * 4 * smooth((c - settled) / 0.5);
        // roll call: each letter in turn does a happy hop
        const u = (c - callStart - k * callStep) / 0.9;
        if (u > 0 && u < 1) {
          const hop = Math.sin(Math.PI * u);
          m = { ...m, h: m.h + 100 * hop, sy: m.sy + 0.05 * hop, sx: m.sx - 0.03 * hop };
        }
      }
      return (
        <React.Fragment key={L.upper}>
          <Puff x={home.x} y={home.y} t={t - FALL} spread={home.h * 0.5} />
          <Actor upper={L.upper} look={look} x={home.x} footY={home.y} height={home.h} m={m} rot={rot} />
          <Sparkle x={home.x} y={home.y - 180 - home.h * 0.5} t={te - SPARKLE_AT} color={L.color} size={home.h * 0.6} />
        </React.Fragment>
      );
    })}
  </>
);

/** Letters above the dancers; each one grows while its character hops in the roll call. */
const LetterRow: React.FC<{ c: number; ids: number[]; xs: number[]; top: number; size: number; dropStep: number; callStart: number; callStep: number; outAt: number }> = ({
  c,
  ids,
  xs,
  top,
  size,
  dropStep,
  callStart,
  callStep,
  outAt,
}) => {
  const out = 1 - smooth((c - outAt) / 0.5);
  if (out <= 0) return null;
  return (
    <>
      {ids.map((i, k) => {
        const L = LETTERS[i];
        const p = popIn(c - 0.2 - k * dropStep - FALL, 0.5);
        const u = (c - callStart - k * callStep) / 0.9;
        const call = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
        return (
          <div
            key={L.upper}
            style={{
              position: "absolute",
              left: xs[k] - size,
              width: size * 2,
              top,
              textAlign: "center",
              fontSize: size,
              ...outlineText(L.color, size * 0.14),
              scale: p * (1 + 0.35 * call) * out,
              translate: `0 ${-call * size * 0.2}px`,
              opacity: clamp01(p * 2) * out,
            }}
          >
            {L.upper}
          </div>
        );
      })}
    </>
  );
};

const rowHomes = (n: number): Home[] => {
  // small groups get bigger, more spread-out characters
  const gap = Math.min(n <= 4 ? 340 : n <= 6 ? 270 : 225, 1780 / n);
  const h = n <= 4 ? 320 : n <= 6 ? 285 : n > 8 ? 225 : 255;
  return Array.from({ length: n }, (_, k) => ({ x: W / 2 + (k - (n - 1) / 2) * gap, y: FOOT_Y, h }));
};

const Chorus: React.FC<{ c: number; ids: number[] }> = ({ c, ids }) => {
  const homes = rowHomes(ids.length);
  const cfg = { dropStep: 0.22, callStart: 4, callStep: Math.min(2, 9 / ids.length) }; // roll call spans ~9 beats
  return (
    <>
      <LetterRow c={c} ids={ids} xs={homes.map((h) => h.x)} top={300} size={150} outAt={14.3} {...cfg} />
      <Group c={c} ids={ids} homes={homes} exitAt={14.5} {...cfg} />
    </>
  );
};

const FIN_ROWS = [9, 9, 8];
const FIN_FOOT = [600, 790, 985];
const finHomes: Home[] = (() => {
  const out: Home[] = [];
  FIN_ROWS.forEach((n, r) => {
    for (let k = 0; k < n; k++) out.push({ x: W / 2 + (k - (n - 1) / 2) * 198, y: FIN_FOOT[r], h: 175 + r * 10 });
  });
  return out;
})();
const FIN_EXIT = 16.3;

/** Final chorus and goodbye: all 26 drop in, roll call A to Z, then sparkle away. c = beats since final chorus. */
const Finale: React.FC<{ c: number }> = ({ c }) => {
  const ids = LETTERS.map((_, i) => i);
  const cfg = { dropStep: 0.1, callStart: 4, callStep: 0.42 };
  const byePop = popIn(c - FIN_EXIT - 2.6, 0.7);
  return (
    <>
      <Confetti t={c} seed="fin" count={70} />
      <LetterRow c={c} ids={ids} xs={ids.map((_, k) => slotX(k))} top={70} size={60} outAt={FIN_EXIT - 0.3} {...cfg} />
      <Group c={c} ids={ids} homes={finHomes} exitAt={FIN_EXIT} {...cfg} />
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: 400,
          textAlign: "center",
          fontSize: 190,
          ...outlineText("#3D8FD6", 22),
          scale: byePop,
          opacity: clamp01(byePop * 2),
          translate: `0 ${Math.sin(c * Math.PI * 0.5) * 8}px`,
        }}
      >
        See you soon!
      </div>
    </>
  );
};

// ---------- intro: title + three friends ----------
const TITLE = "Zoom Zoom ABC";
const INTRO_CAST = [
  { u: "A", x: 560 },
  { u: "O", x: 960 },
  { u: "X", x: 1360 },
];
const Intro: React.FC<{ beat: number }> = ({ beat }) => {
  const up = smooth((beat - 6.9) / 0.9);
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: W, top: 150, textAlign: "center", translate: `0 ${-up * 320}px`, opacity: 1 - up }}>
        {TITLE.split("").map((ch, k) => {
          const t = beat + 0.4 - k * 0.12;
          if (ch === " ") return <span key={k} style={{ display: "inline-block", width: 60 }} />;
          const m = t < 0 ? { ...REST, h: 2000 } : t < DROP_TOTAL ? drop(t, 420) : idle(beat + k * 0.15, 10);
          return (
            <span
              key={k}
              style={{
                display: "inline-block",
                fontSize: 210,
                ...outlineText(LETTERS[(k * 5) % 26].color, 20),
                translate: `0 ${-m.h}px`,
                transformOrigin: "50% 100%",
                scale: `${m.sx} ${m.sy}`,
                opacity: t < 0 ? 0 : 1,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      {INTRO_CAST.map(({ u, x }, k) => {
        const start = 1.2 + k * 0.3;
        const t = beat - start;
        if (t < 0) return null;
        const te = beat - 6.4 - k * 0.15;
        let m: Motion;
        if (te >= 0) m = leave(te, 220);
        else if (t < DROP_TOTAL) m = drop(t, 950);
        else m = idle(beat, 10);
        const look = poseAt(
          [
            [-9, "jump"],
            [start + FALL - 0.05, "stand"],
            [3.4 + k * 0.2, "wave"],
            [5 + k * 0.2, "action"],
            [6.5 + k * 0.15, "jump"],
          ],
          beat,
        );
        const L = LETTERS[u.charCodeAt(0) - 65];
        return (
          <React.Fragment key={u}>
            <Puff x={x} y={FOOT_Y} t={t - FALL} spread={180} />
            <Actor upper={u} look={look} x={x} footY={FOOT_Y} height={330} m={m} rot={te < 0 && t > DROP_TOTAL ? Math.sin(beat * Math.PI + k) * 3 : 0} />
            <Sparkle x={x} y={FOOT_Y - 220 - 165} t={te - SPARKLE_AT} color={L.color} size={180} />
          </React.Fragment>
        );
      })}
    </>
  );
};

// ---------- root ----------
const CHORUSES = GROUPS.map((ids, g) => ({ start: SEC.groups[g], ids }));

/** Stage color keyframes: neutral during intro/choruses, each letter's own color during its bar. */
const COLOR_KEYS: { at: number; c: string }[] = [
  { at: -99, c: NEUTRAL },
  ...CHORUSES.map((ch) => ({ at: ch.start - 0.6, c: NEUTRAL })),
  ...LETTERS.map((_, i) => ({ at: letterStart(i) - 0.6, c: stageColor(i) })),
  { at: SEC.finalChorus - 0.6, c: NEUTRAL },
].sort((a, b) => a.at - b.at);

const stageColorAt = (beat: number) => {
  let k = 0;
  for (let j = 0; j < COLOR_KEYS.length; j++) if (beat >= COLOR_KEYS[j].at) k = j;
  if (k === 0) return COLOR_KEYS[0].c;
  return mix(COLOR_KEYS[k - 1].c, COLOR_KEYS[k].c, smooth((beat - COLOR_KEYS[k].at) / 1.2));
};

export const zoomiesDurationFrames = (p: ZoomiesProps, fps: number) => Math.ceil(p.silentSec * fps);

export const ZoomiesABC: React.FC<ZoomiesProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const beat = ((frame / fps - props.firstBeatSec) * props.bpm) / 60;
  const fadeEnd = interpolate(frame, [durationInFrames - 20, durationInFrames - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const active = LETTERS.map((_, i) => i).filter((i) => {
    const b = beat - letterStart(i);
    return b >= -FALL && b < EXIT + LEAVE_T;
  });
  const chorus = CHORUSES.find((ch) => beat >= ch.start && beat < ch.start + GROUP_LEN);

  return (
    <AbsoluteFill style={{ opacity: fadeEnd, backgroundColor: "#000" }}>
      <AbsoluteFill>
        <ZoomiesBackground beat={beat} color={stageColorAt(beat)} />
        <Strip beat={beat} />
        {beat < SEC.groups[0] ? <Intro beat={beat} /> : null}
        {chorus ? <Chorus c={beat - chorus.start} ids={chorus.ids} /> : null}
        {active.map((i) => (
          <LetterScene key={i} i={i} b={beat - letterStart(i)} />
        ))}
        {beat >= SEC.finalChorus ? <Finale c={beat - SEC.finalChorus} /> : null}
      </AbsoluteFill>
      {props.musicFile ? <Audio src={staticFile(props.musicFile)} /> : null}
    </AbsoluteFill>
  );
};
