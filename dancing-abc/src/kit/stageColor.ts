// Stage wash color over time: a list of keys (from beat `at` on the stage is color `c`), blended at each change. Pure.
import { smooth } from "./motion";
import { mix } from "./theme";

export type ColorKey = { at: number; c: string };

export const colorAt = (keys: ColorKey[], beat: number) => {
  let k = 0;
  for (let j = 0; j < keys.length; j++) if (beat >= keys[j].at) k = j;
  if (k === 0) return keys[0].c;
  return mix(keys[k - 1].c, keys[k].c, smooth((beat - keys[k].at) / 1.2));
};
