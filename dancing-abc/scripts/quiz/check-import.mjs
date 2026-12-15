// Checks of the quiz importer, offline (no listening): node scripts/quiz/check-import.mjs [-v]
// Hand-made transcripts (words with times) and questions go through src/formats/quiz/import.ts; each case says where the
// questions must be placed (askAt), when the answers show (revealAt) and which rounds are guesses. Nothing is written.
import { buildQuiz, formatReport, letterOf } from "../../src/formats/quiz/import.ts";
import { quizProblems } from "../../src/formats/quiz/types.ts";

const verbose = process.argv.includes("-v");
let failed = 0;
let total = 0;
const expect = (name, ok, detail = "") => {
  total++;
  if (!ok) failed++;
  if (!ok || verbose) console.log(`${ok ? "ok  " : "SAI "} ${name}${ok ? "" : `: ${detail}`}`);
};
const near = (a, b, tol = 0.011) => typeof a === "number" && Math.abs(a - b) <= tol;

/** a sentence said from `at`, 0.4 s a word (a word ending in ! or ? ends the sentence) */
const say = (at, text) => text.split(" ").map((text, k) => ({ text, start: at + k * 0.4, end: at + k * 0.4 + 0.35 }));
const talk = (...parts) => parts.flatMap(([at, text]) => say(at, text));

// letterOf: the letter a question asks for
for (const [line, want] of [
  ["Where is the letter B?", "B"],
  ["Can you find a B?", "B"],
  ["Can you find the letter a?", "A"],
  ["Can you find a letter?", null],
  ["Here it is!", null],
  ["Where is M?", "M"],
])
  expect(`letterOf "${line}"`, letterOf(line) === want, String(letterOf(line)));

const QUESTIONS = "Where is the letter B?\nHere it is!\n\nCan you find the letter M?\nWhere is the letter R?";
const END = 60;

{
  // 1. everything heard, with answer phrases
  const words = talk(
    [4, "Where is the letter B?"],
    [10, "Here it is! B!"],
    [15, "Can you find the letter M?"],
    [21, "Here it is! M!"],
    [26, "Where is the letter R?"],
    [32, "Here it is! R!"],
  );
  const { script, infos } = buildQuiz({ words, questions: QUESTIONS, endSec: END, audio: "quiz/x.mp3" });
  const r = script.rounds;
  expect("1 three rounds (the line with no letter is left out)", r.length === 3 && r.map((x) => x.letter).join("") === "BMR", r.map((x) => x.letter).join(""));
  expect("1 askAt", near(r[0]?.askAt, 4) && near(r[1]?.askAt, 15) && near(r[2]?.askAt, 26), r.map((x) => x.askAt).join(","));
  expect("1 revealAt = the answer phrase", near(r[0]?.revealAt, 10) && near(r[1]?.revealAt, 21) && near(r[2]?.revealAt, 32), r.map((x) => x.revealAt).join(","));
  expect("1 no guess, answers heard", r.every((x) => !x.status) && infos.every((i) => i.reveal === "heard" && i.how === "heard"), JSON.stringify(infos));
  expect("1 ask text kept", r[0]?.ask === "Where is the letter B?");
  expect("1 outroAt = max(last reveal + 3, end - 5), at most end", near(script.outroAt, 55) && script.endSec === END && script.audio === "quiz/x.mp3", `${script.outroAt}`);
  expect("1 the script has no problems", quizProblems(script).length === 0, quizProblems(script).join(" | "));
  if (verbose) console.log(formatReport(script, infos));
}
{
  // 2. letters misheard: "bee" for B, "are" for R, and a letter heard as another word altogether
  const words = talk([4, "Where is the letter bee?"], [10, "Here it is! Bee!"], [15, "Can you find the letter em?"], [21, "Here it is!"], [26, "Where is the letter are?"], [32, "Here it is!"]);
  const { script } = buildQuiz({ words, questions: QUESTIONS, endSec: END });
  const r = script.rounds;
  expect("2 homophones found, no guess", r.every((x) => !x.status) && near(r[0]?.askAt, 4) && near(r[2]?.askAt, 26), JSON.stringify(r));
  expect("2 'em' for M found", near(r[1]?.askAt, 15), String(r[1]?.askAt));
  const odd = talk([4, "Where is the letter B?"], [10, "Here it is!"], [15, "Can you find the letter hem?"], [21, "Here it is!"], [26, "Where is the letter R?"]);
  const other = buildQuiz({ words: odd, questions: QUESTIONS, endSec: END }).script.rounds;
  expect("2 an unknown mishearing is found between its neighbours, not marked", near(other[1]?.askAt, 15) && !other[1]?.status, JSON.stringify(other[1]));
}
{
  // 3. one question not in the audio: placed evenly between its neighbours and marked
  const words = talk([4, "Where is the letter B?"], [10, "Here it is! B!"], [26, "Where is the letter R?"], [32, "Here it is! R!"]);
  const { script, infos } = buildQuiz({ words, questions: QUESTIONS, endSec: END });
  const r = script.rounds;
  expect("3 the missing round is a guess", r[1]?.status === "guess" && !r[0]?.status && !r[2]?.status, JSON.stringify(r.map((x) => x.status)));
  expect("3 placed evenly between neighbours", near(r[1]?.askAt, 15), String(r[1]?.askAt));
  expect("3 the others are found", near(r[0]?.askAt, 4) && near(r[2]?.askAt, 26) && near(r[0]?.revealAt, 10), JSON.stringify(r));
  expect("3 reported as placed", infos[1]?.how === "placed", infos[1]?.how);
  expect("3 order and problems", quizProblems(script).length === 0, quizProblems(script).join(" | "));
}
{
  // 3b. the first and the last not in the audio
  const words = talk([15, "Can you find the letter M?"], [21, "Here it is! M!"]);
  const { script } = buildQuiz({ words, questions: QUESTIONS, endSec: END });
  const r = script.rounds;
  expect("3b first and last are guesses, in order", r[0]?.status === "guess" && r[2]?.status === "guess" && r[0].askAt < r[1].askAt && r[1].askAt < r[2].askAt, JSON.stringify(r));
  expect("3b no problems", quizProblems(script).length === 0, quizProblems(script).join(" | "));
}
{
  // 4. no answer phrases: the answer shows 2.5 s before the next question, but at least 2 s after this one ends
  const words = talk([4, "Where is the letter B?"], [15, "Can you find the letter M?"], [26, "Where is the letter R?"]);
  const { script, infos } = buildQuiz({ words, questions: QUESTIONS, endSec: END });
  const r = script.rounds;
  expect("4 revealAt = next question - 2.5", near(r[0]?.revealAt, 12.5) && near(r[1]?.revealAt, 23.5), r.map((x) => x.revealAt).join(","));
  expect("4 the last one: end - 2.5", near(r[2]?.revealAt, END - 2.5), String(r[2]?.revealAt));
  expect("4 a fallback answer is not a guess", r.every((x) => !x.status) && infos.every((i) => i.reveal === "gap"), JSON.stringify(infos));
  // too close: next question 3 s after the end of this one
  const tight = talk([4, "Where is the letter B?"], [9, "Can you find the letter M?"]);
  const t = buildQuiz({ words: tight, questions: "Where is the letter B?\nCan you find the letter M?", endSec: 30 }).script.rounds;
  expect("4 at least 2 s after the question ends", t[0].revealAt >= 4 + 4 * 0.4 + 2 - 0.1 && t[0].revealAt <= t[1].askAt, `${t[0].revealAt} (next ${t[1].askAt})`);
  // an answer phrase that comes at once (< 2 s) is not taken
  const quick = talk([4, "Where is the letter B?"], [6.5, "Here it is!"], [15, "Can you find the letter M?"]);
  const q = buildQuiz({ words: quick, questions: "Where is the letter B?\nCan you find the letter M?", endSec: 30 }).script.rounds;
  expect("4 an answer phrase < 2 s after the question is not taken", near(q[0].revealAt, 12.5), String(q[0].revealAt));
}
{
  // 5. no questions text: every sentence with "letter <X>" is a question, all guesses; "Here it is! B!" is not
  const words = talk(
    [4, "Where is the letter B?"],
    [10, "Here it is! B!"],
    [15, "Can you find the letter em?"],
    [21, "Here it is! M!"],
    [26, "Hmm, I see you"],
    [31, "Look for a big R"],
    [37, "Yes!"],
  );
  const { script, infos } = buildQuiz({ words, endSec: END });
  const r = script.rounds;
  expect("5 rounds from the transcript", r.map((x) => x.letter).join("") === "BMR", r.map((x) => `${x.letter}:${x.ask}`).join(" | "));
  expect("5 all guesses", r.length > 0 && r.every((x) => x.status === "guess") && infos.every((i) => i.how === "transcript"), JSON.stringify(r));
  expect("5 times", near(r[0]?.askAt, 4) && near(r[1]?.askAt, 15) && near(r[2]?.askAt, 31) && near(r[0]?.revealAt, 10), r.map((x) => `${x.askAt}/${x.revealAt}`).join(" "));
  expect("5 the question text is what was heard", r[0]?.ask === "Where is the letter B?", r[0]?.ask);
  expect("5 nothing heard, no question: no rounds", buildQuiz({ words: [], endSec: END }).script.rounds.length === 0);
}
console.log(`Soát đố: ${total - failed}/${total} đúng`);
process.exit(failed ? 1 : 0);
