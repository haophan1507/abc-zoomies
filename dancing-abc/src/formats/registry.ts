// Every video format of the project. Root.tsx makes the compositions from this list; adding a format = one line here
// (and one in cli.ts for the command line).
import { z } from "zod";
import type { SetDef } from "../kit/types";
import { setFor } from "../sets/mixed";
import { quiz } from "./quiz";
import { song } from "./song";
import type { Format } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- formats differ in their script and option types
export type AnyFormat = Format<any, any>;

export const FORMATS: AnyFormat[] = [song, quiz];
export const FPS = 30;

export const formatById = (id: string): AnyFormat => {
  const f = FORMATS.find((x) => x.id === id);
  if (!f) throw new Error(`không có dạng video "${id}". Đang có: ${FORMATS.map((x) => x.id).join(", ")}`);
  return f;
};

/** props of the composition `<format>`: any script with any letter set */
export const propsSchema = (f: AnyFormat) => z.object({ script: f.schema, set: z.string(), options: f.options, debug: z.boolean() });
export type AnyVideoProps = { script: unknown; set: string; options: Record<string, unknown>; debug: boolean };

/** what the props of a `<format>` composition mean (set "mix" = the mixed set of options.mix); an unknown set or option value is an error naming what exists */
export const resolveVideo = (formatId: string, p: AnyVideoProps): { format: AnyFormat; set: SetDef; options: Record<string, unknown> } => {
  const format = formatById(formatId);
  const set = setFor(p.set, p.options);
  format.checkOptions?.(p.options);
  return { format, set, options: p.options };
};
