// Intro, "egg" style: not drawn yet (shows Countdown meanwhile).
import type React from "react";
import { Countdown } from "./Countdown";
import type { SceneProps } from "./registry";

export const IntroEgg: React.FC<SceneProps> = Countdown;
