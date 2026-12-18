// Word card helpers shared by every alphabet set.

/** Index of the letter's sound inside the word; -1 when nothing should be highlighted. */
export const highlightIndex = (word: string, upper: string, hi?: number): number =>
  hi !== undefined ? hi : word.indexOf(upper.toLowerCase());

/** Font size so the word fits `maxWidth` (0.56 = average Fredoka 700 glyph width / font size). */
export const wordFontSize = (word: string, maxWidth = 640): number => {
  const len = word.length;
  if (len <= 6) return 150;
  if (len <= 8) return 126;
  return Math.floor(maxWidth / (len * 0.56));
};

const plain = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Are these words in the sung line, in this order? Case and punctuation do not matter; empty words never are. */
export const isSung = (words: string, text: string | undefined): boolean => plain(words).trim() !== "" && plain(text ?? "").includes(plain(words));
