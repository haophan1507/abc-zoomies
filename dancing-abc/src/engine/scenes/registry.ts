// Scene registry: every way a shot can be staged, by kind and style name.
// To add a style: write the scene (props: SceneProps), add it here, and name it in a choreography (song/choreo.ts).
import React from "react";
import type { ShotKind } from "../song/choreo";
import type { Shot } from "../song/plan";
import { ActDrop, ActPop, ActRun } from "./ActLetter";
import { Countdown } from "./Countdown";
import { GroupRow } from "./GroupRow";
import { GroupWave } from "./GroupWave";
import { Intro } from "../../kit/acts/Intro";
import { LetterPop } from "./LetterPop";
import { LetterScene } from "../../kit/acts/LetterScene";
import { LetterSlide } from "./LetterSlide";
import { Party } from "./Party";
import { Recite } from "./Recite";
import { ZoomChorus } from "./ZoomChorus";
import { ZoomParty } from "./ZoomParty";

/** t = beats since the shot started (negative while a letter is still on its way in) */
export type SceneProps = { shot: Shot; t: number };

const h = React.createElement;
const Title: React.FC<SceneProps> = ({ shot, t }) => h(Intro, { t, len: shot.beats });
const LetterDrop: React.FC<SceneProps> = ({ shot, t }) => h(LetterScene, { i: shot.letter ?? 0, b: t, len: shot.beats, word: shot.word ?? "", hi: shot.hi });

export const SCENES: Record<ShotKind, Record<string, React.FC<SceneProps>>> = {
  intro: { title: Title, countdown: Countdown },
  recite: { rows: Recite },
  letter: { drop: LetterDrop, slide: LetterSlide, pop: LetterPop, actDrop: ActDrop, actRun: ActRun, actPop: ActPop },
  group: { row: GroupRow, wave: GroupWave, zoomChorus: ZoomChorus },
  finale: { party: Party, zoomParty: ZoomParty },
};

const warned = new Set<string>();
/** The scene for a shot; an unknown style name falls back to the first style of its kind. */
export const sceneFor = (shot: Shot): React.FC<SceneProps> => {
  const kind = SCENES[shot.kind];
  const scene = kind[shot.scene];
  if (scene) return scene;
  const key = `${shot.kind}.${shot.scene}`;
  if (!warned.has(key)) {
    warned.add(key);
    console.warn(`unknown scene style "${key}", using "${Object.keys(kind)[0]}"`);
  }
  return Object.values(kind)[0];
};
