// HOOK: A, B, C pop in on beats 0,1,2, dance, then fly off before letter A's turn.
import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { LetterBuddy } from "../components/LetterBuddy";
import { blendPose, dancePose, MOVES, restPose } from "../dance";
import { INTRO_FOOT_Y, INTRO_SIZE, INTRO_X } from "../layout";
import { beatToFrame, useSong } from "../song";
import { letterColor, theme } from "../theme";

const HookLetter: React.FC<{ i: number }> = ({ i }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { song } = useSong();
  const beat = ((frame / fps - song.firstBeatSec) * song.bpm) / 60;

  // Entrance lands ON beat i (starts slightly before)
  const enterFrame = beatToFrame(song, i - 0.3, fps);
  const e = spring({ frame: frame - enterFrame, fps, config: theme.spring.bouncy });

  // Exit: last half beat of the intro, staggered, faster than the entrance
  const exitStart = song.introBeats - 0.6 + i * 0.08;
  const x = interpolate(beat, [exitStart, exitStart + 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: theme.ease.in,
  });

  const energy = interpolate(beat, [i + 0.3, i + 1.2], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: theme.ease.out,
  });
  const pose = blendPose(restPose, dancePose(MOVES[i], beat, 1), energy);
  pose.rot += (1 - e) * -25;

  if (e <= 0.001) return null;
  return (
    <LetterBuddy
      char={"ABC"[i]}
      color={letterColor(i)}
      size={INTRO_SIZE}
      x={INTRO_X[i]}
      y={INTRO_FOOT_Y + (1 - e) * 320 - x * 900}
      scale={Math.max(0.01, e * (1 - 0.4 * x))}
      pose={pose}
    />
  );
};

export const Intro: React.FC = () => {
  return (
    <AbsoluteFill>
      {[0, 1, 2].map((i) => (
        <HookLetter key={i} i={i} />
      ))}
    </AbsoluteFill>
  );
};
