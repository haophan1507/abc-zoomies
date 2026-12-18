// The YouTube thumbnail of a quiz: the question of its second round, with three of its letters to choose from.
import React from "react";
import { Badge, Big, Star, THUMB_INK } from "../../kit/thumb";
import type { ThumbnailProps } from "../types";
import type { QuizOptions } from "./options";
import type { QuizScript } from "./types";

export const QuizThumbnail: React.FC<ThumbnailProps<QuizScript, QuizOptions>> = ({ script, look }) => {
  // the first three letters the quiz asks for; a short quiz is filled up from the alphabet
  const [left, asked, right] = [...new Set([...script.rounds.map((r) => r.letter), "A", "B", "C"])];
  return (
    <>
      <Star u={left} x={330} foot={1050} h={570} pose="wave" edge={9} />
      <Star u={asked} x={960} foot={1050} h={570} pose="jump" edge={9} />
      <Star u={right} x={1580} foot={1010} h={530} pose="wave" edge={9} />
      <Big t="WHERE IS" x={70} y={50} size={215} font="find" colors={["#35C8FF"]} wob={3} />
      <div style={{ position: "absolute", left: 1330, top: 35, width: 520, height: 330, borderRadius: 70, background: "#FF3D8B", border: "16px solid #fff", boxSizing: "border-box", rotate: "4deg", boxShadow: `0 14px 0 ${THUMB_INK}` }} />
      <Big t={`${asked}?`} x={1390} y={65} size={265} font="find" colors={["#FFE11A"]} rot={4} wob={2} />
      <Badge t={look.badge} x={60} y={325} bg="#7A3FF2" />
    </>
  );
};
