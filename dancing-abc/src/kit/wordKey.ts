// The naming rule of the word pictures (public/words/1/<word>.svg or .png, one per word, shared by every format and set).
// Plain TypeScript without imports, so the node scripts and the app's server can load it as well as the videos.

/**
 * The pictures' folder under public/. The project's own pictures lie in its WORD_FIRST folder and come with the project (the app never
 * writes them); the pictures of this machine (drawn, chosen or taken away in the app) lie in its WORD_LOCAL folder,
 * which git ignores, and win over the project's. WORD_INDEX lists the words that have a picture, from both folders: it
 * is made on this machine (scripts/lib/words.mjs) and git ignores it too.
 */
export const WORD_DIR = "words";
export const WORD_LOCAL = "local";
export const WORD_INDEX = `${WORD_DIR}/index.json`;
export const WORD_EXTS = [".svg", ".png"];
/** the folder of the project's own pictures in WORD_DIR: set 1, the pictures a video shows unless it asks for another set */
export const WORD_FIRST = "1";
/**
 * Further pictures of the same words, so that videos of one song need not all show the same apple: the project's
 * folders WORD_DIR/2 and WORD_DIR/3 hold a second and a third picture of a word ("<word>.svg" or ".png" as in
 * WORD_DIR/1, which is set 1). A video asks for a set; a word the set has no picture of shows the one of set 1, and a picture of
 * this machine (WORD_LOCAL) wins over every set. WORD_SETS lists them, from both folders, as WORD_INDEX lists set 1.
 */
export const WORD_SET_IDS = ["2", "3"];
export const WORD_SETS = `${WORD_DIR}/sets.json`;
/** "<word>.none" in the WORD_LOCAL folder: this machine took away the project's picture of the word */
export const WORD_HIDDEN = ".none";

/** names Windows keeps for its devices: no file may be called that, whatever its extension */
export const isReservedName = (key: string): boolean => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(key);

/** "Apple" -> "apple", "ice cream" -> "ice-cream"; null when the word cannot name a picture (a–z and "-", 1 to 24 long, not a name Windows keeps) */
export const wordKey = (word: string): string | null => {
  const key = word.trim().toLowerCase().replace(/\s+/g, "-");
  return /^[a-z-]{1,24}$/.test(key) && !isReservedName(key) ? key : null;
};

/** "apple.svg" -> "apple"; null for a file that is not a picture or whose name breaks the rule */
export const wordOfFile = (name: string): string | null => {
  const ext = WORD_EXTS.find((e) => name.endsWith(e));
  if (!ext) return null;
  const word = name.slice(0, -ext.length);
  return wordKey(word) === word ? word : null;
};
