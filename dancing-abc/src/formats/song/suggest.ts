// A look not yet used with a set (FormatCli.suggest): for a new video of a set other videos already have, the choreography
// none of them uses (the song's own first, then the others in their listed order) and, where the set draws places, the
// time of day not yet used with that set and choreography. Plain TypeScript, read by the app's server through cli.ts.
import type { Flags, SetInfo } from "../cliTypes.ts";
import { CHOREOS } from "./choreo.ts";
import { TIMES } from "./options.ts";

/** "A", "A và B", "A, B và C" */
const andList = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} và ${items[items.length - 1]}`);

export const suggestLook = (
  { scriptId, set, videos }: { scriptId: string | null; set: SetInfo; videos: { scriptId: string; flags: Flags }[] },
  choreoFor: (song: string, set: string) => string,
): { values: Record<string, string>; why: string } | null => {
  if (!videos.length) return null;
  const own = choreoFor(scriptId ?? "", set.id);
  const seen = videos.map((v) => ({ choreo: v.flags.opt("--choreo") ?? choreoFor(v.scriptId, set.id), time: v.flags.opt("--time") ?? TIMES[0].id }));
  const used = new Set(seen.map((s) => s.choreo));
  const order = [own, ...Object.keys(CHOREOS).filter((c) => c !== own)];
  const choreo = order.find((c) => !used.has(c)) ?? own;
  const label = (id: string) => CHOREOS[id]?.label ?? id;
  const values: Record<string, string> = choreo === own ? {} : { "--choreo": choreo };
  const tail = "cho khác đi. Bạn đổi lại được.";
  if (!used.has(choreo)) {
    const had = order.filter((c) => used.has(c)).map(label);
    return { values, why: `Bộ chữ ${set.title} đã có video kiểu ${andList(had)}, nên gợi ý kiểu ${label(choreo)} ${tail}` };
  }
  // every choreography is used: the time of day, where the set draws places (the time shows only there)
  if (!set.places.length) return null;
  const times = new Set(seen.filter((s) => s.choreo === choreo).map((s) => s.time));
  const time = TIMES.find((t) => !times.has(t.id));
  if (!time) return null;
  if (time.id !== TIMES[0].id) values["--time"] = time.id;
  return { values, why: `Bộ chữ ${set.title} đã có video đủ các kiểu, nên gợi ý kiểu ${label(choreo)} vào ${time.label.toLowerCase()} ${tail}` };
};
