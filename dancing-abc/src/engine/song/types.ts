// Song map: what is sung when. Times are seconds into the audio file; the engine converts to beats.
import { z } from "zod";

export type TimeOfDay = "day" | "night";
/** where the song is from second `at` on; the letter set's backdrop decides what a place looks like */
export type PlaceMark = { at: number; place: string; time?: TimeOfDay };
/** cues = named moments inside the line (seconds into the audio); card = a short text shown as the line starts */
export type LineBase = { start: number; status?: "guess" | "edited"; scene?: string; cues?: Record<string, number>; card?: string };
/** the alphabet recited in a row; `at` = second each letter name is sung */
export type ReciteLine = LineBase & { kind: "recite"; letters: { letter: string; at: number }[] };
/** one line about one letter ("D goes dig, in the dirt we play") */
export type LetterLine = LineBase & { kind: "letter"; letter: string; word?: string; hi?: number; text: string };
/** a line that belongs to no single letter ("Let's all shout and dance and pounce") */
export type GroupLine = LineBase & { kind: "group"; text: string };
export type SongLine = ReciteLine | LetterLine | GroupLine;
/** tailSec = seconds of picture after endSec (0.5 when absent) */
export type SongMap = { audio: string; bpm: number; firstBeatSec: number; endSec: number; lines: SongLine[]; places?: PlaceMark[]; tailSec?: number };

const base = {
  start: z.number().min(0),
  status: z.enum(["guess", "edited"]).optional(),
  scene: z.string().optional(),
  cues: z.record(z.string(), z.number().min(0)).optional(),
  card: z.string().optional(),
};
const letter = z.string().regex(/^[A-Z]$/);
export const songMapSchema: z.ZodType<SongMap> = z.object({
  audio: z.string(),
  bpm: z.number().min(40).max(220),
  firstBeatSec: z.number().min(0),
  endSec: z.number().min(0),
  lines: z.array(
    z.discriminatedUnion("kind", [
      z.object({ ...base, kind: z.literal("recite"), letters: z.array(z.object({ letter, at: z.number().min(0) })) }),
      z.object({ ...base, kind: z.literal("letter"), letter, word: z.string().optional(), hi: z.number().optional(), text: z.string() }),
      z.object({ ...base, kind: z.literal("group"), text: z.string() }),
    ]),
  ),
  places: z.array(z.object({ at: z.number().min(0), place: z.string(), time: z.enum(["day", "night"]).optional() })).optional(),
  tailSec: z.number().min(0).optional(),
});
