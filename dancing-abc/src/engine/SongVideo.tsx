// A video that follows a song map: every sung line becomes a shot, staged by a scene from the registry.
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { z } from "zod";
import { Goodbye } from "./scenes/Finale";
import { sceneFor } from "./scenes/registry";
import { SongOverlay } from "./scenes/SongOverlay";
import { SongProblems } from "./scenes/SongProblems";
import { Strip, type StripPlan } from "./scenes/Strip";
import { TitleBanner } from "./scenes/TitleBanner";
import { makeSetCtx, SetContext } from "./SetContext";
import type { Choreo } from "./song/choreo";
import { placeAt } from "./song/places";
import { firstDoneBeat, planShots } from "./song/plan";
import { shotsAt } from "./song/plan";
import type { SongMap } from "./song/types";
import { songProblems } from "../songtools/check";
import { colorAt, shotColorKeys } from "./stageColor";
import type { SetDef } from "./types";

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
  const strip = useMemo<StripPlan>(() => {
    const first = shots[0];
    const opener = first && (first.kind === "intro" || first.kind === "recite");
    const startOf = new Array<number | null>(26).fill(null);
    for (const s of shots) if (s.kind === "letter" && s.letter !== undefined && startOf[s.letter] === null) startOf[s.letter] = s.start;
    return {
      showFrom: first ? (opener ? first.start + first.beats : first.start) - 1 : 0,
      hideFrom: shots.find((s) => s.kind === "finale")?.start ?? Infinity,
      startOf,
      doneAt: firstDoneBeat(shots),
      hide: shots.filter((s, k) => k > 0 && (s.kind === "recite" || (s.kind === "group" && s.ids.length > 9))).map((s) => ({ from: s.start, to: s.start + s.beats })),
    };
  }, [shots]);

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
          {/* title for songs that start singing at once: at least 3 seconds, at least 8 beats */}
          {banner ? <TitleBanner b={beat - Math.min(0, banner.start) + 0.5} hold={Math.max(8, (3 * map.bpm) / 60)} /> : null}
          {farewell ? <Goodbye t={beat - farewell.start - (farewell.goodbyeAt ?? 0)} c={beat} top={30} size={120} oneLine /> : null}
          {showCues ? <SongOverlay active={active} beat={beat} sec={sec} /> : null}
          <SongProblems title="Bản đồ bài hát có lỗi, sửa trong file .json rồi lưu lại:" problems={problems} />
        </AbsoluteFill>
        {map.audio ? <Audio src={staticFile(map.audio)} volume={fadeEnd} /> : null}
      </AbsoluteFill>
    </SetContext.Provider>
  );
};
