// Checks of Code.gs and scripts/lib/ledger.mjs on a Sheet held in memory (fake.mjs): nothing goes on the network.
// Run: npm run ledger:check
import { exchange, isWebApp, sheetIdOf } from "../lib/ledger.mjs";
import { fakeGoogle } from "./fake.mjs";

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail !== "" ? ` — ${JSON.stringify(detail)}` : ""}`);
};
const g = fakeGoogle();
const url = await g.listen();
const mac = { name: "Máy Mac" };
const win = { name: "Máy Windows" };
const row = (r, key) => r.videos.find((v) => v.key === key);
const reason = (p) => p.then(() => null, (e) => e.reason);

const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
check("a Sheet's link", sheetIdOf(`https://docs.google.com/spreadsheets/d/${id}/edit?usp=sharing`) === id);
check("not a Sheet's link", sheetIdOf("https://example.com/spreadsheets/d/" + id) === null);
check("a web app's address", isWebApp("https://script.google.com/macros/s/AKfy_c-1/exec") && !isWebApp("https://script.google.com/macros/s/AKfy/dev") && !isWebApp(url));

const key = "song/a/robot";
const render = (n) => ({ id: `${n}|a.mp4`, at: 1_800_000_000_000 + n, kind: "Bản đẹp", title: "A", set: "Robot", options: "=x", length: "2:40", file: "a.mp4", size: "1 MB", took: "3:00", machine: "Máy Mac" });
let r = await exchange(url, { machine: mac, tz: "Asia/Ho_Chi_Minh", videos: [{ key, values: { title: "A", set: "Robot", renderedAt: 1_800_000_000_000, length: "2:40" }, have: true }], renders: [render(1), render(2), render(2)] });
check("the empty tab is taken, the other made", g.book.sheets.map((s) => s.name).join() === "Video,Lịch sử render", g.book.sheets.map((s) => s.name));
check("the time zone is this machine's", g.book.tz === "Asia/Ho_Chi_Minh");
check("a new video", row(r, key)?.machines === "Máy Mac" && row(r, key).renderedAt === 1_800_000_000_000 && row(r, key).length === "2:40", r.videos);
check("renders, each once", r.renders.length === 2, r.renders);
r = await exchange(url, { machine: win, videos: [{ key, have: true }], renders: [render(2), ...Array.from({ length: 20 }, (_, i) => render(10 + i))] });
check("two machines have it", row(r, key).machines === "Máy Mac, Máy Windows", row(r, key));
check("more rows than the tab had", r.renders.length === 22, r.renders.length);
r = await exchange(url, { machine: mac, videos: [{ key, have: false }], edits: [{ key, values: { note: "=HYPERLINK(1)", posted: true } }] });
check("the file went from one machine: the row stays", row(r, key).machines === "Máy Windows", row(r, key));
check("a note is never a formula", row(r, key).note === "=HYPERLINK(1)" && row(r, key).posted === true, row(r, key));
r = await exchange(url, { machine: win, edits: [{ key, values: { link: "https://youtu.be/mine" } }] });
r = await exchange(url, { machine: win, videos: [{ key, values: { yt: "Đã công khai" }, fill: { posted: true, link: "https://youtu.be/other" } }] });
check("a link the person wrote stays", row(r, key).link === "https://youtu.be/mine" && row(r, key).yt === "Đã công khai", row(r, key));
r = await exchange(url, { machine: { name: "Máy nhà", was: "Máy Windows" } });
check("a machine renamed", row(r, key).machines === "Máy nhà", row(r, key));

const tab = g.book.sheets[0];
tab.cells = tab.cells.map((l) => [l[10], ...l.filter((_, i) => i !== 10)]);
tab.cells[2] = ["viết tay", "Bài làm tay"];
r = await exchange(url, { machine: mac });
const hand = r.videos.find((v) => v.title === "Bài làm tay");
check("columns moved around", row(r, key).note === "=HYPERLINK(1)" && row(r, key).title === "A", r.videos);
check("a row written by hand gets a code", /^tay\//.test(hand?.key ?? "") && hand.note === "viết tay", hand);
const before = tab.writes;
r = await exchange(url, { machine: mac });
check("nothing new: nothing written", tab.writes === before, tab.writes - before);
tab.cells.splice(1, 1);
r = await exchange(url, { machine: mac, edits: [{ key, values: { note: "x" } }] });
check("a row deleted in the Sheet is not made again by an edit", !row(r, key), r.videos);

g.locked = true;
check("busy", (await reason(exchange(url, { machine: mac }))) === "busy");
g.locked = false;
g.down = 200;
check("a sign-in page instead of the answer", (await reason(exchange(url, { machine: mac }))) === "access");
g.down = 404;
check("the web app is gone", (await reason(exchange(url, { machine: mac }))) === "gone");
g.server.close();
g.server.closeAllConnections();
check("no network", (await reason(exchange(url, { machine: mac }))) === "network");
console.log(failed ? `${failed} FAILED` : "all ok");
process.exitCode = failed ? 1 : 0;
