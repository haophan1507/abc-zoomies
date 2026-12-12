// Checks before rendering a song video.
import { validateSong } from "../engine/song/plan.ts";
import type { SongMap } from "../engine/song/types.ts";

/** A final render needs every letter A–Z; a draft (or --allow-missing) only needs a map without errors. */
export const renderGate = (map: SongMap, draft: boolean, allowMissing: boolean): { ok: boolean; messages: string[] } => {
  const v = validateSong(map);
  const messages = v.errors.map((e) => `LỖI: ${e}`);
  let ok = v.errors.length === 0;
  if (v.missing.length) {
    const blocked = !draft && !allowMissing;
    messages.push(`${blocked ? "LỖI" : "Cảnh báo"}: bản đồ chưa có câu cho chữ ${v.missing.join(", ")}${blocked ? " (thêm --allow-missing nếu bài hát thật sự không hát các chữ này)" : ""}`);
    if (blocked) ok = false;
  }
  const guesses = map.lines.filter((l) => l.status === "guess").length;
  if (guesses) messages.push(`Cảnh báo: còn ${guesses} câu máy đoán, nên kiểm tra trong Studio (bật showCues)`);
  return { ok, messages };
};

/** Letters whose word in the song differs from the word the set's art was drawn for. */
export const wordMismatches = (map: SongMap, setWords: string[]): string[] => {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const l of map.lines) {
    if (l.kind !== "letter" || !l.word || seen.has(l.letter)) continue;
    seen.add(l.letter);
    const mine = setWords[l.letter.charCodeAt(0) - 65];
    if (mine && mine.toLowerCase() !== l.word.toLowerCase()) out.push(`${l.letter}: bài hát '${l.word}', bộ chữ '${mine}'`);
  }
  return out;
};
