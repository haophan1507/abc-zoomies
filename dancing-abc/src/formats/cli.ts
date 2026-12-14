// The command-line side of every video format, for scripts/render.mjs and scripts/make.mjs.
// Adding a format = one line here (and one in registry.ts for its video).
import type { FormatCli } from "./cliTypes.ts";
import { songCli } from "./song/cli.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- formats differ in their script type
export const FORMAT_CLIS: FormatCli<any>[] = [songCli];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const cliById = (id: string): FormatCli<any> => {
  const c = FORMAT_CLIS.find((x) => x.id === id);
  if (!c) throw new Error(`không có dạng video "${id}". Đang có: ${FORMAT_CLIS.map((x) => x.id).join(", ")}`);
  return c;
};
