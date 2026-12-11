import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { Background } from "./components/Background";
import { Intro } from "./scenes/Intro";
import { Parade, Strip } from "./scenes/Parade";
import { Party } from "./scenes/Party";
import { beatToFrame, buildTimeline, SongContext, type SongProps } from "./song";

export const DancingABC: React.FC<SongProps> = (song) => {
  const { fps, durationInFrames } = useVideoConfig();
  const tl = useMemo(() => {
    const t = buildTimeline(song, fps, song.musicFile ? durationInFrames / fps : null);
    return { ...t, totalFrames: durationInFrames };
  }, [song, fps, durationInFrames]);

  const paradeEnd = beatToFrame(song, tl.partyStart, fps);
  const introEnd = beatToFrame(song, tl.paradeStart, fps);

  return (
    <SongContext.Provider value={{ song, tl }}>
      <AbsoluteFill>
        <Background />
        <Sequence name="Intro" durationInFrames={introEnd + 1} layout="none">
          <Intro />
        </Sequence>
        <Sequence name="Strip" durationInFrames={beatToFrame(song, tl.partyStart + 1, fps)} layout="none">
          <Strip />
        </Sequence>
        <Sequence name="Parade" durationInFrames={paradeEnd} layout="none">
          <Parade />
        </Sequence>
        <Sequence name="Party" from={paradeEnd} layout="none">
          <Party from={paradeEnd} />
        </Sequence>
        {song.musicFile ? <Audio src={staticFile(song.musicFile)} /> : null}
      </AbsoluteFill>
    </SongContext.Provider>
  );
};
