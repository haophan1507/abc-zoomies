// Names already used, for the boxes a name is typed in: the box turns red and says where the name is, nothing is refused
// (the person decides).
import { stateText, type ChannelVideo, type YoutubeView } from "./youtube";

// Capitals, spaces, punctuation and the "#Shorts" at the end make no other name of it.
const plain = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/#shorts\s*$/i, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function sameName(a: string, b: string): boolean {
  const x = plain(a);
  return x !== "" && x === plain(b);
}

/** why `title` is red: a video on the channel, or one waiting to go up, has it; except = the key whose own uploads do not count */
export function postedProblem(yt: YoutubeView | undefined, title: string, except?: string): string | undefined {
  if (!yt) return undefined;
  const mine = Object.entries(yt.byKey).flatMap(([key, e]) => (key === except ? [] : e.videos));
  const v = [...mine, ...yt.elsewhere, ...yt.untagged].find((x: ChannelVideo) => x.state !== "gone" && x.state !== "failed" && sameName(x.title, title));
  if (v) return `Trùng tên với một video đã có trên kênh (${stateText(v)}).`;
  if (yt.uploading.some((u) => u.key !== except && sameName(u.title, title))) return "Trùng tên với một video đang chờ đăng.";
  return undefined;
}

/** why `name` is red among `others`; what = what they are: "bài", "video ghép" */
export const usedProblem = (others: string[], name: string, what: string) => (others.some((o) => sameName(o, name)) ? `Đã có ${what} khác tên như vậy.` : undefined);
