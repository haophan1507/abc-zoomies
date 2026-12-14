// A video that follows a song map: every sung line becomes a shot, staged by a scene from the registry.
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { z } from "zod";
import { Goodbye } from "../kit/acts/Finale";
import { sceneFor } from "./scenes/registry";
import { SongOverlay } from "./scenes/SongOverlay";
import { Problems } from "../kit/acts/Problems";
import { Card } from "../kit/acts/Card";
import { cardsAt } from "./scenes/zoomMarks";
import { Strip } from "./scenes/Strip";
import { TitleBanner } from "../kit/acts/TitleBanner";
import { makeSetCtx, SetContext } from "../kit/SetContext";
import type { Choreo } from "./song/choreo";
import { placeAt } from "./song/places";
import { planShots } from "./song/plan";
import { planStrip } from "./song/strip";
import { shotsAt } from "./song/plan";
import type { SongMap } from "./song/types";
import { songProblems } from "../songtools/check";
import { colorAt } from "../kit/stageColor";
import { shotColorKeys } from "./stageColor";
import type { SetDef } from "../kit/types";

export const songVideoSchema = z.object({
  /** Studio only: show the song line that is playing (guessed lines in red) */
  showCues: z.boolean(),
});
export type SongVideoProps = z.infer<typeof songVideoSchema>;

const FADE = 20; // frames

export const SongVideo: React.FC<{ set: SetDef; map: SongMap; choreo: Choreo } & SongVideoProps> = ({ set, map, choreo, showCues }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ctx = useMemo(() => makeSetCtx(set), [set]);
  const shots = useMemo(() => planShots(map, choreo), [map, choreo]);
  const keys = useMemo(() => shotColorKeys(shots, ctx.letters.map((l) => l.stage), set.palette.neutralStage), [shots, ctx, set]);
  const problems = useMemo(() => songProblems(map), [map]);
  const strip = useMemo(() => planStrip(shots, choreo), [shots, choreo]);

  const sec = frame / fps;
  const beat = ((sec - map.firstBeatSec) * map.bpm) / 60;
  const fadeEnd = interpolate(frame, [durationInFrames - FADE, durationInFrames - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const active = shotsAt(shots, beat);
  const banner = shots[0]?.titleBanner ? shots[0] : null;
  const farewell = shots.find((s) => s.kind === "letter" && s.goodbyeAt !== undefined);
  const { Background } = set;

  return (
    <SetContext.Provider value={ctx}>
      <AbsoluteFill style={{ opacity: fadeEnd, backgroundColor: "#000" }}>
        <AbsoluteFill>
          <Background beat={beat} color={colorAt(keys, beat)} place={placeAt(map, beat)} />
          <Strip beat={beat} plan={strip} />
          {active.map(({ shot, t }) => {
            const Scene = sceneFor(shot);
            return <Scene key={shot.id} shot={shot} t={t} />;
          })}
          {cardsAt(shots, beat).map((c) => (
            <Card key={`card-${c.id}`} text={c.text} t={c.t} />
          ))}
          {/* title for songs that start singing at once: at least 3 seconds, at least 8 beats */}
          {banner ? <TitleBanner b={beat - Math.min(0, banner.start) + 0.5} hold={Math.max(8, (3 * map.bpm) / 60)} /> : null}
          {farewell ? <Goodbye t={beat - farewell.start - (farewell.goodbyeAt ?? 0)} c={beat} top={30} size={120} oneLine /> : null}
          {showCues ? <SongOverlay active={active} beat={beat} sec={sec} /> : null}
          <Problems title="Bản đồ bài hát có lỗi, sửa trong file .json rồi lưu lại:" problems={problems} />
        </AbsoluteFill>
        {map.audio ? <Audio src={staticFile(map.audio)} volume={fadeEnd} /> : null}
      </AbsoluteFill>
    </SetContext.Provider>
  );
};
