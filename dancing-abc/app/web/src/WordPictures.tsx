// The word pictures (public/words) for the review screens: the list from the server, kept current by its "words"
// messages, Claude's drawing jobs from the queue, and the calls that change a picture. Each new list also goes to the
// videos' own lookup (src/kit/wordArt.ts), so the preview shows the new picture without the page being built again.
import { useEffect, useRef, useState } from "react";
import type { WordPictures } from "../../../src/formats/types";
import { api, asProblem } from "./api";
import { hasEnded, useClaude, useQueue } from "./data";
import type { Job } from "./data";
import { useLiveState } from "./live";
import { say } from "./notify";
import { TextLink } from "@/ui";

// GET /api/words: word -> its file in public/words (with ?v=<time>; null = taken away) and whether a previous one is kept
type Entry = { file: string | null; previous: boolean };
type List = Record<string, Entry>;
// what a drawing job keeps (app/server/words.ts)
type Drawn = { words: string[]; done: string[]; failed: string[] };
// the server's sentence for a drawing it refused, told by the word's slot instead
const NOT_GOOD = "Claude vẽ chưa đạt";

const loadList = () => api.get<List>("/api/words");
const drawnOf = (j: Job): Drawn => (j.result as Drawn | undefined) ?? { words: [], done: [], failed: [] };

/** the pictures for a review screen, and a number that changes with each new list (for the preview to draw again) */
export function useWordPictures(): { pictures: WordPictures; stamp: number } {
  const list = useLiveState<List>(loadList, { words: (_, data) => data as List });
  const queue = useQueue();
  const claude = useClaude();
  const [stamp, setStamp] = useState(0);
  const [busy, setBusy] = useState<Record<string, true>>({});
  const [problem, setProblem] = useState<WordPictures["problem"]>(null);
  // a refused drawing is told until the word is acted on again, and only for jobs that end while the page is open
  const opened = useRef(Date.now());
  const [actedAt, setActedAt] = useState<Record<string, number>>({});

  const data = list.data;
  useEffect(() => {
    if (!data) return;
    let live = true;
    const index = Object.fromEntries(Object.entries(data).flatMap(([w, e]) => (e.file ? [[w, e.file]] : [])));
    void import("../../../src/kit/wordArt.ts").then((m) => {
      m.setWordIndex(index);
      if (live) setStamp((s) => s + 1);
    });
    return () => {
      live = false;
    };
  }, [data]);

  const jobs = (queue.data?.jobs ?? []).filter((j) => j.kind === "words").sort((a, b) => a.createdAt - b.createdAt);
  // per word, the newest job that drew it
  const latest = new Map<string, Job>();
  for (const j of jobs) for (const w of drawnOf(j).words) latest.set(w, j);
  const nowDrawing = (j: Job) => {
    const r = drawnOf(j);
    return j.state === "running" ? r.words.find((w) => !r.done.includes(w) && !r.failed.includes(w)) : undefined;
  };
  const many = jobs.find((j) => !hasEnded(j.state) && drawnOf(j).words.length > 1);
  // the newest drawing job that failed while the page was open, for what it says besides the refused words
  const lastFailed = [...jobs].reverse().find((j) => hasEnded(j.state));
  const jobProblem =
    lastFailed && lastFailed.state === "failed" && (lastFailed.endedAt ?? 0) > opened.current
      ? lastFailed.problems.filter((p) => !p.startsWith(NOT_GOOD))
      : [];

  const act = async (word: string, call: () => Promise<unknown>, done: string) => {
    setBusy((b) => ({ ...b, [word]: true }));
    setActedAt((a) => ({ ...a, [word]: Date.now() }));
    setProblem(null);
    try {
      await call();
      say(`${done}: ${word}`);
    } catch (e) {
      const { what, next } = asProblem(e);
      setProblem({ what, next, word });
    } finally {
      setBusy((b) => Object.fromEntries(Object.entries(b).filter(([w]) => w !== word)));
    }
  };
  const path = (word: string) => `/api/words/${encodeURIComponent(word)}`;

  const pictures: WordPictures = {
    src: (w) => {
      const f = data?.[w]?.file;
      return f ? `/words/${f}` : null;
    },
    hasPrevious: (w) => data?.[w]?.previous === true,
    claude: (w) => {
      const j = latest.get(w);
      if (!j) return null;
      if (!hasEnded(j.state)) return nowDrawing(j) === w ? "drawing" : drawnOf(j).done.includes(w) ? null : "waiting";
      const told = (j.endedAt ?? 0) > Math.max(opened.current, actedAt[w] ?? 0);
      return told && drawnOf(j).failed.includes(w) ? "failed" : null;
    },
    busy: (w) => busy[w] === true,
    batch: many
      ? (() => {
          const r = drawnOf(many);
          const word = nowDrawing(many) ?? r.words.find((w) => !r.done.includes(w) && !r.failed.includes(w)) ?? r.words[0];
          return {
            word,
            k: Math.min(r.words.length, r.done.length + r.failed.length + 1),
            n: r.words.length,
            stop: () => {
              api.post(`/api/jobs/${encodeURIComponent(many.id)}/cancel`).then(() => say("Đã dừng vẽ hình"), (e: unknown) => setProblem(asProblem(e)));
            },
          };
        })()
      : null,
    claudeOff:
      claude && !claude.ready ? (
        <>
          {claude.reason === "login" ? "Claude Code trên máy này chưa đăng nhập" : "Máy này chưa có Claude Code"}: xem cách sửa ở{" "}
          <TextLink href="#/settings">Cài đặt</TextLink>
          .
        </>
      ) : null,
    problem: problem ?? (jobProblem.length ? { what: "Claude chưa vẽ được.", next: jobProblem.join(" ") } : null),
    draw: (words) => {
      for (const w of words) setActedAt((a) => ({ ...a, [w]: Date.now() }));
      setProblem(null);
      api.post("/api/words/draw", { words }).then(
        () => say(words.length === 1 ? `Đã nhờ Claude vẽ hình: ${words[0]}` : `Đã nhờ Claude vẽ hình cho ${words.length} từ`, { body: "Xong sẽ báo ở đây." }),
        (e: unknown) => setProblem(asProblem(e)),
      );
    },
    choose: (w, file) => void act(w, () => api.upload(path(w), file), "Đã đổi hình"),
    restore: (w) => void act(w, () => api.post(`${path(w)}/restore`), "Đã lấy lại hình trước"),
    remove: (w) => void act(w, () => api.del(path(w)), "Đã bỏ hình"),
  };
  return { pictures, stamp };
}
