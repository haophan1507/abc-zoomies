// Shared alphabet video: intro, group dances with one bar per letter, then the finale.
// Every set-specific value comes from the SetDef; section timing comes from cues (in beats).
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { z } from "zod";
import { Chorus } from "./scenes/Chorus";
import { CueOverlay } from "./scenes/CueOverlay";
import { Finale } from "./scenes/Finale";
import { Intro } from "./scenes/Intro";
import { LetterScene } from "./scenes/LetterScene";
import { Strip, type StripPlan } from "./scenes/Strip";
import { makeSetCtx, SetContext } from "./SetContext";
import { colorAt, colorKeys } from "./stageColor";
import { activeAt, DEFAULT_GROUPS, defaultCues, validateCues, type Cues } from "./timeline";
import type { SetDef } from "./types";

const seg = z.object({ start: z.number(), beats: z.number() });
const cuesSchema = z.object({ intro: seg, groups: z.array(seg), letters: z.array(seg), finale: seg });

export const alphabetSchema = z.object({
  musicFile: z.string().nullable(),
  bpm: z.number().min(40).max(220),
  firstBeatSec: z.number().min(0),
  /** Studio only: show the current cue segment in the top right corner */
  showCues: z.boolean(),
  /** Section cues in beats; null = the set's cues or the default Zoomies layout */
  cues: cuesSchema.nullable(),
});
export type AlphabetProps = z.infer<typeof alphabetSchema>;

export const groupsOf = (set: SetDef) => set.groups ?? DEFAULT_GROUPS;
export const cuesOf = (set: SetDef, cues: Cues | null): Cues => cues ?? set.cues ?? defaultCues(groupsOf(set));

/** alphabetSchema plus a check of the effective cues against the set's groups (errors show in Studio). */
export const alphabetSchemaFor = (set: SetDef) =>
  alphabetSchema.superRefine((p, ctx) => {
    for (const message of validateCues(cuesOf(set, p.cues), groupsOf(set))) ctx.addIssue({ code: "custom", message, path: ["cues"] });
  });

export const defaultAlphabetProps = (set: SetDef): AlphabetProps => ({
  musicFile: set.music.file,
  bpm: set.music.bpm,
  firstBeatSec: set.music.firstBeatSec,
  showCues: false,
  cues: null,
});

export const AlphabetVideo: React.FC<{ set: SetDef } & AlphabetProps> = ({ set, musicFile, bpm, firstBeatSec, showCues, cues: cueProp }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ctx = useMemo(() => makeSetCtx(set), [set]);
  const cues = useMemo(() => cuesOf(set, cueProp), [set, cueProp]);
  const keys = useMemo(() => colorKeys(cues, ctx.letters.map((l) => l.stage), set.palette.neutralStage), [cues, ctx, set]);
  const strip = useMemo<StripPlan>(
    () => ({
      showFrom: Math.min(...cues.letters.map((l) => l.start)) - 1,
      hideFrom: cues.finale.start,
      startOf: cues.letters.map((l) => l.start),
      doneAt: cues.letters.map((l) => l.start + l.beats),
    }),
    [cues],
  );
  const groups = groupsOf(set);
  const beat = ((frame / fps - firstBeatSec) * bpm) / 60;
  const fadeEnd = interpolate(frame, [durationInFrames - 20, durationInFrames - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const active = activeAt(cues, beat, groups);
  const { Background } = set;

  return (
    <SetContext.Provider value={ctx}>
      <AbsoluteFill style={{ opacity: fadeEnd, backgroundColor: "#000" }}>
        <AbsoluteFill>
          <Background beat={beat} color={colorAt(keys, beat)} />
          <Strip beat={beat} plan={strip} />
          {active.map((a) => {
            if (a.kind === "intro") return <Intro key="intro" t={a.t} len={a.len} />;
            if (a.kind === "group") return <Chorus key={`g${a.index}`} c={a.t} len={a.len} ids={groups[a.index]} />;
            if (a.kind === "letter") return <LetterScene key={`l${a.index}`} i={a.index} b={a.t} len={a.len} />;
            return <Finale key="finale" c={a.t} len={a.len} />;
          })}
          {showCues ? <CueOverlay active={active} beat={beat} /> : null}
        </AbsoluteFill>
        {musicFile ? <Audio src={staticFile(musicFile)} /> : null}
      </AbsoluteFill>
    </SetContext.Provider>
  );
};
