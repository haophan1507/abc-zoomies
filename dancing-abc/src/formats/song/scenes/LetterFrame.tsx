// Letter, "frame" style: not drawn yet (shows LetterSlide meanwhile).
import type React from "react";
import { LetterSlide } from "./LetterSlide";
import type { SceneProps } from "./registry";

export const LetterFrame: React.FC<SceneProps> = LetterSlide;
