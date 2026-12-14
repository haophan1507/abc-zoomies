// Last line of the song: all 26 on stage, confetti and the set's goodbye.
import React from "react";
import { Confetti } from "../../../kit/fx/Confetti";
import { useSet } from "../../../kit/SetContext";
import { Group } from "../../../kit/acts/Chorus";
import { Finale, finHomes, Goodbye, IDS } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

/** below this many beats there is no room for the roll call and the exit of the full finale */
const LONG = 16;

export const Party: React.FC<SceneProps> = ({ shot, t }) => {
  const { set } = useSet();
  if (shot.beats >= LONG) return <Finale c={t} len={shot.beats} />;
  return (
    <>
      <Confetti t={t} seed="fin" colors={set.palette.confetti} count={70} />
      <Group c={t} len={Math.max(shot.beats, 12)} ids={IDS} homes={finHomes} exitAt={Infinity} dropStep={0.04} callStart={0} callStep={0} callAt={[]} />
      <Goodbye t={t - (shot.goodbyeAt ?? shot.beats * 0.4)} c={t} top={150} size={170} oneLine />
    </>
  );
};
