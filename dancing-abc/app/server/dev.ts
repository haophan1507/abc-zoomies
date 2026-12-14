// Development only (APP_DEV=1): a route that queues any script, to try the queue before the
// video routes exist. Removed once they do.
import { route, UserError } from "./http.ts";
import type { Job, Lane } from "./jobs.ts";

type Body = { script?: unknown; args?: unknown; lane?: unknown; title?: unknown };

export function devRoutes(addJob: (j: Pick<Job, "lane" | "title" | "videoIds" | "run">) => Job): void {
  route("POST", "/api/dev/render", async (req) => {
    const b = await req.json<Body>();
    const args = Array.isArray(b.args) ? b.args : [];
    if (typeof b.script !== "string" || !args.every((a) => typeof a === "string")) {
      throw new UserError("Thiếu script hoặc tham số.", "Gửi { script, args: string[] }.");
    }
    const lane: Lane = b.lane === "net" ? "net" : "machine";
    const title = typeof b.title === "string" ? b.title : "Việc thử";
    return { json: addJob({ lane, title, videoIds: [], run: { script: b.script, args: args as string[] } }) };
  });
}
