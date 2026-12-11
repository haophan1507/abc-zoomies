// Song settings + beat/timeline math. Everything in the video is timed in BEATS,
// so swapping the music only needs bpm + firstBeatSec.
import { createContext, useContext } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";

export const songSchema = z.object({
  /** File inside public/, e.g. "music.mp3". null = render silent. */
  musicFile: z.string().nullable(),
  /** Tempo of the song */
  bpm: z.number().min(40).max(220),
  /** Time (seconds) of the first downbeat in the music file */
  firstBeatSec: z.number().min(0),
  /** Beats of intro (A-B-C hook) before letter A */
  introBeats: z.number().int().min(4),
  /** Beats each letter gets on stage */
  beatsPerLetter: z.number().min(1),
  /** Final celebration length in beats */
  outroBeats: z.number().int().min(2),
  /** Party length (beats) when there is no music file to measure */
  partyBeats: z.number().int().min(8),
});

export type SongProps = z.infer<typeof songSchema>;

export const defaultSongProps: SongProps = {
  musicFile: null,
  bpm: 110,
  firstBeatSec: 0,
  introBeats: 8,
  beatsPerLetter: 2,
  outroBeats: 4,
  partyBeats: 32,
};

export const FPS = 30;
export const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const LOWER = "abcdefghijklmnopqrstuvwxyz".split("");

export const beatToSec = (p: SongProps, beat: number) =>
  p.firstBeatSec + (beat * 60) / p.bpm;
export const secToBeat = (p: SongProps, sec: number) =>
  ((sec - p.firstBeatSec) * p.bpm) / 60;
export const beatToFrame = (p: SongProps, beat: number, fps: number) =>
  Math.round(beatToSec(p, beat) * fps);

export type Timeline = {
  paradeStart: number; // beat
  partyStart: number; // beat
  outroStart: number; // beat
  endBeat: number; // beat
  totalFrames: number;
};

/** musicSec: measured length of the music file, or null */
export const buildTimeline = (
  p: SongProps,
  fps: number,
  musicSec: number | null,
): Timeline => {
  const paradeStart = p.introBeats;
  const partyStart = paradeStart + UPPER.length * p.beatsPerLetter;
  let endBeat = partyStart + p.partyBeats + p.outroBeats;
  let totalFrames = Math.ceil(beatToSec(p, endBeat) * fps);
  if (musicSec !== null) {
    totalFrames = Math.floor(musicSec * fps);
    endBeat = Math.floor(secToBeat(p, musicSec));
  }
  return {
    paradeStart,
    partyStart,
    outroStart: endBeat - p.outroBeats,
    endBeat,
    totalFrames,
  };
};

export const SongContext = createContext<{ song: SongProps; tl: Timeline } | null>(
  null,
);

export const useSong = () => {
  const ctx = useContext(SongContext);
  if (!ctx) throw new Error("SongContext missing");
  return ctx;
};

/** Absolute beat position. Pass the Sequence `from` when used inside one. */
export const useBeat = (sequenceFrom = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { song } = useSong();
  return secToBeat(song, (frame + sequenceFrom) / fps);
};
