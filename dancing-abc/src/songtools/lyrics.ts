// The lyric sheet as the user wrote it: one sung line per text line.
import { norm } from "./parse.ts";

export type Lyric = { text: string; tokens: string[]; letter?: string; word?: string; recite?: boolean };

/** what people put in front of a line: [Chorus], bullets, numbering, opening quotes */
const clean = (l: string) =>
  l
    .replace(/^(\s*\[[^\]]*\])+/, "")
    .replace(/^\s*(?:\d+\s*[.)]|[-–—•*])\s+/, "")
    .replace(/^[\s"“”‘’'«(]+|[\s"“”‘’'»)]+$/g, "");

/** Blank lines and [Section] tags are skipped; a chorus may be written once or every time. */
export const parseLyrics = (text: string): Lyric[] =>
  text
    .split(/\r?\n/)
    .map(clean)
    .filter(Boolean)
    .map((line) => {
      const tokens = norm(line).split(" ").filter(Boolean);
      const out: Lyric = { text: line, tokens };
      const m = /^([A-Za-z])[\s,.:–—-]+(?:is\s+for|goes|go)\s+["“‘']?([A-Za-z][A-Za-z’'-]*)/.exec(line);
      const rep = /^([A-Za-z])(?:[\s,.!–—-]+\1){1,2}[\s,.!–—-]+["“‘']?([A-Za-z][A-Za-z’'-]*)/i.exec(line);
      if (rep && !m) {
        out.letter = rep[1].toUpperCase();
        out.word = rep[2].toLowerCase().replace(/[’']/g, "'");
      } else if (m) {
        out.letter = m[1].toUpperCase();
        out.word = m[2].toLowerCase().replace(/[’']/g, "'");
      } else if (tokens.length >= 5 && tokens.every((t) => /^[a-z]$/.test(t))) out.recite = true;
      return out;
    });
