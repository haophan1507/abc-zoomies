// The quiz script: rounds of "where is the letter B?". Times are seconds into the video (and into the audio file, if any).
// Plain TypeScript and zod, read by the video, the command line and the app's page (through cli.ts).
import { z } from "zod";

/**
 * others = the wrong letters shown with the answer (absent = chosen from the video's options);
 * status "guess" = the machine did not hear this question and placed it, a person has not checked its times yet
 */
export type QuizRound = { letter: string; ask: string; askAt: number; revealAt: number; others?: string[]; status?: "guess" };
/** audio = a file under public/ (absent = silent); outroAt = the last round ends and the goodbye starts */
export type QuizScript = { title?: string; audio?: string; bpm?: number; outroAt: number; endSec: number; rounds: QuizRound[] };

export const DEFAULT_BPM = 120;
export const DEFAULT_TITLE = "Find the Letter!";

export const quizScriptSchema: z.ZodType<QuizScript> = z.object({
  title: z.string().optional(),
  audio: z.string().optional(),
  bpm: z.number().positive().optional(),
  outroAt: z.number().min(0),
  endSec: z.number().positive(),
  rounds: z.array(
    z.object({
      letter: z.string(),
      ask: z.string(),
      askAt: z.number().min(0),
      revealAt: z.number().min(0),
      others: z.array(z.string()).optional(),
      status: z.literal("guess").optional(),
    }),
  ),
});

const isLetter = (s: string) => /^[A-Z]$/.test(s);

/** what is wrong with a quiz script, in plain words (empty = fine) */
export const quizProblems = (s: QuizScript): string[] => {
  const out: string[] = [];
  if (!s.rounds.length) return ["Bộ đố chưa có câu nào."];
  s.rounds.forEach((r, k) => {
    const n = `Câu ${k + 1}`;
    if (!isLetter(r.letter)) out.push(`${n}: chữ cần tìm phải là một chữ cái từ A đến Z, không phải "${r.letter}".`);
    if (r.revealAt <= r.askAt) out.push(`${n}: lúc hiện đáp án phải sau lúc hỏi.`);
    const end = k + 1 < s.rounds.length ? s.rounds[k + 1].askAt : s.outroAt;
    if (k > 0 && r.askAt < s.rounds[k - 1].askAt) out.push(`${n}: bắt đầu trước câu ngay trên nó, các câu phải theo đúng thứ tự thời gian.`);
    else if (r.revealAt > end) out.push(`${n}: hiện đáp án sau khi câu này đã hết giờ (câu sau bắt đầu, hoặc đã tới lời chào cuối).`);
    if (r.others) {
      if (!r.others.length) out.push(`${n}: danh sách chữ sai đang trống.`);
      if (r.others.some((o) => !isLetter(o))) out.push(`${n}: chữ sai phải là các chữ cái từ A đến Z.`);
      if (r.others.includes(r.letter)) out.push(`${n}: chữ sai phải khác chữ cần tìm.`);
      if (new Set(r.others).size !== r.others.length) out.push(`${n}: chữ sai bị lặp lại.`);
      if (r.others.length > 5) out.push(`${n}: nhiều nhất 5 chữ sai.`);
    }
  });
  if (s.outroAt > s.endSec) out.push("Lời chào cuối bắt đầu sau lúc hết video.");
  return out;
};
