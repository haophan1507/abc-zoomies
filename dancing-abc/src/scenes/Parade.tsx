// BODY: each letter pair (Aa, Bb, ...) gets `beatsPerLetter` beats on stage,
// then flies into its slot in the progress strip at the top.
import React from "react";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { LetterBuddy } from "../components/LetterBuddy";
import { blendPose, dancePose, MOVES, restPose } from "../dance";
import {
  LOWER_SIZE,
  LOWER_X,
  MINI_SIZE,
  slotX,
  STAGE_FOOT_Y,
  STRIP_FOOT_Y,
  UPPER_SIZE,
  UPPER_X,
} from "../layout";
import { beatToFrame, LOWER, UPPER, useBeat, useSong } from "../song";
import { letterColor, theme } from "../theme";
import { loadFont } from "@remotion/google-fonts/Fredoka";

const { fontFamily } = loadFont("normal", { weights: ["700"], subsets: ["latin"] });

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** One letter pair on stage. Rendered inside a Sequence starting at `from`. */
const LetterTurn: React.FC<{ i: number; from: number }> = ({ i, from }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { song, tl } = useSong();
  const beat = useBeat(from);
  const start = tl.paradeStart + i * song.beatsPerLetter;
  const lb = beat - start;
  const bpl = song.beatsPerLetter;

  const enterU = spring({
    frame: frame + from - beatToFrame(song, start - 0.3, fps),
    fps,
    config: theme.spring.bouncy,
  });
  const enterL = spring({
    frame: frame + from - beatToFrame(song, start + 0.2, fps),
    fps,
    config: theme.spring.bouncy,
  });
  // Exit into the slot: last 0.45 beat, ease-in (faster than entrance)
  const ex = interpolate(lb, [bpl - 0.45, bpl], [0, 1], { ...clamp, easing: theme.ease.in });
  const energy = interpolate(lb, [0.1, 0.8], [0, 1], { ...clamp, easing: theme.ease.out });

  const color = letterColor(i);
  const poseU = blendPose(restPose, dancePose(MOVES[i % MOVES.length], beat), energy);
  poseU.rot += (1 - enterU) * -22;
  const poseL = blendPose(restPose, dancePose(MOVES[(i + 2) % MOVES.length], beat + 0.5, 0.9), energy);
  poseL.rot += (1 - enterL) * 22;

  const targetX = slotX(i);
  const echoIn = interpolate(lb, [-0.3, 0.4], [0, 1], { ...clamp, easing: theme.ease.out });
  const f = beat - Math.floor(beat);
  const echoPulse = 1 + 0.04 * Math.exp(-f * 6);

  return (
    <AbsoluteFill>
      {/* giant echo letter behind the stage */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 120,
          textAlign: "center",
          fontFamily,
          fontWeight: 700,
          fontSize: 900,
          lineHeight: "900px",
          color: "#FFFFFF",
          opacity: 0.16 * echoIn * (1 - ex),
          scale: (0.82 + 0.18 * echoIn) * echoPulse,
        }}
      >
        {UPPER[i]}
      </div>
      {enterU > 0.001 ? (
        <LetterBuddy
          char={UPPER[i]}
          color={color}
          size={UPPER_SIZE}
          x={interpolate(ex, [0, 1], [UPPER_X, targetX])}
          y={interpolate(ex, [0, 1], [STAGE_FOOT_Y + (1 - enterU) * 420, STRIP_FOOT_Y])}
          scale={Math.max(0.01, enterU * interpolate(ex, [0, 1], [1, MINI_SIZE / UPPER_SIZE]))}
          pose={poseU}
        />
      ) : null}
      {enterL > 0.001 ? (
        <LetterBuddy
          char={LOWER[i]}
          color={color}
          size={LOWER_SIZE}
          x={interpolate(ex, [0, 1], [LOWER_X + (1 - enterL) * 300, targetX])}
          y={interpolate(ex, [0, 1], [STAGE_FOOT_Y, STRIP_FOOT_Y])}
          scale={Math.max(0.01, enterL * interpolate(ex, [0, 1], [1, 0.1]))}
          opacity={1 - ex}
          pose={poseL}
        />
      ) : null}
    </AbsoluteFill>
  );
};

/** Progress strip: empty slots, the current slot glows, collected letters bob. */
export const Strip: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const { song, tl } = useSong();
  const beat = useBeat();
  const bpl = song.beatsPerLetter;
  const current = Math.floor((beat - tl.paradeStart) / bpl);
  const show = interpolate(beat, [tl.paradeStart - 1, tl.paradeStart], [0, 1], {
    ...clamp,
    easing: theme.ease.out,
  });
  // The minis hand over to the Party scene exactly at partyStart; the box fades after
  const boxOut = interpolate(beat, [tl.partyStart - 0.2, tl.partyStart + 0.6], [1, 0], {
    ...clamp,
    easing: theme.ease.in,
  });
  const minisVisible = beat < tl.partyStart;
  const f = beat - Math.floor(beat);

  return (
    <AbsoluteFill style={{ opacity: show, translate: `0px ${(1 - show) * -60}px` }}>
      <div
        style={{
          position: "absolute",
          left: slotX(0) - 46,
          width: slotX(25) - slotX(0) + 92,
          top: 54,
          height: 118,
          borderRadius: 30,
          background: "rgba(255,255,255,0.28)",
          border: "4px solid rgba(255,255,255,0.6)",
          opacity: boxOut,
          scale: 0.96 + 0.04 * boxOut,
        }}
      />
      {UPPER.map((ch, i) => {
        const landed = tl.paradeStart + (i + 1) * bpl;
        const isCurrent = i === current;
        const pop = spring({
          frame: frame - beatToFrame(song, landed, fps),
          fps,
          config: theme.spring.bouncy,
        });
        return (
          <React.Fragment key={ch}>
            <div
              style={{
                position: "absolute",
                left: slotX(i) - 26,
                top: 80,
                width: 52,
                height: 66,
                borderRadius: 16,
                opacity: boxOut,
                background: isCurrent ? theme.colors.hero : theme.colors.slot,
                boxShadow: isCurrent ? `0 0 ${18 + 14 * Math.exp(-f * 5)}px ${theme.colors.hero}` : "none",
              }}
            />
            {beat >= landed && minisVisible ? (
              <LetterBuddy
                char={ch}
                color={letterColor(i)}
                size={MINI_SIZE}
                x={slotX(i)}
                y={STRIP_FOOT_Y}
                scale={Math.max(0.01, 0.75 + 0.25 * pop)}
                pose={dancePose("hop", beat - i * 0.06, 0.35)}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

export const Parade: React.FC = () => {
  const { fps } = useVideoConfig();
  const { song, tl } = useSong();
  return (
    <AbsoluteFill>
      {UPPER.map((ch, i) => {
        const start = tl.paradeStart + i * song.beatsPerLetter;
        const from = beatToFrame(song, start - 0.5, fps);
        const to = beatToFrame(song, start + song.beatsPerLetter, fps);
        return (
          <Sequence key={ch} name={`Letter ${ch}`} from={from} durationInFrames={Math.max(1, to - from)} layout="none">
            <LetterTurn i={i} from={from} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
