// "Sprout ABC": ~2 minute kids ABC video built from the Gemini character poses.
// Timeline in beats:  intro 8 | 26 letters x 8 | finale 16   (232 beats = 2:06 at 110 BPM)
// Each letter: hop in -> "Aa" + word -> blink / wink -> jump + burst -> spin -> wave -> fly to the top strip.
import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import { z } from "zod";
import { Background } from "../components/Background";
import { defaultSongProps, secToBeat, SongContext, type SongProps } from "../song";
import { lighten, theme } from "../theme";
import { LETTERS, poseOf, scaleFor, type PoseName } from "./data";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"], subsets: ["latin"] });

export const sproutSchema = z.object({
  musicFile: z.string().nullable(),
  bpm: z.number().min(40).max(220),
  firstBeatSec: z.number().min(0),
});
export type SproutProps = z.infer<typeof sproutSchema>;
export const defaultSproutProps: SproutProps = { musicFile: null, bpm: 110, firstBeatSec: 0 };

const W = 1920;
const INTRO = 8;
const BPL = 8; // beats per letter
const OUTRO = 16;
const OUTRO_START = INTRO + 26 * BPL;
export const TOTAL_BEATS = OUTRO_START + OUTRO;

export const sproutDurationFrames = (p: SproutProps, fps: number) =>
  Math.ceil((p.firstBeatSec + (TOTAL_BEATS * 60) / p.bpm) * fps) + 10;

// ---------- layout ----------
const CHAR_X = 1260;
const FOOT_Y = 975;
const CHAR_H = 520;
const SLOT_W = 68;
const STRIP_FOOT = 118;
const ICON_H = 58;
const slotX = (i: number) => (W - 26 * SLOT_W) / 2 + SLOT_W / 2 + i * SLOT_W;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** damped wobble after an impact, t in beats since impact */
const wobble = (t: number, amp: number) => (t < 0 || t > 0.8 ? 0 : amp * Math.exp(-t * 7) * Math.cos(t * 22));
/** spring-like pop 0 -> 1 with overshoot, t in beats */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-t * 7) * Math.cos(t * 9));

// ---------- building blocks ----------
type PoseProps = {
  upper: string;
  pose: PoseName;
  x: number;
  footY: number;
  height: number;
  rot?: number;
  sx?: number;
  sy?: number;
  opacity?: number;
};

const PoseImg: React.FC<PoseProps> = ({ upper, pose, x, footY, height, rot = 0, sx = 1, sy = 1, opacity = 1 }) => {
  const m = poseOf(upper, pose);
  const s = scaleFor(upper, height);
  const w = m.w * s;
  const h = m.h * s;
  return (
    <Img
      src={staticFile(m.file)}
      style={{
        position: "absolute",
        left: x - m.comX * s,
        top: footY - h,
        width: w,
        height: h,
        transformOrigin: `${m.comX * s}px ${h}px`,
        transform: `rotate(${rot}deg) scale(${sx}, ${sy})`,
        opacity,
      }}
    />
  );
};

const Shadow: React.FC<{ x: number; y: number; w: number; lift: number; opacity?: number }> = ({ x, y, w, lift, opacity = 1 }) => {
  const k = 1 / (1 + lift / 220);
  return (
    <div
      style={{
        position: "absolute",
        left: x - (w * k) / 2,
        top: y - 14 * k,
        width: w * k,
        height: 28 * k,
        borderRadius: "50%",
        background: "rgba(120,70,20,0.28)",
        opacity: opacity * k,
      }}
    />
  );
};

/** Expanding ring + flying stars. t = beats since trigger */
const Burst: React.FC<{ x: number; y: number; t: number; color: string; size: number }> = ({ x, y, t, color, size }) => {
  if (t < 0 || t > 1.1) return null;
  const p = theme.ease.out(Math.min(1, t / 1.1));
  const fade = 1 - p;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - size * (0.25 + p),
          top: y - size * (0.25 + p),
          width: size * (0.5 + 2 * p),
          height: size * (0.5 + 2 * p),
          borderRadius: "50%",
          border: `${Math.max(2, 16 * fade)}px solid ${color}`,
          opacity: fade,
        }}
      />
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2 + 0.3;
        const d = size * (0.3 + 1.3 * p);
        const s = 26 * (1 - 0.5 * p);
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x + Math.cos(a) * d - s / 2,
              top: y + Math.sin(a) * d - s / 2,
              width: s,
              height: s,
              borderRadius: 6,
              rotate: `${45 + p * 180}deg`,
              background: k % 2 === 0 ? color : theme.letterColors[(k * 3) % theme.letterColors.length],
              opacity: fade,
            }}
          />
        );
      })}
    </>
  );
};

/** Falling confetti. t = beats since start, dur = beats it keeps spawning */
const Confetti: React.FC<{ t: number; seed: string; count?: number }> = ({ t, seed, count = 70 }) => {
  if (t < 0) return null;
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const delay = random(`${seed}d${k}`) * 1.5;
        const tt = t - delay;
        if (tt < 0) return null;
        const speed = 140 + random(`${seed}s${k}`) * 160; // px per beat
        const y = -40 + tt * speed;
        if (y > 1120) return null;
        const x = random(`${seed}x${k}`) * W + Math.sin(tt * 2 + k) * 40;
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
              rotate: `${tt * 200 + k * 37}deg`,
              background: theme.letterColors[k % theme.letterColors.length],
            }}
          />
        );
      })}
    </>
  );
};

const outlineText = (color: string, stroke: number): React.CSSProperties => ({
  fontFamily,
  fontWeight: 700,
  color,
  WebkitTextStroke: `${stroke}px #FFFFFF`,
  paintOrder: "stroke fill",
  textShadow: "0 10px 0 rgba(43,35,80,0.18)",
  lineHeight: 1,
});

// ---------- top strip: letters collected so far ----------
const Strip: React.FC<{ beat: number }> = ({ beat }) => {
  const fadeOut = clamp01((beat - OUTRO_START) / 1.5);
  const fadeIn = clamp01((beat - INTRO + 1) / 1);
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
          background: "rgba(255,255,255,0.32)",
        }}
      />
      {LETTERS.map((L, i) => {
        const got = beat - (INTRO + (i + 1) * BPL);
        const current = beat >= INTRO + i * BPL && got < 0;
        return (
          <React.Fragment key={L.upper}>
            {got < 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: slotX(i) - 26,
                  top: 58,
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  background: current ? "#FFFFFF" : "rgba(255,255,255,0.45)",
                  textAlign: "center",
                  fontFamily,
                  fontWeight: 700,
                  fontSize: 34,
                  lineHeight: "52px",
                  color: current ? L.color : "rgba(43,35,80,0.35)",
                  scale: current ? 1.15 : 1,
                }}
              >
                {L.upper}
              </div>
            ) : (
              <PoseImg upper={L.upper} pose="stand" x={slotX(i)} footY={STRIP_FOOT} height={ICON_H} sy={1 + wobble(got, 0.25)} sx={1 - wobble(got, 0.25)} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ---------- one letter on stage ----------
const LetterScene: React.FC<{ i: number; b: number }> = ({ i, b }) => {
  const L = LETTERS[i];
  let pose: PoseName = "stand";
  let x = CHAR_X;
  let footY = FOOT_Y;
  let h = CHAR_H;
  let lift = 0;
  let rot = 0;
  let sx = 1;
  let sy = 1;

  if (b < 1) {
    // hop in from the right
    const t = theme.ease.out(clamp01(b));
    pose = "jump";
    x = lerp(2250, CHAR_X, t);
    lift = Math.sin(Math.PI * t) * 300;
    rot = lerp(18, 0, t);
  } else if (b < 4) {
    // on stage: bounce to the beat, blink twice, wink once
    const f = b - Math.floor(b);
    lift = Math.sin(Math.PI * f) * 16;
    const land = wobble(b - 1, 0.16) + wobble(f, 0.04);
    sx = 1 + land;
    sy = 1 - land;
    if ((b > 1.55 && b < 1.72) || (b > 3.3 && b < 3.47)) pose = "blink";
    if (b > 2.2 && b < 2.95) {
      pose = "wink";
      rot = -5 * Math.sin(Math.PI * clamp01((b - 2.2) / 0.75));
    }
  } else if (b < 5) {
    // big jump
    const t = b - 4;
    pose = t < 0.92 ? "jump" : "stand";
    lift = Math.sin(Math.PI * clamp01(t / 0.92)) * 260;
    const land = wobble(t - 0.92, 0.18);
    sx = 1 + land;
    sy = 1 - land;
  } else if (b < 6) {
    // spin: flip around the vertical axis once
    const t = theme.ease.inOut(clamp01(b - 5));
    pose = "spin";
    sx = Math.cos(t * Math.PI * 2);
    if (Math.abs(sx) < 0.08) sx = sx < 0 ? -0.08 : 0.08;
    lift = Math.sin(Math.PI * t) * 60;
  } else if (b < 7) {
    // wave hello
    pose = "wave";
    rot = Math.sin((b - 6) * Math.PI * 4) * 5;
    lift = Math.abs(Math.sin((b - 6) * Math.PI * 2)) * 12;
  } else {
    // fly up into the strip slot
    const t = theme.ease.inOut(clamp01(b - 7));
    pose = "jump";
    x = lerp(CHAR_X, slotX(i), t);
    footY = lerp(FOOT_Y, STRIP_FOOT, t);
    h = lerp(CHAR_H, ICON_H, t);
    lift = Math.sin(Math.PI * t) * 220;
    rot = 360 * t;
  }

  // text side
  const tIn = b - 1;
  const bigPop = pop(tIn / 0.8);
  const wordPop = pop((b - 2) / 0.8);
  const textOut = 1 - clamp01((b - 7) / 0.4);
  const f = b - Math.floor(b);
  const beatPulse = b > 1 && b < 7 ? Math.exp(-f * 6) : 0;

  const glow = clamp01(tIn / 0.5) * textOut;

  return (
    <>
      {/* colored glow behind the character */}
      <div
        style={{
          position: "absolute",
          left: CHAR_X - 380,
          top: FOOT_Y - CHAR_H / 2 - 380,
          width: 760,
          height: 760,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${lighten(L.color, 0.55)} 0%, ${lighten(L.color, 0.75)}00 68%)`,
          opacity: glow * (0.75 + 0.25 * beatPulse),
          scale: 0.9 + 0.1 * beatPulse,
        }}
      />

      {/* big letters */}
      <div
        style={{
          position: "absolute",
          left: 120,
          width: 820,
          top: 170,
          textAlign: "center",
          fontSize: 330,
          ...outlineText(L.color, 22),
          scale: bigPop * textOut * (1 + 0.035 * beatPulse),
          opacity: clamp01(bigPop * 2) * textOut,
        }}
      >
        {L.upper}
        <span style={{ fontSize: 280, marginLeft: 30 }}>{L.lower}</span>
      </div>

      {/* "A is for Apple" card */}
      <div
        style={{
          position: "absolute",
          left: 170,
          width: 720,
          top: 600,
          height: 290,
          borderRadius: 60,
          background: "rgba(255,255,255,0.92)",
          boxShadow: "0 14px 0 rgba(43,35,80,0.14)",
          textAlign: "center",
          scale: wordPop * textOut,
          opacity: clamp01(wordPop * 2) * textOut,
        }}
      >
        <div style={{ fontFamily, fontWeight: 600, fontSize: 58, color: theme.colors.ink, marginTop: 34, opacity: 0.75 }}>
          {L.upper} is for
        </div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: L.word.length > 7 ? 104 : 128, color: theme.colors.ink, marginTop: 10, lineHeight: 1 }}>
          <span style={{ color: L.color }}>{L.word[0]}</span>
          {L.word.slice(1)}
        </div>
      </div>

      <Shadow x={x} y={footY} w={h * 0.62} lift={lift} opacity={b < 7 ? 1 : 1 - clamp01((b - 7) * 3)} />
      <Burst x={CHAR_X} y={FOOT_Y - CHAR_H * 0.55 - 120} t={b - 4.05} color={L.color} size={240} />
      <Burst x={CHAR_X} y={FOOT_Y - CHAR_H * 0.5} t={b - 1} color={lighten(L.color, 0.2)} size={160} />
      <PoseImg upper={L.upper} pose={pose} x={x} footY={footY - lift} height={h} rot={rot} sx={sx} sy={sy} />
    </>
  );
};

// ---------- intro ----------
const TITLE = "ABC Song";
const Intro: React.FC<{ beat: number }> = ({ beat }) => {
  const out = clamp01((beat - 7.2) / 0.7);
  const xs = [520, 960, 1400];
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: W, top: 120, textAlign: "center", opacity: 1 - out }}>
        {TITLE.split("").map((ch, k) => {
          const t = beat - k * 0.12;
          const p = pop(t / 0.9);
          const bob = Math.sin(Math.max(0, beat - 1) * Math.PI) * 10 * (k % 2 ? 1 : -1);
          return (
            <span
              key={k}
              style={{
                display: "inline-block",
                fontSize: 220,
                ...outlineText(theme.letterColors[k % theme.letterColors.length], 20),
                scale: p,
                translate: `0 ${bob - out * 300}px`,
                width: ch === " " ? 70 : undefined,
              }}
            >
              {ch === " " ? " " : ch}
            </span>
          );
        })}
        <br />
        <div
          style={{
            display: "inline-block",
            marginTop: 30,
            padding: "14px 46px",
            borderRadius: 50,
            background: "#FFFFFF",
            fontFamily,
            fontWeight: 700,
            fontSize: 66,
            color: theme.colors.ink,
            scale: pop((beat - 1.2) / 0.8),
          }}
        >
          with the Sprout Friends
        </div>
      </div>
      {["A", "B", "C"].map((u, k) => {
        const start = 1 + k;
        const t = beat - start;
        if (t < 0) return null;
        const xIn = theme.ease.out(clamp01(t));
        let pose: PoseName = t < 1 ? "jump" : "stand";
        let lift = t < 1 ? Math.sin(Math.PI * xIn) * 260 : Math.sin(Math.PI * ((beat % 1) + 0)) * 14;
        const x = lerp(k === 1 ? 960 : k === 0 ? -200 : 2120, xs[k], xIn);
        const footY = lerp(1250, 1000, xIn);
        let rot = 0;
        if (beat >= 4.5 && beat < 5.5) pose = k === 1 ? "wink" : "blink";
        if (beat >= 5.5 && beat < 6.5) pose = "wave";
        if (beat >= 6.5) {
          const e = theme.ease.in(clamp01((beat - 6.5) / 1.3));
          pose = "jump";
          lift = e * 1100;
          rot = (k - 1) * 25 * e;
        }
        const land = wobble(t - 1, 0.16);
        return (
          <React.Fragment key={u}>
            <Shadow x={x} y={footY} w={220} lift={lift} />
            <PoseImg upper={u} pose={pose} x={x} footY={footY - lift} height={380} rot={rot} sx={1 + land} sy={1 - land} />
          </React.Fragment>
        );
      })}
    </>
  );
};

// ---------- finale: everybody dances ----------
const ROWS = [9, 9, 8];
const ROW_FOOT = [470, 725, 985];
const FIN_H = 200;
const homeOf = (i: number) => {
  let r = 0;
  let k = i;
  while (k >= ROWS[r]) {
    k -= ROWS[r];
    r++;
  }
  const n = ROWS[r];
  const gap = 196;
  return { x: W / 2 + (k - (n - 1) / 2) * gap, y: ROW_FOOT[r] };
};

const Finale: React.FC<{ o: number }> = ({ o }) => {
  const titlePop = pop((o - 2) / 0.8);
  const bye = o >= 12;
  return (
    <>
      <Confetti t={o - 2} seed="fin" count={90} />
      <div
        style={{
          position: "absolute",
          left: 0,
          width: W,
          top: 40,
          textAlign: "center",
          fontSize: 150,
          ...outlineText(bye ? "#FF5FA2" : "#5B7CFA", 18),
          scale: bye ? pop((o - 12) / 0.8) : titlePop,
        }}
      >
        {bye ? "Bye bye! See you!" : "Yay! A to Z!"}
      </div>
      {LETTERS.map((L, i) => {
        const home = homeOf(i);
        const t0 = i * 0.06;
        const fly = clamp01((o - t0) / 1.6);
        const e = theme.ease.inOut(fly);
        const x = lerp(slotX(i), home.x, e);
        const footY = lerp(STRIP_FOOT, home.y, e);
        const h = lerp(ICON_H, FIN_H, e);
        let lift = Math.sin(Math.PI * e) * 160;
        let pose: PoseName = fly < 1 ? "jump" : "stand";
        let rot = 0;
        let sx = 1;
        let sy = 1;
        if (fly >= 1) {
          const d = o - 2; // dance time
          const group = Math.floor(Math.max(0, d) / 2) % 4;
          const f = o - Math.floor(o);
          lift = Math.sin(Math.PI * f) * 10;
          if (o >= 12) {
            pose = "wave";
            rot = Math.sin(o * Math.PI * 2 + i) * 5;
          } else if (group === 1) {
            // ripple jump A -> Z
            const tj = (d % 2) - i * 0.05;
            if (tj > 0 && tj < 0.7) {
              pose = "jump";
              lift = Math.sin((Math.PI * tj) / 0.7) * 110;
            }
          } else if (group === 2) {
            pose = "wave";
            rot = Math.sin(o * Math.PI * 2 + i * 0.5) * 6;
          } else if (group === 3) {
            pose = "spin";
            const ts = theme.ease.inOut(clamp01((d % 2) - i * 0.02));
            sx = Math.cos(ts * Math.PI * 2);
            if (Math.abs(sx) < 0.08) sx = sx < 0 ? -0.08 : 0.08;
          } else {
            const land = wobble(f, 0.06);
            sx = 1 + land;
            sy = 1 - land;
            if (random(`bl${i}${Math.floor(o * 2)}`) < 0.25 && (o * 2) % 1 < 0.3) pose = "blink";
          }
        }
        return (
          <React.Fragment key={L.upper}>
            <Shadow x={x} y={footY} w={h * 0.6} lift={lift} opacity={e} />
            <PoseImg upper={L.upper} pose={pose} x={x} footY={footY - lift} height={h} rot={rot} sx={sx} sy={sy} />
          </React.Fragment>
        );
      })}
    </>
  );
};

// ---------- root ----------
export const SproutABC: React.FC<SproutProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const song: SongProps = { ...defaultSongProps, musicFile: props.musicFile, bpm: props.bpm, firstBeatSec: props.firstBeatSec };
  const tl = { paradeStart: INTRO, partyStart: OUTRO_START, outroStart: OUTRO_START, endBeat: TOTAL_BEATS, totalFrames: durationInFrames };
  const beat = secToBeat(song, frame / fps);
  const li = Math.floor((beat - INTRO) / BPL);
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <SongContext.Provider value={{ song, tl }}>
      <AbsoluteFill style={{ opacity: fadeEnd, backgroundColor: "#000" }}>
        <AbsoluteFill>
          <Background />
          <Strip beat={beat} />
          {beat < INTRO ? <Intro beat={beat} /> : null}
          {li >= 0 && li < 26 ? <LetterScene i={li} b={beat - INTRO - li * BPL} /> : null}
          {beat >= OUTRO_START ? <Finale o={beat - OUTRO_START} /> : null}
        </AbsoluteFill>
        {props.musicFile ? <Audio src={staticFile(props.musicFile)} /> : null}
      </AbsoluteFill>
    </SongContext.Provider>
  );
};
