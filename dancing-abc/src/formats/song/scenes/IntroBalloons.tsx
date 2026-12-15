// Intro, "balloons" style: not drawn yet (shows Countdown meanwhile).
import type React from "react";
import { Countdown } from "./Countdown";
import type { SceneProps } from "./registry";

export const IntroBalloons: React.FC<SceneProps> = Countdown;
