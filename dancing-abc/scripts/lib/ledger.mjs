// The shared book of videos ("Sổ video"): a Google Sheet that whoever has its link can edit, written by every machine
// through a web app of Google Apps Script (scripts/ledger/Code.gs), so that no machine signs in to Google. The web app's
// address is the key to write in the book: it stays in app/data/, never in git, a log or an error's text.
import fs from "node:fs";
import path from "node:path";
import { root } from "./args.mjs";

export const CODE_VERSION = 1;
const CALL_MS = 90_000;

const AGAIN = "Ứng dụng sẽ tự thử lại sau một phút.";
const SETUP = "Mở Cài đặt, khối Sổ video chung, rồi làm lại bước triển khai.";
const TEXTS = {
  network: ["Không kết nối được với Google Sheet.", `Kiểm tra mạng. ${AGAIN}`],
  busy: ["Một máy khác đang ghi sổ.", AGAIN],
  server: ["Google đang trục trặc nên chưa đồng bộ được sổ.", AGAIN],
  access: ["Đường dẫn này chưa mở cho ứng dụng.", "Khi triển khai, ở ô \"Người có quyền truy cập\" phải chọn \"Bất kỳ ai\" (Anyone), rồi dán lại đường dẫn mới."],
  gone: ["Không còn thấy đoạn mã của sổ ở đường dẫn này.", SETUP],
  other: ["Đường dẫn này không phải của sổ video.", "Chép lại đường dẫn kết thúc bằng /exec ở bước triển khai."],
  script: ["Đoạn mã của sổ báo lỗi khi ghi vào Sheet.", "Xem Sheet còn đó và đúng link không, rồi bấm Đồng bộ ngay."],
};

export class LedgerError extends Error {
  constructor(reason, detail = "") {
    const [what, next] = TEXTS[reason];
    super(what);
    this.reason = reason;
    this.what = what;
    this.next = next;
    this.detail = detail;
  }
}

/** the id in a Sheet's link; null when it is not one */
export const sheetIdOf = (link) => /^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})(?:[/?#]|$)/.exec(String(link).trim())?.[1] ?? null;

/** whether an address is a web app's; a trial (local) also takes a stand-in on this machine */
export const isWebApp = (url, local = false) =>
  /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(url) || (local && /^http:\/\/127\.0\.0\.1:\d+\//.test(url));

/** Code.gs for one Sheet, ready to paste */
export const codeFor = (sheetId) => fs.readFileSync(path.join(root, "scripts", "ledger", "Code.gs"), "utf8").replace("__SHEET_ID__", sheetId);

/** One exchange: what this machine has to say goes, the whole book comes back. */
export async function exchange(url, body, ms = CALL_MS) {
  let res;
  let text;
  try {
    // Apps Script answers a POST with a redirect to where the answer is read (GET), which fetch follows
    res = await fetch(url, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    text = await res.text();
  } catch (err) {
    // the reason only: the address is a secret
    throw new LedgerError("network", String(err?.cause?.code ?? err?.name ?? ""));
  }
  let v = null;
  try {
    v = JSON.parse(text);
  } catch {
    // a page of Google's, not the script's answer
  }
  if (!v) {
    if (res.status === 404) throw new LedgerError("gone");
    if (res.status === 429 || res.status >= 500) throw new LedgerError("server", String(res.status));
    throw new LedgerError("access", String(res.status));
  }
  if (v.ok === false && v.error === "busy") throw new LedgerError("busy");
  if (v.ok === false) throw new LedgerError("script", String(v.error ?? ""));
  if (!Array.isArray(v.videos) || !Array.isArray(v.renders)) throw new LedgerError("other");
  return v;
}
