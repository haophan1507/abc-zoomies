// The naming rule of the word pictures (public/words/<word>.svg or .png, one per word, shared by every format and set).
// Plain TypeScript without imports, so the node scripts and the app's server can load it as well as the videos.

/** the pictures' folder under public/, and the list of the words that have one (written by `npm run words`) */
export const WORD_DIR = "words";
export const WORD_INDEX = `${WORD_DIR}/index.json`;
export const WORD_EXTS = [".svg", ".png"];

/** "Apple" -> "apple", "ice cream" -> "ice-cream"; null when the word cannot name a picture (a–z and "-", 1 to 24 long) */
export const wordKey = (word: string): string | null => {
  const key = word.trim().toLowerCase().replace(/\s+/g, "-");
  return /^[a-z-]{1,24}$/.test(key) ? key : null;
};

/** "apple.svg" -> "apple"; null for a file that is not a picture or whose name breaks the rule */
export const wordOfFile = (name: string): string | null => {
  const ext = WORD_EXTS.find((e) => name.endsWith(e));
  if (!ext) return null;
  const word = name.slice(0, -ext.length);
  return wordKey(word) === word ? word : null;
};
