// A video that follows a song map: every sung line becomes a shot, staged by a scene from the registry.
import React, { useMemo } from "react";
import { Card } from "../../kit/acts/Card";
import { Goodbye } from "../../kit/acts/Finale";
import { Problems } from "../../kit/acts/Problems";
import { TitleBanner } from "../../kit/acts/TitleBanner";
import { Show, useBeat } from "../../kit/Show";
import { colorAt } from "../../kit/stageColor";
import type { SetDef } from "../../kit/types";
import type { Choreo } from "./choreo";
import { songProblems } from "./import/check";
import { placeAt } from "./places";
import { planShots, shotsAt, type Shot } from "./plan";
import { sceneFor } from "./scenes/registry";
import { SongOverlay } from "./scenes/SongOverlay";
import { Strip } from "./scenes/Strip";
import { cardsAt } from "./scenes/zoomMarks";
import { shotColorKeys } from "./stageColor";
import { planStrip } from "./strip";
import type { SongMap } from "./types";

/** What the song puts on the stage of the shared Show: its shots, the letter strip, cards, title, goodbye, and the Studio overlays. */
const SongStage: React.FC<{ map: SongMap; choreo: Choreo; shots: Shot[]; showCues: boolean }> = ({ map, choreo, shots, showCues }) => {
  const { beat, sec } = useBeat();
  const problems = useMemo(() => songProblems(map), [map]);
  const strip = useMemo(() => planStrip(shots, choreo), [shots, choreo]);
  const active = shotsAt(shots, beat);
  const banner = shots[0]?.titleBanner ? shots[0] : null;
  const farewell = shots.find((s) => s.kind === "letter" && s.goodbyeAt !== undefined);

  return (
    <>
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
    </>
  );
};

/** showCues = Studio only: show the song line that is playing (guessed lines in red) */
export const SongVideo: React.FC<{ set: SetDef; map: SongMap; choreo: Choreo; showCues: boolean }> = ({ set, map, choreo, showCues }) => {
  const shots = useMemo(() => planShots(map, choreo), [map, choreo]);
  const keys = useMemo(() => shotColorKeys(shots, set.letters.map((l) => l.stageColor ?? l.color), set.palette.neutralStage), [shots, set]);
  return (
    <Show set={set} bpm={map.bpm} firstBeatSec={map.firstBeatSec} audio={map.audio || null} stageColor={(beat) => colorAt(keys, beat)} place={(beat) => placeAt(map, beat)}>
      <SongStage map={map} choreo={choreo} shots={shots} showCues={showCues} />
    </Show>
  );
};
