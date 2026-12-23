// "Đã đăng": what was published, or is about to be, with its song and its letter set, for the page that helps to choose
// what to publish next (app/web/src/pages/Posted.tsx). The channel says it when this machine is connected to one (a
// video's abcz: tag names it, whichever machine uploaded it), with the uploads still in the queue; the shared book adds
// what someone ticked by hand, and says it all for a machine that is not connected.
import { MIX_ID, mixInfo, setInfos } from "../../scripts/lib/args.mjs";
import type { VideoRow } from "../../scripts/lib/ledger.mjs";
import { tagOf, type ChannelVideo } from "../../scripts/lib/youtube.mjs";
import { FORMAT_CLIS } from "../../src/formats/cli.ts";
import { formatOf, scriptIds, scriptName, setImage, titleOf } from "./catalog.ts";
import { compilationKeys } from "./compilations.ts";
import { route } from "./http.ts";
import { ledgerRows, YT } from "./ledger.ts";
import { shortKeys } from "./shorts.ts";
import { youtubeView } from "./youtubeChannel.ts";
import { uploading } from "./youtubePublish.ts";

export type Post = {
  id: string;
  // a song's or quiz's video, a Short, a compilation, or a line of the book nothing here knows
  kind: "video" | "short" | "compilation" | "other";
  key?: string;
  // of a video: "<format>/<script>" and its letter set
  script?: string;
  set?: string;
  title: string;
  setTitle?: string;
  // queued = waiting to be uploaded, or being uploaded
  state: ChannelVideo["state"] | "queued";
  // when it went or goes public; 0 = no such time, or not known
  at: number;
  views?: number;
  // its id on YouTube, when the channel says it; the address written in the book otherwise
  videoId?: string;
  link?: string;
};
export type PostedView = {
  // read from YouTube; false = from the shared book
  fromChannel: boolean;
  // the channel can be asked (publishing, naming a video uploaded by hand)
  connected: boolean;
  refreshing: boolean;
  error?: { what: string; next: string };
  scripts: { id: string; title: string; format: string }[];
  sets: { id: string; title: string; image?: string }[];
  posts: Post[];
  // the videos with a 1080p file, by key: on this machine, or on which others
  made: Record<string, { here: boolean; machines: string }>;
  // on the channel with no tag of this app
  unknown: ChannelVideo[];
};

const TAG = "abcz:";
const num = (v: unknown) => (typeof v === "number" ? v : 0);
const STATE_OF = new Map(Object.entries(YT).map(([state, text]) => [text, state as ChannelVideo["state"]]));
const WEB = /^https?:\/\//;

// "song/our-alphabet-song/neon" -> its parts; null for a compilation, a Short or a line typed by hand
function videoOf(key: string): { format: string; script: string; set: string } | null {
  const [format, script, set, more] = key.split("/");
  return format && script && set && more === undefined && !["ghep", "short", "tay"].includes(format) ? { format, script, set } : null;
}
const nameOf = (format: string, script: string) => {
  try {
    return scriptName(formatOf(format), script);
  } catch {
    return titleOf(script);
  }
};

route("GET", "/api/posted", async () => {
  const yt = youtubeView();
  const rows = ledgerRows();
  const book = new Map(rows.map((r) => [r.key, r]));
  const infos = await setInfos();
  const titles = new Map<string, string>([...infos.map((s): [string, string] => [s.id, s.title]), [MIX_ID, mixInfo.title]]);
  const connected = yt.connection.state === "connected";
  // nothing read yet: the book speaks meanwhile
  const channel = connected && yt.fetchedAt !== undefined;

  const names = new Map<string, { title: string; setTitle: string }>([
    ...compilationKeys().map((c): [string, { title: string; setTitle: string }] => [c.key, { title: c.name, setTitle: "" }]),
    ...shortKeys().map((s): [string, { title: string; setTitle: string }] => [s.key, s]),
  ]);
  // what a key is called: from its own parts, from this machine's lists, from the book, else as it is on YouTube
  const about = (key: string, else_: string): Pick<Post, "kind" | "key" | "script" | "set" | "title" | "setTitle"> => {
    const v = videoOf(key);
    if (v) return { kind: "video", key, script: `${v.format}/${v.script}`, set: v.set, title: nameOf(v.format, v.script), setTitle: titles.get(v.set) ?? v.set };
    const row = book.get(key);
    const n = names.get(key);
    const kind = key.startsWith("short/") ? "short" : key.startsWith("ghep/") ? "compilation" : "other";
    return { kind, key, title: n?.title ?? (row?.title || else_), setTitle: n?.setTitle ?? row?.set ?? "" };
  };

  const scripts = FORMAT_CLIS.flatMap((c) => scriptIds(c).map((id) => ({ id: `${c.id}/${id}`, title: scriptName(c, id), format: c.title })));
  const posts = new Map<string, Post>();
  if (channel) {
    // a tag too long to be read back is a hash of the key (tagOf): looked up among the keys known here
    const hashed = new Map([...book.keys()].map((k) => [tagOf(k), k]));
    const add = (v: ChannelVideo, key: string) => {
      if (v.state === "gone" || v.state === "failed") return;
      const at = v.state === "scheduled" ? num(v.publishAt) : v.state === "public" || v.state === "unlisted" ? v.uploadedAt : 0;
      posts.set(v.id, { id: v.id, ...about(key, v.title), state: v.state, at, videoId: v.id, ...(v.state === "public" ? { views: v.views } : {}) });
    };
    for (const [key, e] of Object.entries(yt.byKey)) for (const v of e.videos) add(v, key);
    for (const v of yt.elsewhere) {
      const tag = v.tags.find((t) => t.startsWith(TAG));
      add(v, (tag && (hashed.get(tag) ?? (tag.startsWith(`${TAG}#`) ? undefined : tag.slice(TAG.length)))) ?? "");
    }
  }
  // the upload under way knows its time before the channel does
  for (const u of uploading()) {
    if (u.videoId) posts.delete(u.videoId);
    posts.set(u.uploadKey, { id: u.uploadKey, ...about(u.key, u.title), state: "queued", at: num(u.publishAt) });
  }
  const said = new Set([...posts.values()].map((p) => p.key));
  for (const r of rows) {
    if (said.has(r.key)) continue;
    const told = STATE_OF.get(r.yt ?? "");
    // the channel is the record of what it holds: the book only adds what was ticked by hand
    if (channel ? !r.posted || told : !r.posted && (!told || told === "gone" || told === "failed")) continue;
    if (told === "gone") continue;
    const at = num(r.ytAt);
    const state = told === "scheduled" && at && at < Date.now() ? "public" : told && told !== "failed" && !(r.posted && told === "private") ? told : "public";
    posts.set(r.key, { id: r.key, ...byHand(r), state, at, ...(WEB.test(r.link ?? "") ? { link: r.link } : {}) });
  }
  // a line typed in the Sheet names its song and set in words
  function byHand(r: VideoRow) {
    const a = about(r.key, "");
    if (a.kind !== "other") return a;
    const same = (x: string, y?: string) => x.toLowerCase().trim() === (y ?? "").toLowerCase().trim();
    const s = scripts.find((x) => same(x.title, r.title));
    const set = [...titles].find(([, t]) => same(t, r.set))?.[0];
    return s && set ? { ...a, kind: "video" as const, script: s.id, set } : a;
  }

  const made: PostedView["made"] = {};
  for (const r of rows) if (videoOf(r.key) && !r.hidden && (r.here || r.machines)) made[r.key] = { here: r.here, machines: r.machines ?? "" };

  // every set, the mixed one only when it is used; then those only a post still knows
  const sets = new Map(infos.map((s) => [s.id, s.title]));
  const columns = new Map(scripts.map((s) => [s.id, s]));
  const used = [...posts.values()].flatMap((p) => (p.script && p.set ? [{ script: p.script, set: p.set }] : []));
  for (const { script, set } of [...used, ...Object.keys(made).map((k) => ({ script: k.slice(0, k.lastIndexOf("/")), set: k.slice(k.lastIndexOf("/") + 1) }))]) {
    if (!sets.has(set)) sets.set(set, titles.get(set) ?? set);
    const [format, id] = script.split("/");
    if (!columns.has(script)) columns.set(script, { id: script, title: nameOf(format, id), format: FORMAT_CLIS.find((c) => c.id === format)?.title ?? format });
  }
  const json: PostedView = {
    fromChannel: channel,
    connected,
    refreshing: yt.refreshing,
    ...(yt.error ? { error: yt.error } : {}),
    scripts: [...columns.values()],
    sets: [...sets].map(([id, title]) => ({ id, title, ...setImage(id) })),
    posts: [...posts.values()].sort((a, b) => b.at - a.at),
    made,
    unknown: channel ? yt.untagged : [],
  };
  return { json };
});
