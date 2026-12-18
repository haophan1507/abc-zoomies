// The quiz format: "find the letter" for toddlers. Its script is a list of rounds (what is asked when, when the answer shows);
// the options say how many letters stand on screen, which wrong letters, and how the answer is shown.
import type { Format } from "../types";
import { DEFAULT_OPTIONS, optionProblems, quizOptionsSchema, type QuizOptions } from "./options";
import { QuizVideo } from "./QuizVideo";
import findTheLetter1 from "./scripts/find-the-letter-1.json";
import { QuizThumbnail } from "./Thumbnail";
import { quizProblems, quizScriptSchema, type QuizScript } from "./types";

export const quiz: Format<QuizScript, QuizOptions> = {
  id: "quiz",
  title: "đố tìm chữ",
  schema: quizScriptSchema,
  options: quizOptionsSchema,
  defaultOptions: DEFAULT_OPTIONS,
  sample: { title: "Find the Letter!", bpm: 120, outroAt: 4, endSec: 9, rounds: [{ letter: "A", ask: "Where is the letter A?", askAt: 0, revealAt: 3 }] },
  problems: quizProblems,
  checkOptions: (o) => {
    const bad = optionProblems(o);
    if (bad.length) throw new Error(bad.join("; "));
  },
  durationFrames: (script, fps) => Math.ceil(script.endSec * fps),
  Video: ({ script, set, options }) => <QuizVideo set={set} script={script} options={options} />,
  Thumbnail: QuizThumbnail,
  library: [
    { id: "find-the-letter-1", script: findTheLetter1, set: "sprout", source: "src/formats/quiz/scripts/find-the-letter-1.json" },
    { id: "find-the-letter-1", script: findTheLetter1, set: "neon", source: "src/formats/quiz/scripts/find-the-letter-1.json" },
  ],
};
