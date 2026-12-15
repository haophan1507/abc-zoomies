// The shell every video shares: the letter set for the characters, the backdrop, the beat clock,
// the fade-out of picture and sound at the end, and the audio file. A format draws its own content as children.
import React, { createContext, useContext, useMemo } from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import type { PlaceNow } from "./places";
import { Backdrop } from "./scenery/Backdrop";
import { makeSetCtx, SetContext } from "./SetContext";
import type { SetDef } from "./types";

const FADE = 20; // frames

type Clock = { beat: number; sec: number };
const ClockContext = createContext<Clock | null>(null);

/** beats since the first beat of the music (negative before it), and seconds into the video */
export const useBeat = (): Clock => {
  const c = useContext(ClockContext);
  if (!c) throw new Error("useBeat() must be used inside <Show>");
  return c;
};

export const Show: React.FC<{
  set: SetDef;
  bpm: number;
  firstBeatSec: number;
  /** file under public/, or nothing for a silent video */
  audio?: string | null;
  /** the stage wash color at a beat */
  stageColor: (beat: number) => string;
  /** where the video is at a beat, for sets that draw places */
  place?: (beat: number) => PlaceNow | null;
  children: React.ReactNode;
}> = ({ set, bpm, firstBeatSec, audio, stageColor, place, children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ctx = useMemo(() => makeSetCtx(set), [set]);
  const sec = frame / fps;
  const beat = ((sec - firstBeatSec) * bpm) / 60;
  const clock = useMemo(() => ({ beat, sec }), [beat, sec]);
  const fadeEnd = interpolate(frame, [durationInFrames - FADE, durationInFrames - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const { Background } = set;

  return (
    <SetContext.Provider value={ctx}>
      <ClockContext.Provider value={clock}>
        <AbsoluteFill style={{ opacity: fadeEnd, backgroundColor: "#000" }}>
          <AbsoluteFill>
            <Backdrop Background={Background} beat={beat} color={stageColor(beat)} place={place ? place(beat) : null} />
            {children}
          </AbsoluteFill>
          {audio ? <Audio src={staticFile(audio)} volume={fadeEnd} /> : null}
        </AbsoluteFill>
      </ClockContext.Provider>
    </SetContext.Provider>
  );
};
