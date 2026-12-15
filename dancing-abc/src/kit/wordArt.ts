// Which words have a picture (public/words/index.json), and the address of a word's picture.
// A render bundles the list as it is on disk. A page that shows the video live can hand in a newer list with
// setWordIndex() after a picture is added or removed, without being rebuilt.
import { staticFile } from "remotion";
import shipped from "../../public/words/index.json";
import shippedSets from "../../public/words/sets.json";
import { WORD_DIR, WORD_LOCAL, wordKey } from "./wordKey";

export { wordKey } from "./wordKey";

/** "<word>" -> "<file in public/words>"; a file name may end in "?<anything>" (a version), kept on the address only */
export type WordIndex = Record<string, string>;

let index: WordIndex = shipped;

/** replaces the list the videos look words up in (the next frame drawn uses it) */
export const setWordIndex = (next: WordIndex) => {
  index = next;
};

/** the further sets of pictures: "<set>" -> word -> file (public/words/sets.json) */
const sets: Record<string, WordIndex> = shippedSets;

/**
 * "apple" -> "words/apple.svg" (its file under public/, with the version if the list gives one); null = no picture.
 * pictures = the set of pictures a video asks for ("2", "3"; none = set 1): a word that set has a picture of shows it,
 * unless this machine has a picture of its own for the word. A word without a picture in set 1 has none in any set.
 */
export const wordArtFile = (word: string, pictures?: string): string | null => {
  const key = wordKey(word);
  if (!key || !Object.hasOwn(index, key)) return null;
  const own = index[key].startsWith(`${WORD_LOCAL}/`);
  const other = pictures && !own && Object.hasOwn(sets, pictures) && Object.hasOwn(sets[pictures], key) ? sets[pictures][key] : null;
  return `${WORD_DIR}/${other ?? index[key]}`;
};

/** the address to load a word's picture from; null = no picture */
export const wordArtSrc = (word: string, pictures?: string): string | null => {
  const file = wordArtFile(word, pictures);
  if (!file) return null;
  // staticFile() encodes a "?", so the version goes on after it
  const at = file.indexOf("?");
  return at < 0 ? staticFile(file) : staticFile(file.slice(0, at)) + file.slice(at);
};
