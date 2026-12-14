// The naming rule of the word pictures (public/words/<word>.svg or .png, one per word, shared by every format and set).
// Plain TypeScript without imports, so the node scripts and the app's server can load it as well as the videos.

/**
 * The pictures' folder under public/. The project's own pictures lie in it and come with the project (the app never
 * writes them); the pictures of this machine (drawn, chosen or taken away in the app) lie in its WORD_LOCAL folder,
 * which git ignores, and win over the project's. WORD_INDEX lists the words that have a picture, from both folders: it
 * is made on this machine (scripts/lib/words.mjs) and git ignores it too.
 */
export const WORD_DIR = "words";
export const WORD_LOCAL = "local";
export const WORD_INDEX = `${WORD_DIR}/index.json`;
export const WORD_EXTS = [".svg", ".png"];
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
