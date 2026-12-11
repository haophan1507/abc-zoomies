// PAYOFF: all 26 letters fly from the strip into a dance-floor grid and dance
// together. A spotlight hops letter-to-letter each beat (sing-along cue).
// OUTRO: big jump on the last section, then a held "ta-da" pose.
import React from "react";
import {
  AbsoluteFill,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { LetterBuddy } from "../components/LetterBuddy";
import { blendPose, dancePose, MOVES, restPose, type Pose } from "../dance";
import { MINI_SIZE, PARTY_SIZE, partyCell, slotX, STRIP_FOOT_Y, W } from "../layout";
import { UPPER, useBeat, useSong } from "../song";
import { letterColor, theme } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const tada: Pose = { ...restPose, armL: 155, armR: 155, legL: 18, legR: 18, mouth: 1 };

const PartyLetter: React.FC<{ i: number; from: number }> = ({ i, from }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { song, tl } = useSong();
  const beat = useBeat(from);
  const lb = beat - tl.partyStart;
  const cell = partyCell(i);

  // Fly from strip slot to grid cell, staggered
  const fly = spring({
    frame: frame - Math.round(i * 0.04 * (60 / song.bpm) * fps),
    fps,
    config: theme.spring.smooth,
  });

  const move = MOVES[(Math.floor(Math.max(0, lb) / 8) + cell.row) % MOVES.length];
  const wave = cell.col * 0.07;
  const energy = interpolate(lb, [0.8, 2], [0, 1], { ...clamp, easing: theme.ease.out });
  let pose = blendPose(restPose, dancePose(move, beat - wave), energy);

  // Spotlight: one letter per beat, A→Z, starting once everyone landed
  const spotIdx = lb >= 2 ? Math.floor(lb - 2) % 26 : -1;
  const isSpot = spotIdx === i && beat < tl.outroStart;
  const spotF = beat - Math.floor(beat);
  if (isSpot) pose = { ...dancePose("hop", beat, 1.4), mouth: 1 };

  // Outro: one big jump then hold the ta-da pose
  const ob = beat - tl.outroStart;
  if (ob >= 0) {
    const jump = ob < 1 ? 4 * ob * (1 - ob) : 0;
    const settle = interpolate(ob, [0, 0.9], [0, 1], { ...clamp, easing: theme.ease.out });
    pose = blendPose(pose, tada, settle);
    pose.y = -45 * jump + Math.sin(beat * Math.PI) * 1.5 * settle; // tiny breathing in the hold
    pose.blink = 0;
  }

  const x = interpolate(fly, [0, 1], [slotX(i), cell.x]);
  const y = interpolate(fly, [0, 1], [STRIP_FOOT_Y, cell.y]) - fly * (1 - fly) * 300;
  const sizeScale = interpolate(fly, [0, 1], [MINI_SIZE / PARTY_SIZE, 1], clamp);
  const spotScale = isSpot ? 1 + 0.35 * Math.exp(-spotF * 3) + 0.15 : 1;

  return (
    <>
      {isSpot ? (
        <div
          style={{
            position: "absolute",
            left: cell.x - 105,
            top: cell.y - 175,
            width: 210,
            height: 210,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${theme.colors.hero} 0%, ${theme.colors.hero}00 70%)`,
            opacity: 0.85,
          }}
        />
      ) : null}
      <LetterBuddy
        char={UPPER[i]}
        color={letterColor(i)}
        size={PARTY_SIZE}
        x={x}
        y={y}
        scale={sizeScale * spotScale}
        pose={pose}
      />
    </>
  );
};

const CONFETTI = 46;

const Confetti: React.FC<{ from: number }> = ({ from }) => {
  const beat = useBeat(from);
  const { tl } = useSong();
  const lb = beat - tl.partyStart;
  const ob = beat - tl.outroStart;
  const appear = interpolate(lb, [1, 3], [0, 1], { ...clamp, easing: theme.ease.out });
  return (
    <>
      {Array.from({ length: CONFETTI }, (_, k) => {
        const x0 = random(`cx${k}`) * W;
        const speed = 0.05 + random(`cs${k}`) * 0.04;
        const p = (random(`cp${k}`) + lb * speed) % 1;
        const sway = Math.sin(lb * 1.3 + k) * 30;
        // outro burst: extra upward kick with gravity
        const burst = ob >= 0 ? Math.max(0, 1 - ob / 3) : 0;
        const y = -60 + p * 1200 - burst * 260 * Math.sin(Math.min(1, ob / 1.5) * Math.PI);
        const color = theme.letterColors[k % theme.letterColors.length];
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: x0 + sway,
              top: y,
              width: 14,
              height: 22,
              borderRadius: 4,
              background: color,
              rotate: `${lb * 90 + k * 37}deg`,
              opacity: appear,
            }}
          />
        );
      })}
    </>
  );
};

/** `from` = frame where this scene's Sequence starts (for absolute beat math) */
export const Party: React.FC<{ from: number }> = ({ from }) => {
  return (
    <AbsoluteFill>
      <Confetti from={from} />
      {UPPER.map((ch, i) => (
        <PartyLetter key={ch} i={i} from={from} />
      ))}
    </AbsoluteFill>
  );
};
