// The recipe ledger as text for the terminal. Pure.
import { LAYERS, RULE, type Cmp, type Judgement, type Layer, type Recipe } from "./recipe.ts";

type Hint = { sets: string[]; choreos: string[] };

const HEAD: Record<Layer, string> = { format: "dạng", content: "nội dung", world: "thế giới", cast: "nhân vật", choreo: "biên đạo" };
const SHOWN = 6;

const table = (rows: string[][]): string[] => {
  const w = rows[0].map((_, c) => Math.max(...rows.map((r) => r[c].length)));
  return rows.map((r) => `  ${r.map((cell, c) => cell.padEnd(w[c])).join("  ")}`.trimEnd());
};

const why = (c: Cmp): string => {
  if (c.ok) return `${c.count} lớp`;
  if (!c.differs.format && !c.differs.content) return `${c.count} lớp, thiếu lớp 1 hoặc 2`;
  return `chỉ khác ${c.count} lớp`;
};

const hintLine = (h: Hint): string | null => {
  const some = (ids: string[]) => `${ids.slice(0, SHOWN).join(", ")}${ids.length > SHOWN ? ", …" : ""}`;
  const parts = [];
  if (h.sets.length) parts.push(`bộ chữ chưa dùng gần đây: ${some(h.sets)}`);
  if (h.choreos.length) parts.push(`biên đạo chưa dùng gần đây: ${some(h.choreos)}`);
  return parts.length ? `Gợi ý: ${parts.join("; ")}.` : null;
};

/** What the render command prints before a render. final = a 1080p export, which a failed judgement refuses. */
export const formatJudgement = (next: Recipe, j: Judgement, final: boolean, hint: Hint): string => {
  if (!j.rows.length) return "Sổ công thức chưa có video nào để so.";
  const out = [`"${next.id}" so với ${j.rows.length} video gần nhất (= giống, ≠ khác):`];
  out.push(
    ...table([
      ["video", ...LAYERS.map((l) => HEAD[l]), "khác"],
      ...j.rows.map(({ old, cmp }) => ["" + old.id, ...LAYERS.map((l) => `${cmp.differs[l] ? "≠" : "="}${l === "content" ? ` (${cmp.wordsDiff}/26 từ)` : ""}`), why(cmp)]),
    ]),
  );
  if (j.sameSong.length) out.push(`Cảnh báo: bài "${next.song}" đã dùng trong ${RULE.recent} video gần nhất (${j.sameSong.map((r) => r.id).join(", ")}).`);
  if (j.ok) {
    out.push(`Đạt: khác mỗi video trên ít nhất ${RULE.minLayers} lớp, có dạng video hoặc nội dung.`);
    return out.join("\n");
  }
  const close = j.rows.filter((r) => !r.cmp.ok).map((r) => `"${r.old.id}"`).join(", ");
  out.push(final ? `Từ chối: quá giống ${close}. Thêm --allow-similar nếu vẫn muốn xuất.` : `Cảnh báo: quá giống ${close}. Bản 1080p sẽ bị từ chối nếu không thêm --allow-similar.`);
  const h = hintLine(hint);
  if (h) out.push(h);
  return out.join("\n");
};

/** `npm run recipes`: every exported video, oldest first, and what to try next. */
export const formatLedger = (ledger: Recipe[], hint: Hint): string => {
  const h = hintLine(hint);
  if (!ledger.length) return ["Sổ công thức đang trống: chưa có bản 1080p nào được xuất.", ...(h ? [h] : [])].join("\n");
  const out = [`Sổ công thức: ${ledger.length} video (cũ → mới)`];
  out.push(
    ...table([
      ["ngày", "video", "dạng", "bài", "nhân vật", "biên đạo", "nơi chốn", "file"],
      ...ledger.map((r) => [r.date, r.id, r.format, r.song, r.set, r.choreo, r.places.join(" ") || "-", r.file]),
    ]),
  );
  if (h) out.push(h);
  return out.join("\n");
};
