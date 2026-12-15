// A video that follows a song map: every sung line becomes a shot, staged by a scene from the registry.
import React, { useMemo } from "react";
import { autoMove } from "../../kit/acts/autoMove";
import { Card } from "../../kit/acts/Card";
import { Goodbye } from "../../kit/acts/Finale";
import { TitleBanner } from "../../kit/acts/TitleBanner";
import { Show, useBeat } from "../../kit/Show";
import { colorAt } from "../../kit/stageColor";
import type { SetDef } from "../../kit/types";
import type { Choreo } from "./choreo";
import { cyclePlaces, PLAIN, placesOf, withScenes, type SongOptions } from "./options";
import { placeAt } from "./places";
import { planShots, shotsAt, type Shot } from "./plan";
import { sceneFor } from "./scenes/registry";
import { LyricLine } from "./scenes/LyricLine";
import { SongOverlay } from "./scenes/SongOverlay";
import { Strip } from "./scenes/Strip";
import { WordPictures } from "../../kit/WordArt.tsx";
import { cardsAt } from "./scenes/zoomMarks";
import { shotColorKeys } from "./stageColor";
import { bannerHold, planStrip } from "./strip";
import type { SongMap } from "./types";

/**
 * What the song puts on the stage of the shared Show: its shots, the letter strip, cards, title, goodbye, and the Studio overlay.
 * strip = draw the letter strip; lyric = the line being sung along the bottom.
 */
const SongStage: React.FC<{ map: SongMap; choreo: Choreo; shots: Shot[]; strip: boolean; lyric: boolean; showCues: boolean }> = ({ map, choreo, shots, strip: withStrip, lyric, showCues }) => {
  const { beat, sec } = useBeat();
  const strip = useMemo(() => planStrip(shots, choreo, map.bpm), [shots, choreo, map.bpm]);
  const active = shotsAt(shots, beat);
  const banner = shots[0]?.titleBanner ? shots[0] : null;
  const farewell = shots.find((s) => s.kind === "letter" && s.goodbyeAt !== undefined);

  return (
    <>
      {withStrip ? <Strip beat={beat} plan={strip} /> : null}
      {active.map(({ shot, t }) => {
        const Scene = sceneFor(shot);
        return <Scene key={shot.id} shot={shot} t={t} />;
      })}
      {cardsAt(shots, beat).map((c) => (
        <Card key={`card-${c.id}`} text={c.text} t={c.t} />
      ))}
      {/* title for songs that start singing at once: at least 3 seconds, at least 8 beats */}
      {banner ? <TitleBanner b={beat - Math.min(0, banner.start) + 0.5} hold={bannerHold(map.bpm)} /> : null}
      {farewell ? <Goodbye t={beat - farewell.start - (farewell.goodbyeAt ?? 0)} c={beat} top={30} size={120} oneLine /> : null}
      {lyric ? <LyricLine shots={shots} beat={beat} /> : null}
      {showCues ? <SongOverlay active={active} beat={beat} sec={sec} /> : null}
    </>
  );
};

/**
 * options = the video's song options besides the choreography (options.ts): absent ones leave everything as the map and the
 * choreography say. showCues = Studio only: show the song line that is playing (guessed lines in red)
 */
export const SongVideo: React.FC<{ set: SetDef; map: SongMap; choreo: Choreo; options?: Omit<SongOptions, "choreo">; showCues: boolean }> = ({ set, map: songMap, choreo: base, options = {}, showCues }) => {
  const { scenes, place, time, wordCard, moves, cycle } = options;
  const choreo = useMemo(() => withScenes(base, scenes), [base, scenes]);
  const map = useMemo(() => {
    if (cycle && place !== PLAIN) return { ...songMap, places: cyclePlaces(songMap.lines, place, time, songMap.secondAt) };
    return place || time ? { ...songMap, places: placesOf(songMap.places, place, time, songMap.secondAt) } : songMap;
  }, [songMap, place, time, cycle]);
  const shots = useMemo(() => {
    const planned = planShots(map, choreo);
    // moves "auto": a letter line acts out the move of the line, else of the letter's set, else one its words suggest
    const moved = moves === "auto" ? planned.map((s) => (s.kind === "letter" && s.letter !== undefined ? { ...s, move: s.move ?? set.letters[s.letter]?.move ?? autoMove(s.letter, s.word, s.text, s.round) } : s)) : planned;
    // no word card: a letter line shows no word (and so no picture of it)
    return wordCard === false ? moved.map((s) => (s.kind === "letter" ? { ...s, word: "" } : s)) : moved;
  }, [map, choreo, wordCard, moves, set]);
  const keys = useMemo(() => shotColorKeys(shots, set.letters.map((l) => l.stageColor ?? l.color), set.palette.neutralStage), [shots, set]);
  return (
    <Show set={set} bpm={map.bpm} firstBeatSec={map.firstBeatSec} audio={map.audio || null} stageColor={(beat) => colorAt(keys, beat)} place={(beat) => placeAt(map, beat)}>
      <WordPictures.Provider value={options.pictures}>
        <SongStage map={map} choreo={choreo} shots={shots} strip={options.strip !== false} lyric={options.lyric === true} showCues={showCues} />
      </WordPictures.Provider>
    </Show>
  );
};
