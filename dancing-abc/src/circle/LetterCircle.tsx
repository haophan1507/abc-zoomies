// "Letter Circle" (~2 min at 110 BPM):
// 1) CONGA   letters hop in from the right one after another and curve into a big ring
// 2) SOLO    ring turns slowly; each letter in turn (A→Z) leaps to the centre, grows,
//            gets its lowercase partner, a color burst and cheering, then hops back
// 3) PARTY   ring turns faster (reverses mid-way); two "waves" run A→Z where each
//            letter pops up in turn
// 4) OUTRO   ring stops, everyone jumps into a ta-da pose
import React from "react";
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { z } from "zod";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import { Background } from "../components/Background";
import { LetterBuddy } from "../components/LetterBuddy";
import { blendPose, dancePose, restPose, type Move, type Pose } from "../dance";
import { buildTimeline, defaultSongProps, LOWER, secToBeat, SongContext, UPPER, type SongProps } from "../song";
import { letterColor, theme } from "../theme";

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });

export const circleSchema = z.object({
  musicFile: z.string().nullable(),
  bpm: z.number().min(40).max(220),
  firstBeatSec: z.number().min(0),
  /** Video length in beats (216 beats @110 BPM ≈ 1:58). Min 180 so every section fits. */
  totalBeats: z.number().int().min(180),
});
export type CircleProps = z.infer<typeof circleSchema>;

export const defaultCircleProps: CircleProps = {
  musicFile: null,
  bpm: 110,
  firstBeatSec: 0,
  totalBeats: 216,
};

// ---------- Ring geometry (perspective ellipse = a circle lying on the floor) ----------
const CX = 960;
const CY = 600;
const RX = 790;
const RY = 335;
const N = 26;
const STEP_DEG = 360 / N;
const STEP_PX = (RX * STEP_DEG * Math.PI) / 180; // matches ring speed at the front
const LINE_START_X = -180; // (mirrored → enters from the right)
const LINE_SLOTS = (CX - LINE_START_X) / STEP_PX;
const BASE_SIZE = 140;

// ---------- Timeline (beats) ----------
const CLOSE_BEAT = N - 1 + Math.ceil(LINE_SLOTS); // Z is on the ring → circle closed
const SOLO_START = CLOSE_BEAT + 2;
const SOLO_BEATS = 4;
const SOLO_END = SOLO_START + N * SOLO_BEATS;
const PARTY_START = SOLO_END;
const WAVE_GAP = 0.5; // beats between neighbours in a wave
const WAVES = [PARTY_START + 6, PARTY_START + 40];
const OUTRO_BEATS = 4;
const RING_MOVES: Move[] = ["sway", "hop", "jacks", "twist", "spin"];

// Solo stage spots (feet positions)
const SOLO_FOOT_Y = 770;
const SOLO_UPPER_X = CX - 170;
const SOLO_LOWER_X = CX + 220;
const SOLO_SCALE = 3.0;
// No "spin" during solos: a rotating letter is briefly unreadable (m looks like s)
const SOLO_MOVES: Move[] = ["hop", "sway", "jacks", "twist"];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
const hop = (f: number) => 4 * f * (1 - f);

/** One hop forward per beat: still on the ground, moves while airborne */
const steps = (x: number) => Math.floor(x) + theme.ease.inOut(x - Math.floor(x));

/** Ring speed keyframes in slots/beat (negative = reverse), smoothstep between keys */
const speedKeys = (outroStart: number): [number, number][] => [
  [CLOSE_BEAT, 1],
  [CLOSE_BEAT + 2, 0.22],
  [PARTY_START, 0.22],
  [PARTY_START + 4, 0.7],
  [PARTY_START + 30, 0.7],
  [PARTY_START + 34, -0.7],
  [outroStart - 2, -0.7],
  [outroStart, 0],
];

const speedAt = (b: number, keys: [number, number][]) => {
  if (b <= keys[0][0]) return keys[0][1];
  for (let k = 1; k < keys.length; k++) {
    if (b <= keys[k][0]) {
      const [b0, v0] = keys[k - 1];
      const [b1, v1] = keys[k];
      return v0 + (v1 - v0) * smooth((b - b0) / (b1 - b0));
    }
  }
  return keys[keys.length - 1][1];
};

/** Slots travelled by the ring since it closed (numeric integral of the speed curve) */
const ringTravel = (b: number, keys: [number, number][]) => {
  const dt = 1 / 16;
  let s = 0;
  for (let t = CLOSE_BEAT; t < b; t += dt) {
    const step = Math.min(dt, b - t);
    s += speedAt(t + step / 2, keys) * step;
  }
  return s;
};

type Placed = { i: number; x: number; y: number; depth: number };

/** Path is computed left→right then mirrored: enter from the RIGHT, A in front, ring turns clockwise */
const place = (i: number, u: number, onRing: boolean): Placed => {
  const mirror = (x: number) => 2 * CX - x;
  if (!onRing && u < LINE_SLOTS) {
    return { i, x: mirror(LINE_START_X + u * STEP_PX), y: CY + RY, depth: 1 };
  }
  const th = ((90 - (u - LINE_SLOTS) * STEP_DEG) * Math.PI) / 180;
  return { i, x: mirror(CX + RX * Math.cos(th)), y: CY + RY * Math.sin(th), depth: (Math.sin(th) + 1) / 2 };
};

const tada: Pose = { ...restPose, armL: 155, armR: 155, legL: 18, legR: 18, mouth: 1 };
const cheer: Pose = { ...restPose, armL: 165, armR: 165, legL: 12, legR: 12, mouth: 1 };

// ---------- Effects ----------
/** Expanding ring + flying stars in the letter's color. t = beats since trigger */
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
          border: `${Math.max(2, 14 * fade)}px solid ${color}`,
          opacity: fade,
        }}
      />
      {Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2 + 0.3;
        const d = size * (0.3 + 1.2 * p);
        const s = 22 * (1 - 0.5 * p);
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x + Math.cos(a) * d - s / 2,
              top: y + Math.sin(a) * d - s / 2,
              width: s,
              height: s,
              borderRadius: 5,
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

type Item = { key: string; y: number; node: React.ReactNode };

const RingScene: React.FC<{ props: CircleProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = secToBeat({ ...defaultSongProps, ...props }, frame / fps);
  const outroStart = props.totalBeats - OUTRO_BEATS;
  const keys = speedKeys(outroStart);
  const ringPhase = beat >= CLOSE_BEAT;
  const travel = ringPhase ? ringTravel(beat, keys) : 0;
  const fb = beat - Math.floor(beat);

  // ----- ring positions -----
  const placed: Placed[] = [];
  for (let i = 0; i < N; i++) {
    const local = beat - i;
    if (local < 0) continue; // not on screen yet
    const u = ringPhase ? CLOSE_BEAT - i + travel : steps(local);
    placed.push(place(i, u, ringPhase));
  }
  let nearest = N - 1;
  if (ringPhase) {
    let best = -1;
    for (const p of placed)
      if (p.depth > best) {
        best = p.depth;
        nearest = p.i;
      }
  }

  // ----- section state -----
  const inSolo = beat >= SOLO_START && beat < SOLO_END;
  const soloIdx = inSolo ? Math.floor((beat - SOLO_START) / SOLO_BEATS) : -1;
  const sb = inSolo ? beat - (SOLO_START + soloIdx * SOLO_BEATS) : -1; // 0..4 within the solo
  const waveT = (i: number) => {
    for (const w of WAVES) {
      const t = beat - (w + i * WAVE_GAP);
      if (t >= 0 && t < 1) return t;
    }
    return -1;
  };
  const waveActive = WAVES.some((w) => beat >= w && beat < w + N * WAVE_GAP + 1);
  const waveCrest = (() => {
    for (const w of WAVES) {
      if (beat >= w && beat < w + N * WAVE_GAP) return Math.floor((beat - w) / WAVE_GAP);
    }
    return -1;
  })();
  const partySpot = beat >= PARTY_START && beat < outroStart && !waveActive ? nearest : -1;

  const items: Item[] = [];

  // ----- ring letters -----
  for (const p of placed) {
    if (p.i === soloIdx) continue; // drawn as soloist
    const local = beat - p.i;
    let pose: Pose;
    let scale = 0.68 + 0.47 * p.depth;
    if (!ringPhase) {
      pose = dancePose("hop", local, 1);
      pose.rot -= 8 * Math.sin(Math.PI * (local - Math.floor(local)));
      pose.eyeDx = -0.8;
    } else if (beat < PARTY_START) {
      // calm sway while soloists perform, cheer when a soloist lands
      const settle = Math.min(1, beat - CLOSE_BEAT);
      pose = blendPose(dancePose("hop", local, 1), dancePose("sway", beat - p.i * 0.05, 0.55), settle);
      if (inSolo && sb >= 0.75) pose = blendPose(pose, cheer, 0.85 * Math.exp(-(sb - 0.75) * 3));
    } else {
      const rb = beat - PARTY_START;
      const move = RING_MOVES[Math.floor(rb / 8) % RING_MOVES.length];
      pose = dancePose(move, beat - p.i * 0.05, 1);
    }
    // wave pop
    const wt = waveT(p.i);
    if (wt >= 0) {
      pose = { ...dancePose("hop", wt, 1.8), mouth: 1 };
      scale *= 1 + 0.4 * Math.sin(Math.PI * wt);
    }
    const isSpot = p.i === partySpot;
    if (isSpot) {
      pose = { ...dancePose("hop", beat, 1.3), mouth: 1 };
      scale *= 1.25;
    }
    // outro
    const ob = beat - outroStart;
    if (ob >= 0) {
      pose = blendPose(pose, tada, interpolate(ob, [0, 1], [0, 1], { ...clamp, easing: theme.ease.out }));
      if (ob >= 1 && ob < 2) pose.y = -55 * hop(ob - 1);
      if (ob >= 1) pose.blink = 0;
    }
    items.push({
      key: `r${p.i}`,
      y: p.y,
      node: (
        <React.Fragment key={`r${p.i}`}>
          {isSpot ? (
            <div
              style={{
                position: "absolute",
                left: p.x - 130,
                top: p.y - 215,
                width: 260,
                height: 260,
                borderRadius: "50%",
                background: `radial-gradient(circle, ${theme.colors.hero} 0%, ${theme.colors.hero}00 70%)`,
              }}
            />
          ) : null}
          {wt >= 0 ? <Burst x={p.x} y={p.y - 90 * scale} t={wt} color={letterColor(p.i)} size={70 * scale} /> : null}
          <LetterBuddy char={UPPER[p.i]} color={letterColor(p.i)} size={BASE_SIZE} x={p.x} y={p.y} scale={scale} pose={pose} />
        </React.Fragment>
      ),
    });
  }

  // ----- soloist (leaps out of the ring to centre stage and back) -----
  if (inSolo) {
    const home = place(soloIdx, CLOSE_BEAT - soloIdx + travel, true);
    const homeScale = 0.68 + 0.47 * home.depth;
    const out = theme.ease.out(Math.min(1, sb / 0.8)); // leap out (0..0.8)
    const back = theme.ease.in(Math.max(0, (sb - 3.25) / 0.75)); // leap back (3.25..4)
    const k = out * (1 - back); // 0 = at home, 1 = centre stage
    const leap = sb < 0.8 ? hop(sb / 0.8) : sb > 3.25 ? hop((sb - 3.25) / 0.75) : 0;
    const x = interpolate(k, [0, 1], [home.x, SOLO_UPPER_X]);
    const y = interpolate(k, [0, 1], [home.y, SOLO_FOOT_Y]) - leap * 260;
    const scale = interpolate(k, [0, 1], [homeScale, SOLO_SCALE]);
    const danceAmt = interpolate(sb, [0.8, 1.2, 3.0, 3.25], [0, 1, 1, 0], clamp);
    let pose = blendPose(dancePose("hop", sb, 1), dancePose(SOLO_MOVES[soloIdx % SOLO_MOVES.length], beat, 1), danceAmt);
    pose = { ...pose, mouth: Math.max(pose.mouth, 0.5) };
    const color = letterColor(soloIdx);

    // lowercase partner pops in beside
    const lowIn = spring({
      frame: Math.round((sb - 0.9) * (60 / props.bpm) * fps),
      fps,
      config: theme.spring.bouncy,
    });
    const lowOut = interpolate(sb, [3.0, 3.3], [1, 0], { ...clamp, easing: theme.ease.in });
    const lowScale = SOLO_SCALE * 0.78 * lowIn * lowOut;

    items.push({
      key: "solo",
      y: SOLO_FOOT_Y,
      node: (
        <React.Fragment key="solo">
          <Burst x={SOLO_UPPER_X + 80} y={SOLO_FOOT_Y - 220} t={sb - 0.8} color={color} size={260} />
          {lowScale > 0.01 ? (
            <LetterBuddy
              char={LOWER[soloIdx]}
              color={color}
              size={BASE_SIZE}
              x={SOLO_LOWER_X}
              y={SOLO_FOOT_Y}
              scale={lowScale}
              pose={dancePose(SOLO_MOVES[(soloIdx + 2) % SOLO_MOVES.length], beat + 0.5, 0.9)}
            />
          ) : null}
          <LetterBuddy char={UPPER[soloIdx]} color={color} size={BASE_SIZE} x={x} y={y} scale={scale} pose={pose} />
        </React.Fragment>
      ),
    });
  }

  // ----- centre echo letter (conga + party) -----
  let echoIdx = -1;
  let echoPop = 1;
  let echoBurstT = -1;
  if (beat < N) {
    echoIdx = Math.max(0, Math.floor(beat));
    echoPop = theme.ease.out(Math.min(1, fb * 2.5));
    echoBurstT = fb;
  } else if (!inSolo && ringPhase && beat < outroStart) {
    echoIdx = waveCrest >= 0 ? waveCrest : nearest;
  } else if (beat < SOLO_START || beat >= outroStart) {
    echoIdx = nearest;
  }

  // Background flash in the soloist's color when it lands
  const flash = inSolo && sb >= 0.8 ? Math.exp(-(sb - 0.8) * 2.5) : 0;
  const matIn = spring({ frame, fps, config: theme.spring.smooth });

  items.sort((a, b) => a.y - b.y);

  return (
    <AbsoluteFill>
      {inSolo ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 55%, ${letterColor(soloIdx)} 0%, ${letterColor(soloIdx)}00 60%)`,
            opacity: 0.45 * flash,
          }}
        />
      ) : null}
      {/* dance mat under the ring */}
      <div
        style={{
          position: "absolute",
          left: CX - RX - 100,
          top: CY - RY - 50,
          width: (RX + 100) * 2,
          height: (RY + 50) * 2 + 30,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.55) 0%, rgba(255,236,170,0.55) 55%, rgba(255,190,120,0.45) 100%)",
          border: "6px solid rgba(255,255,255,0.7)",
          scale: matIn,
        }}
      />
      {echoIdx >= 0 ? (
        <>
          {echoBurstT >= 0 ? (
            <Burst x={CX} y={CY - 110} t={echoBurstT} color={letterColor(echoIdx)} size={200} />
          ) : null}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: CY - 340,
              textAlign: "center",
              fontFamily,
              fontWeight: 700,
              fontSize: 460,
              lineHeight: "460px",
              color: letterColor(echoIdx),
              WebkitTextStroke: "14px white",
              paintOrder: "stroke fill",
              opacity: 0.85 * interpolate(beat, [-0.2, 0.3], [0, 1], clamp),
              scale: (0.6 + 0.4 * echoPop) * (1 + 0.04 * Math.exp(-fb * 6)),
            }}
          >
            {UPPER[echoIdx]}
          </div>
        </>
      ) : null}
      {items.map((it) => it.node)}
    </AbsoluteFill>
  );
};

export const LetterCircle: React.FC<CircleProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const song: SongProps = { ...defaultSongProps, musicFile: props.musicFile, bpm: props.bpm, firstBeatSec: props.firstBeatSec };
  const tl = { ...buildTimeline(song, fps, null), totalFrames: durationInFrames };
  return (
    <SongContext.Provider value={{ song, tl }}>
      <AbsoluteFill>
        <Background />
        <RingScene props={props} />
        {props.musicFile ? (
          <Audio
            src={staticFile(props.musicFile)}
            volume={(f) => interpolate(f, [durationInFrames - 2 * fps, durationInFrames], [1, 0], clamp)}
          />
        ) : null}
      </AbsoluteFill>
    </SongContext.Provider>
  );
};

export const circleDurationFrames = (p: CircleProps, fps: number) =>
  Math.ceil((p.firstBeatSec + (p.totalBeats * 60) / p.bpm) * fps);
