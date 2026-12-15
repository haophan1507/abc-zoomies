// The edits of the quiz review screen, as pure functions: each returns a new script. Editing either time of a round
// clears its "guess" mark (a person has looked at it). Nothing here refuses a value: the server says what is wrong with the result.
import type { QuizRound, QuizScript } from "../types";

// times are kept to the millisecond, so ±0.1 steps do not pile up float noise
const ms = (sec: number) => Math.round(sec * 1000) / 1000;

const withRound = (s: QuizScript, i: number, f: (r: QuizRound) => QuizRound): QuizScript => ({ ...s, rounds: s.rounds.map((r, k) => (k === i ? f(r) : r)) });

/** the round without its guess mark: a person has looked at it */
const checked = (r: QuizRound): QuizRound => {
  const next = { ...r };
  delete next.status;
  return next;
};

export const setAskAt = (s: QuizScript, i: number, sec: number): QuizScript => withRound(s, i, (r) => ({ ...checked(r), askAt: Math.max(0, ms(sec)) }));
export const setRevealAt = (s: QuizScript, i: number, sec: number): QuizScript => withRound(s, i, (r) => ({ ...checked(r), revealAt: Math.max(0, ms(sec)) }));
export const setLetter = (s: QuizScript, i: number, letter: string): QuizScript => withRound(s, i, (r) => ({ ...r, letter }));
export const setAsk = (s: QuizScript, i: number, ask: string): QuizScript => withRound(s, i, (r) => ({ ...r, ask }));

/** "B D  p" -> ["B", "D", "P"]; empty = the video chooses the wrong letters itself (the field is dropped) */
export const setOthers = (s: QuizScript, i: number, text: string): QuizScript =>
  withRound(s, i, (r) => {
    const rest = { ...r };
    delete rest.others;
    const others = text
      .toUpperCase()
      .split(/[\s,]+/)
      .filter(Boolean);
    return others.length ? { ...rest, others } : rest;
  });

/** the user says round i is right as it is */
export const confirm = (s: QuizScript, i: number): QuizScript => withRound(s, i, checked);

export const remove = (s: QuizScript, i: number): QuizScript => ({ ...s, rounds: s.rounds.filter((_, k) => k !== i) });

/** a new round after the last, 9 s long (it asks at the end of the last one's answer, or at 0 in an empty script) */
export const add = (s: QuizScript): QuizScript => {
  const last = s.rounds[s.rounds.length - 1];
  const askAt = last ? ms(Math.max(last.revealAt, last.askAt) + 2) : 0;
  const round: QuizRound = { letter: "A", ask: "Where is the letter A?", askAt, revealAt: ms(askAt + 9) };
  // the goodbye and the end of the video make room for it
  const outroAt = Math.max(s.outroAt, ms(round.revealAt + 3));
  return { ...s, outroAt, endSec: Math.max(s.endSec, ms(outroAt + 5)), rounds: [...s.rounds, round] };
};

export const setOutroAt = (s: QuizScript, sec: number): QuizScript => ({ ...s, outroAt: Math.max(0, ms(sec)) });

/** the second round i stops being the current one: when the next round asks, or the goodbye starts for the last one */
export const roundEnd = (s: QuizScript, i: number): number => (i + 1 < s.rounds.length ? s.rounds[i + 1].askAt : s.outroAt);
