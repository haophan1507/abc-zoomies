// Group, "trampoline" style: not drawn yet (shows GroupRow meanwhile).
import type React from "react";
import { GroupRow } from "./GroupRow";
import type { SceneProps } from "./registry";

export const GroupTrampoline: React.FC<SceneProps> = GroupRow;
