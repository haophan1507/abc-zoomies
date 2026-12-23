// The title offered for a Short: the video's name and the letters of the parts it takes ("Sing The Letters: A to G"), so
// Shorts of one video are told apart.
export const TITLE_CHARS = 60;
const SHOWN = 4;

// "A to D", "B, M, S", "A, B, D to F": in alphabetical order, neighbours together; "" = no letter
function lettersText(letters: string[]): string {
  const runs: string[][] = [];
  for (const c of [...new Set(letters)].sort()) {
    const run = runs.at(-1);
    if (run && c.charCodeAt(0) === run.at(-1)!.charCodeAt(0) + 1) run.push(c);
    else runs.push([c]);
  }
  const shown = runs.flatMap((r) => (r.length > 2 ? [`${r[0]} to ${r.at(-1)}`] : r));
  return shown.length > SHOWN ? `${shown.slice(0, SHOWN).join(", ")} and more` : shown.join(", ");
}

const join = (name: string, end: string) => `${[...name].slice(0, TITLE_CHARS - end.length).join("").trim()}${end}`;

/** taken = the titles of the video's other Shorts: one already used gets a number after it */
export function shortTitle(name: string, letters: string[], taken: string[] = []): string {
  const text = lettersText(letters);
  const end = text ? `: ${text}` : "";
  const used = new Set(taken.map((t) => t.toLowerCase()));
  for (let n = 1; ; n++) {
    const title = join(name, n > 1 ? `${end} (${n})` : end);
    if (!used.has(title.toLowerCase())) return title;
  }
}

/** whether `title` is one this app offered for these letters (or the bare name, as it once did), not one the person typed */
export const isOffered = (title: string, name: string, letters: string[]) => title === name || title.replace(/ \(\d+\)$/, "") === shortTitle(name, letters);
