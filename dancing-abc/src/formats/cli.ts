// The command-line side of every video format, for scripts/render.mjs and scripts/make.mjs.
// Adding a format = one line here (and one in registry.ts for its video).
import type { FormatCli } from "./cliTypes.ts";
import { quizCli } from "./quiz/cli.ts";
import { songCli } from "./song/cli.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- formats differ in their script type
export const FORMAT_CLIS: FormatCli<any>[] = [songCli, quizCli];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const cliById = (id: string): FormatCli<any> => {
  const c = FORMAT_CLIS.find((x) => x.id === id);
  if (!c) throw new Error(`không có dạng video "${id}". Đang có: ${FORMAT_CLIS.map((x) => x.id).join(", ")}`);
  return c;
};

/** The script as the format's schema reads it; a bad field is refused here, with its path, before anything else uses the script. */
export const parseScript = <Script>(cli: FormatCli<Script>, script: unknown): Script => {
  const r = cli.schema.safeParse(script);
  if (!r.success) throw new Error(`kịch bản sai: ${r.error.issues.map((i) => `${i.path.join(".") || "(gốc)"}: ${i.message}`).join("; ")}`);
  return r.data;
};
