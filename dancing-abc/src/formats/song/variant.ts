// A song as a video's options make it from the song on disk: sung faster or slower (the pitch stays), and/or twice.
// Pure: the song map of the result and the ffmpeg filter that makes its sound (scripts/lib/derive.mjs makes and keeps
// the file). The song on disk, its review and its list entry stay as they are.
import type { Derived } from "../cliTypes.ts";
import { autoCut, HAND_CUTS, loopFilter, loopMap } from "./import/loop.ts";
import type { SongLine, SongMap } from "./types.ts";

/** the speeds a video can take besides 1 (the song as it is), with their names on the page */
export const SPEEDS: { value: string; label: string; hint: string }[] = [
  { value: "0.85", label: "Chậm (0,85)", hint: "Hát chậm hơn một chút, dễ theo cho bé nhỏ. Video dài hơn." },
  { value: "1.15", label: "Nhanh (1,15)", hint: "Hát nhanh hơn một chút, giọng vẫn như cũ. Video ngắn hơn." },
  { value: "1.25", label: "Nhanh hơn (1,25)", hint: "Hát nhanh hẳn, giọng vẫn như cũ. Video ngắn hơn." },
];

/** "Hát hai lượt": the words shown as the second pass begins, to choose from (absent = "One more time!") */
export const NO_TEXT = "none";
export const AGAIN_TEXTS: { value: string; label: string; hint?: string }[] = [
  { value: "again", label: "Again!" },
  { value: "sing-again", label: "Let's sing again!" },
  { value: "sing-with-me", label: "Sing with me!" },
  { value: "one-two-three", label: "One, two, three!" },
  { value: NO_TEXT, label: "Không hiện chữ", hint: "Lượt hai bắt đầu luôn, không có dòng chữ nào." },
];

/** a new way of making the sound or the map changes this: the files made before are made again */
const VERSION = 2;
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** every second of the map divided by `speed`; the beats stay where they were sung (bpm times speed) */
export const speedMap = (map: SongMap, speed: number, audio: string): SongMap => {
  const t = (sec: number) => round3(sec / speed);
  const line = (l: SongLine): SongLine => {
    const out = { ...l, start: t(l.start) };
    if (l.cues) out.cues = Object.fromEntries(Object.entries(l.cues).map(([k, v]) => [k, t(v)]));
    if (out.kind === "recite") out.letters = out.letters.map((x) => ({ ...x, at: t(x.at) }));
    return out;
  };
  return {
    ...map,
    audio,
    bpm: Math.round(map.bpm * speed * 1000) / 1000,
    firstBeatSec: t(map.firstBeatSec),
    endSec: t(map.endSec),
    lines: map.lines.map(line),
    ...(map.places ? { places: map.places.map((p) => ({ ...p, at: t(p.at) })) } : {}),
    ...(map.secondAt !== undefined ? { secondAt: t(map.secondAt) } : {}),
  };
};

/** "1.25" -> 1.25; null = not a speed the page offers */
export const speedOf = (value: string | undefined): number | null => (value === undefined ? 1 : SPEEDS.some((s) => s.value === value) ? Number(value) : null);

/**
 * The song a video sings: null = the song as it is (no option asks for more). A song too short to sing twice, or a
 * speed not offered, is a problem in words.
 */
export const songVariant = (map: SongMap, songId: string, speedValue: string | undefined, twice: boolean, againText?: string): Derived<SongMap> | null | { problem: string } => {
  const speed = speedOf(speedValue);
  if (speed === null) return { problem: `không có tốc độ "${speedValue}". Đang có: ${SPEEDS.map((s) => s.value).join(", ")}` };
  if (speed === 1 && !twice) return null;
  if (!map.audio) return { problem: "bài chưa có file nhạc" };
  if (againText !== undefined && !AGAIN_TEXTS.some((a) => a.value === againText)) {
    return { problem: `không có dòng chữ "${againText}". Đang có: ${AGAIN_TEXTS.map((a) => a.value).join(", ")}` };
  }
  const found = twice ? (HAND_CUTS[songId] ?? autoCut(map)) : null;
  // the words shown as the second pass begins: the song's own unless the video chose others (none = no words)
  const card = againText === undefined ? undefined : againText === NO_TEXT ? "" : AGAIN_TEXTS.find((a) => a.value === againText)?.label;
  const cut = found && card !== undefined ? { ...found, second: { ...found.second, card: card || undefined } } : found;
  if (twice && !cut) return { problem: "bài này ngắn quá, không hát hai lượt được" };
  const filters = [...(cut ? [loopFilter(cut, speed === 1 ? "o" : "j")] : []), ...(speed !== 1 ? [`[${cut ? "j" : "0:a"}]atempo=${speed}[o]`] : [])];
  const make = (audio: string) => {
    const looped = cut ? loopMap(map, cut, audio) : map;
    return speed === 1 ? looped : speedMap(looped, speed, audio);
  };
  const seconds = make(map.audio).endSec + (map.tailSec ?? 0.5);
  return {
    script: make,
    sound: { from: map.audio, filter: filters.join(";") },
    key: JSON.stringify({ v: VERSION, speed, twice, cut }),
    seconds,
  };
};
