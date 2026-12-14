// Which words have a picture (public/words/index.json), and the address of a word's picture.
// A render bundles the list as it is on disk. A page that shows the video live can hand in a newer list with
// setWordIndex() after a picture is added or removed, without being rebuilt.
import { staticFile } from "remotion";
import shipped from "../../public/words/index.json";
import { WORD_DIR, wordKey } from "./wordKey";

export { wordKey } from "./wordKey";

/** "<word>" -> "<file in public/words>"; a file name may end in "?<anything>" (a version), kept on the address only */
export type WordIndex = Record<string, string>;

let index: WordIndex = shipped;

/** replaces the list the videos look words up in (the next frame drawn uses it) */
export const setWordIndex = (next: WordIndex) => {
  index = next;
};

/** "apple" -> "words/apple.svg" (its file under public/, with the version if the list gives one); null = no picture */
export const wordArtFile = (word: string): string | null => {
  const key = wordKey(word);
  return key && Object.hasOwn(index, key) ? `${WORD_DIR}/${index[key]}` : null;
};

/** the address to load a word's picture from; null = no picture */
export const wordArtSrc = (word: string): string | null => {
  const file = wordArtFile(word);
  if (!file) return null;
  // staticFile() encodes a "?", so the version goes on after it
  const at = file.indexOf("?");
  return at < 0 ? staticFile(file) : staticFile(file.slice(0, at)) + file.slice(at);
};
