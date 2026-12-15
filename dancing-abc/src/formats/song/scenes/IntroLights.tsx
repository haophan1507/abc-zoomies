// Intro, "lights" style: not drawn yet (shows Countdown meanwhile).
import type React from "react";
import { Countdown } from "./Countdown";
import type { SceneProps } from "./registry";

export const IntroLights: React.FC<SceneProps> = Countdown;
