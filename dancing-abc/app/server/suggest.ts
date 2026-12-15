// A look not yet used with a set, for the drafts' step of Làm video mới (FormatCli.suggest): read from the videos of this
// machine (app/data/videos.json) of the same format and set. Only a pre-selection the page makes while the user has not
// chosen by hand; the videos themselves are never touched.
import { setInfos } from "../../scripts/lib/args.mjs";
import { formatOf, optionsOf, SCRIPT_ID } from "./catalog.ts";
import { route, UserError } from "./http.ts";
import { readJson } from "./store.ts";
import type { Video } from "./videos.ts";

const reload = "Tải lại trang rồi thử lại.";

// ?format=&set=[&script=] -> { values: flag name -> value, why: one sentence | null }
route("GET", "/api/suggest", async (req) => {
  const cli = formatOf(req.query.get("format"));
  const script = req.query.get("script") || null;
  if (script !== null && !SCRIPT_ID.test(script)) throw new UserError(`Không có ${cli.words.short} "${script}".`, reload);
  const set = (await setInfos()).find((s) => s.id === req.query.get("set"));
  if (!set) throw new UserError(`Không có bộ chữ "${req.query.get("set") ?? ""}".`, reload);
  const saved = readJson<Video[]>("videos.json", []);
  const mine = (Array.isArray(saved) ? saved : []).filter((v) => v.format === cli.id && v.set === set.id);
  // a video of this script with this set is the one being made again: it keeps the look it has
  if (!cli.suggest || mine.some((v) => v.script === script)) return { json: { values: {}, why: null } };
  const got = cli.suggest({ scriptId: script, set, videos: mine.map((v) => ({ scriptId: v.script, flags: optionsOf(v.flags ?? {}, cli.flags).flags })) });
  return { json: got ?? { values: {}, why: null } };
});
