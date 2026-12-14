// Group line, "row" style: the letters just sung drop in as a row, dance, and spring away.
import React from "react";
import { Group, LetterRow, rowHomes } from "../../../kit/acts/Chorus";
import { finHomes } from "../../../kit/acts/Finale";
import type { SceneProps } from "./registry";

export const GroupRow: React.FC<SceneProps> = ({ shot, t }) => {
  const { ids, beats: len } = shot;
  const many = ids.length > 9;
  const homes = many ? ids.map((i) => finHomes[i]) : rowHomes(ids.length);
  // a roll call only when the line is long enough to fit one
  const cfg = { dropStep: many ? 0.06 : 0.22, callStart: 4, callStep: Math.min(2, (len - 7) / ids.length), ...(len >= 12 ? {} : { callAt: [] }) };
  return (
    <>
      {many ? null : <LetterRow c={t} ids={ids} xs={homes.map((h) => h.x)} top={300} size={150} outAt={len - 1.7} {...cfg} />}
      <Group c={t} len={len} ids={ids} homes={homes} exitAt={len - 1.5} {...cfg} />
    </>
  );
};
